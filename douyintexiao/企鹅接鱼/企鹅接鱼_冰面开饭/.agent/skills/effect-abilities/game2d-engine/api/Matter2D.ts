/** Matter-like physics adapter built on APJS 2D physics components. */

import { EventEmitter, GameObject, Group, Scene } from './Game2D';

/** Internal pixel/world conversion scale. */
export const PIXELS_PER_UNIT = 32;

// EventManager's built-in OnUpdate value. UserIndex does not export SceneEventType;
// keep this SDK compatibility detail inside the adapter (not the gameplay API).
const PHYSICS_UPDATE_EVENT = -8999;

// ----------------------------------------------------------------------------
// Matter2D (Matter-like wrapper directly on APJS)
//
// Notes:
// - This is NOT Phaser Matter. It is a small, stable API surface built on top of
//   APJS RigidBody2D / Collider2D components.
// - Bodies/colliders must be pre-attached in SceneBuilder.
// - Collision APIs support both pair-based rules and EventManager-backed event listeners.
// ----------------------------------------------------------------------------

export type Matter2DCollisionEventName = 'collisionstart' | 'collisionactive' | 'collisionend';

export type Matter2DVector = {x: number; y: number};

export type Matter2DFluidColor = {r: number; g: number; b: number; a?: number};

export interface Matter2DScaleColliderOptions {
    /**
     * Which collider shape to sync.
     * - `auto`: sync any collider exposing `size`, `radius`, or `points`
     * - `box`: sync only colliders exposing `size`
     * - `circle`: sync only colliders exposing `radius`
     * - `edge`: sync only colliders exposing `points` without polygon decomposition data
     * - `polygon`: sync only colliders exposing `points` with polygon decomposition data
     */
    type?: 'auto' | 'box' | 'circle' | 'edge' | 'polygon';
    /** Optional APJS-native tangible override while syncing. */
    isTangible?: boolean;
}

export type Matter2DColliderInfo = {
    index: number;
    isTangible?: boolean;
    enabled?: boolean;
    width?: number;
    height?: number;
    radius?: number;
    offsetX?: number;
    offsetY?: number;
};

/**
 * Lightweight collider wrapper.
 *
 * This intentionally keeps the "collider" concept explicit (aligned with SceneBuilder),
 * while still living under the Phaser-like `scene.matter2d` entry point.
 */
export class Matter2DCollider {
    readonly gameObject: GameObject;
    readonly index: number;
    private readonly plugin: Matter2DPlugin;

    constructor(plugin: Matter2DPlugin, gameObject: GameObject, index: number) {
        this.plugin = plugin;
        this.gameObject = gameObject;
        this.index = index;
    }

    getInfo(): Matter2DColliderInfo {
        const list = this.plugin.getColliderInfo(this.gameObject);
        return list[this.index] ?? {index: this.index};
    }

    private getRaw(): any | null {
        const raw = this.plugin.getColliders(this.gameObject);
        return (this.index >= 0 && this.index < raw.length) ? raw[this.index] : null;
    }

    setTangible(isTangible: boolean): this {
        const c: any = this.getRaw();
        if (c && c.isTangible !== undefined) {
            c.isTangible = isTangible;
        }
        return this;
    }

    setEnabled(enabled: boolean): this {
        const c: any = this.getRaw();
        if (c && c.enabled !== undefined) {
            c.enabled = enabled;
        }
        return this;
    }

    setSize(width: number, height: number): this {
        const c: any = this.getRaw();
        if (c && c.size !== undefined) {
            c.size = new APJS.Vector2f(width / PIXELS_PER_UNIT, height / PIXELS_PER_UNIT);
        }
        return this;
    }

    setOffset(x: number, y: number): this {
        const c: any = this.getRaw();
        if (c && c.offset !== undefined) {
            c.offset = new APJS.Vector2f(x / PIXELS_PER_UNIT, -y / PIXELS_PER_UNIT);
        }
        return this;
    }

    setRadius(r: number): this {
        const c: any = this.getRaw();
        if (c && c.radius !== undefined) {
            c.radius = r / PIXELS_PER_UNIT;
        }
        return this;
    }
}

type Matter2DObjectSource = GameObject | GameObject[] | Group<GameObject>;

type Matter2DCollisionMode = 'collide' | 'overlap';

export type Matter2DCollisionCallbacks = {
    onStart?: (event: Matter2DCollisionEvent) => void;
    onActive?: (event: Matter2DCollisionEvent) => void;
    onEnd?: (event: Matter2DCollisionEvent) => void;
};

export type Matter2DCollisionEvent = {
    gameObjectA: GameObject;
    gameObjectB: GameObject | null;
    collisionInfo?: any;
    bodyA?: Matter2DBody;
    bodyB?: Matter2DBody;
};

export type Matter2DCollisionListenOptions = {
    targets?: Matter2DObjectSource;
    filter?: (event: Matter2DCollisionEvent) => boolean;
};

export type Matter2DCollisionSubscription = {
    off: () => void;
};

class Matter2DInternals {
    static getFluidComponent(gameObject: GameObject): any | null {
        const sceneObject: any = gameObject.getSceneObject();
        if (!sceneObject) return null;
        // Some runtimes resolve this extra type to its JSScriptComponent host.
        // The host is not the ParticleEmitter2D instance itself.
        try {
            const component = sceneObject.getComponent('ParticleEmitter2D');
            if (component && typeof component.getScript === 'function') return component;
        } catch {
            // Runtimes without the extra-type alias can still expose the script host.
        }
        const scripts: any[] = sceneObject.getComponents('JSScriptComponent');
        for (const component of scripts) {
            if (typeof component?.getScript === 'function' &&
                typeof component.path === 'string' && /(^|[/\\])ParticleEmitter2D\.js$/.test(component.path)) {
                return component;
            }
        }
        return null;
    }

    static getFluidRef(component: any): any | null {
        return component?.getScript()?.ref ?? null;
    }

    static toForceMode(mode: 'force' | 'acceleration' | 'impulse' | 'velocityChange'): any {
        const FM = (APJS as any).ForceMode2D;
        if (FM) {
            if (mode === 'force') return FM.Force;
            if (mode === 'acceleration') return FM.Acceleration;
            if (mode === 'impulse') return FM.Impulse;
            if (mode === 'velocityChange') return FM.VelocityChange;
        }
        if (mode === 'force') return 0;
        if (mode === 'acceleration') return 1;
        if (mode === 'impulse') return 2;
        return 3;
    }

    static isNullGuid(guid: any): boolean {
        if (guid === null || guid === undefined) return true;
        if (typeof guid === 'string') return guid.length === 0 || guid === 'null';
        if (typeof guid.toString === 'function') return guid.toString() === 'null';
        return false;
    }

    static getColliders2D(sceneObject: any): any[] {
        if (!sceneObject || typeof sceneObject.getComponents !== 'function') {
            return [];
        }

        const colliders: any[] = [];
        try {
            const all = sceneObject.getComponents('Collider2D');
            for (const c of all) {
                if (!c) continue;
                const Base = (APJS as any).Collider2D;
                if (Base && c instanceof Base) {
                    colliders.push(c);
                    continue;
                }
                if (typeof (c as any).registerHitEventCallback === 'function') {
                    colliders.push(c);
                }
            }
        } catch {
            // ignore
        }
        return colliders;
    }

    /** Returns whether a collider is tangible (defaults to true when the property is unknown). */
    static isColliderTangible(collider: any): boolean {
        if (!collider) return true;
        const v = (collider as any).isTangible;
        if (v === undefined) return true;
        return !!v;
    }

    /**
     * Determines whether the current `mode` should fire given the (self, other) collider pair.
     *
     * Semantics:
     * - `collide`: only when **both colliders are tangible**.
     * - `overlap`: only when **at least one collider is non-tangible** (sensor/pass-through).
     *
     * When `otherCollider` is unavailable (e.g. EventManager payloads that only expose the other
     * SceneObject), the filter falls back to a best-effort check using `selfCollider` only:
     * - `collide` requires self to be tangible (otherwise it cannot be a tangible collision);
     * - `overlap` cannot be ruled out and is allowed through.
     */
    static modeAllows(mode: Matter2DCollisionMode, selfCollider: any, otherCollider?: any): boolean {
        const a = Matter2DInternals.isColliderTangible(selfCollider);
        if (otherCollider === undefined || otherCollider === null) {
            return mode === 'collide' ? a : true;
        }
        const b = Matter2DInternals.isColliderTangible(otherCollider);
        return mode === 'collide' ? (a && b) : (!a || !b);
    }

}

export class Matter2DBody {
    readonly gameObject: GameObject;
    /** Underlying APJS.RigidBody2D (internal only). */
    private readonly _raw: any;
    /** Collider list (escape hatch). */
    readonly parts: any[];
    /** Primary collider (escape hatch). */
    readonly part: any;

    constructor(gameObject: GameObject) {
        this.gameObject = gameObject;
        this._raw = gameObject.requireEngineComponent('RigidBody2D');
        const so = gameObject.getSceneObject();
        this.parts = so ? Matter2DInternals.getColliders2D(so) : [];
        this.part = this.parts.length > 0 ? this.parts[0] : null;
    }

    getVelocity(): Matter2DVector {
        const v: any = (this._raw as any).velocity;
        const vx = typeof v?.x === 'number' ? v.x : 0;
        const vy = typeof v?.y === 'number' ? v.y : 0;
        return {x: vx * PIXELS_PER_UNIT, y: -vy * PIXELS_PER_UNIT};
    }

    setVelocity(velocityPx: Matter2DVector): this {
        (this._raw as any).velocity = new APJS.Vector2f(velocityPx.x / PIXELS_PER_UNIT, -velocityPx.y / PIXELS_PER_UNIT);
        return this;
    }

    getAngularVelocity(): number {
        const v: any = (this._raw as any).angularVelocity;
        return typeof v === 'number' ? v : 0;
    }

    setAngularVelocity(value: number): this {
        (this._raw as any).angularVelocity = value;
        return this;
    }

    getStatic(): boolean {
        return !!(this._raw as any).static;
    }

    setStatic(value: boolean): this {
        (this._raw as any).static = value;
        return this;
    }

    getFreezePosition(): {x: boolean; y: boolean} {
        return {x: !!this._raw.freezeX, y: !!this._raw.freezeY};
    }

    setFreezePosition(x: boolean, y: boolean): this {
        this._raw.freezeX = x;
        this._raw.freezeY = y;
        return this;
    }

    getAllowGravity(): boolean {
        return !!(this._raw as any).useGravity;
    }

    setAllowGravity(value: boolean): this {
        (this._raw as any).useGravity = value;
        return this;
    }

    getGravityScale(): number {
        const v: any = (this._raw as any).gravityScale;
        return typeof v === 'number' ? v : 0;
    }

    setGravityScale(value: number): this {
        (this._raw as any).gravityScale = value;
        return this;
    }

    getGravity(): Matter2DVector {
        if (!this.getAllowGravity()) {
            return {x: 0, y: 0};
        }
        const gravity: any = (APJS as any).Physics2D?.gravity;
        const gx = typeof gravity?.x === 'number' ? gravity.x : 0;
        const gy = typeof gravity?.y === 'number' ? gravity.y : 0;
        const scale = this.getGravityScale();
        return {
            x: gx * PIXELS_PER_UNIT * scale,
            y: -gy * PIXELS_PER_UNIT * scale,
        };
    }

    getMass(): number {
        const v: any = (this._raw as any).mass;
        return typeof v === 'number' ? v : 0;
    }

    setMass(value: number): this {
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
            throw new Error(`[Matter2D] setMass requires a finite positive number (received ${value}).`);
        }
        (this._raw as any).mass = value;
        return this;
    }

    getFrictionAir(): number {
        const v: any = (this._raw as any).damping;
        return typeof v === 'number' ? v : 0;
    }

    setFrictionAir(value: number): this {
        (this._raw as any).damping = value;
        return this;
    }

    getAngularDamping(): number {
        const v: any = (this._raw as any).angularDamping;
        return typeof v === 'number' ? v : 0;
    }

    setAngularDamping(value: number): this {
        (this._raw as any).angularDamping = value;
        return this;
    }

    applyForce(forcePx: Matter2DVector, mode: 'force' | 'acceleration' | 'impulse' | 'velocityChange' = 'force'): this {
        const forceVec = new APJS.Vector2f(forcePx.x / PIXELS_PER_UNIT, -forcePx.y / PIXELS_PER_UNIT);
        const forceMode = Matter2DInternals.toForceMode(mode);
        const fn = (this._raw as any).addForce;
        if (typeof fn === 'function') {
            fn.call(this._raw, forceVec, forceMode);
        }
        return this;
    }

    getPosition(): {x: number; y: number} {
        const v: any = (this._raw as any).position;
        const w = this.gameObject.scene?.width ?? 0;
        const h = this.gameObject.scene?.height ?? 0;
        const xWorld = typeof v?.x === 'number' ? v.x : 0;
        const yWorld = typeof v?.y === 'number' ? v.y : 0;
        return {x: xWorld * PIXELS_PER_UNIT + w / 2, y: h / 2 - yWorld * PIXELS_PER_UNIT};
    }

    setPosition(xPx: number, yPx: number): this {
        const w = this.gameObject.scene?.width ?? 0;
        const h = this.gameObject.scene?.height ?? 0;
        (this._raw as any).position = new APJS.Vector2f((xPx - w / 2) / PIXELS_PER_UNIT, (h / 2 - yPx) / PIXELS_PER_UNIT);
        return this;
    }

    applyTorque(value: number, mode: 'force' | 'impulse' = 'force'): this {
        // Rotational inertia is unavailable, so mass-scaled angular modes cannot be mapped.
        if (mode !== 'force' && mode !== 'impulse') {
            throw new Error(`[Matter2D] applyTorque supports only 'force' or 'impulse' (received '${mode}'). Rotational inertia is not exposed; use setAngularVelocity for prescribed spin or applyTorque(..., 'impulse') for a physical angular kick.`);
        }
        const fn = (this._raw as any).addTorque;
        if (typeof fn === 'function') {
            fn.call(this._raw, value, Matter2DInternals.toForceMode(mode));
        }
        return this;
    }
}

export class Matter2DAdd {
    private scene: Scene;
    private cache: WeakMap<GameObject, Matter2DBody>;

    constructor(scene: Scene, cache?: WeakMap<GameObject, Matter2DBody>) {
        this.scene = scene;
        this.cache = cache ?? new WeakMap();
    }

    sprite(x: number, y: number, templateId: string): Matter2DBody {
        const go = this.scene.add.sprite(x, y, templateId);
        return this.wrap(go);
    }

    existing(gameObject: GameObject): Matter2DBody {
        return this.wrap(gameObject);
    }

    private wrap(go: GameObject): Matter2DBody {
        const cached = this.cache.get(go);
        if (cached) return cached;
        const body = new Matter2DBody(go);
        this.cache.set(go, body);
        body.setPosition(go.x, go.y);
        return body;
    }
}

export class Matter2DWorld extends EventEmitter {
    private scene: Scene;
    private cache: WeakMap<GameObject, Matter2DBody>;
    private objectByGuid = new Map<string, GameObject>();
    private guidByObject = new WeakMap<GameObject, string>();
    private worldEventNames = new Set<Matter2DCollisionEventName>();
    private pendingWorldBindings = new Map<Matter2DCollisionEventName, Set<() => void>>();

    constructor(scene: Scene, cache?: WeakMap<GameObject, Matter2DBody>) {
        super();
        this.scene = scene;
        this.cache = cache ?? new WeakMap();
    }

    /** @internal Called by Game2D when removing an object from its display list. */
    _removeGameObjectFromIndex(gameObject: GameObject): void {
        const guid = this.guidByObject.get(gameObject);
        if (guid && this.objectByGuid.get(guid) === gameObject) {
            this.objectByGuid.delete(guid);
        }
        this.guidByObject.delete(gameObject);
        this.cache.delete(gameObject);
    }

    /** @internal Called when the owning Game2D scene ends. */
    _clearObjectIndex(): void {
        this.objectByGuid.clear();
        this.guidByObject = new WeakMap();
    }

    on(event: Matter2DCollisionEventName, listener: (event: Matter2DCollisionEvent) => void, context?: any): void {
        super.on(event, listener, context);
        this.worldEventNames.add(event);
        for (const bind of this.pendingWorldBindings.get(event) ?? []) bind();
    }

    addCollider(object1: Matter2DObjectSource, object2: Matter2DObjectSource, callbacks?: Matter2DCollisionCallbacks): void {
        this.register(object1, object2, 'collide', callbacks);
    }

    addOverlap(object1: Matter2DObjectSource, object2: Matter2DObjectSource, callbacks?: Matter2DCollisionCallbacks): void {
        this.register(object1, object2, 'overlap', callbacks);
    }

    onCollide(
        object: Matter2DObjectSource,
        callbacks?: Matter2DCollisionCallbacks,
        options?: Matter2DCollisionListenOptions
    ): Matter2DCollisionSubscription {
        return this.listen(object, 'collide', callbacks, options);
    }

    onOverlap(
        object: Matter2DObjectSource,
        callbacks?: Matter2DCollisionCallbacks,
        options?: Matter2DCollisionListenOptions
    ): Matter2DCollisionSubscription {
        return this.listen(object, 'overlap', callbacks, options);
    }

    private register(object1: Matter2DObjectSource, object2: Matter2DObjectSource, mode: Matter2DCollisionMode, callbacks?: Matter2DCollisionCallbacks) {
        const list1 = this.resolveObjects(object1);
        const list2 = this.resolveObjects(object2);
        const targetGuids = this.collectGuids(list2);

        const emitEvent = (name: Matter2DCollisionEventName, self: GameObject, other: GameObject | null, collisionInfo?: any) => {
            const event: Matter2DCollisionEvent = {
                gameObjectA: self,
                gameObjectB: other,
                collisionInfo,
                bodyA: this.getBody(self),
                bodyB: other ? this.getBody(other) : undefined,
            };
            this.emit(name, event);
            return event;
        };

        const wrapper = {
            enter: (self: GameObject, other: GameObject | null, info?: any) => {
                const e = emitEvent('collisionstart', self, other, info);
                callbacks?.onStart?.(e);
            },
            stay: (self: GameObject, other: GameObject | null, info?: any) => {
                const e = emitEvent('collisionactive', self, other, info);
                callbacks?.onActive?.(e);
            },
            exit: (self: GameObject, other: GameObject | null, info?: any) => {
                const e = emitEvent('collisionend', self, other, info);
                callbacks?.onEnd?.(e);
            },
        };

        for (const o1 of list1) {
            const so1 = o1.getSceneObject();
            if (!so1) continue;
            const colliders1 = Matter2DInternals.getColliders2D(so1);
            for (const c1 of colliders1) {
                if (c1 && (c1 as any).emitCollisionEvent !== undefined) {
                    (c1 as any).emitCollisionEvent = true;
                }
                this.bindCallbacks(o1, c1, targetGuids, mode, wrapper);
            }
        }
    }

    private listen(
        object: Matter2DObjectSource,
        mode: Matter2DCollisionMode,
        callbacks?: Matter2DCollisionCallbacks,
        options?: Matter2DCollisionListenOptions
    ): Matter2DCollisionSubscription {
        const list = this.resolveObjects(object);

        const bindings: Array<{emitter: any; eventType: any; handler: (event: any) => void}> = [];
        const deferred: Array<{eventName: Matter2DCollisionEventName; attach: () => void}> = [];
        let closed = false;

        const bind = (
            self: GameObject,
            selfCollider: any,
            eventType: any,
            eventName: Matter2DCollisionEventName,
            callback?: (event: Matter2DCollisionEvent) => void
        ) => {
            if (!selfCollider) return;
            const emitterFactory = (APJS as any).EventManager?.getObjectEmitter;
            const collisionEvents = (APJS as any).CollisionEvent2D;
            if (typeof emitterFactory !== 'function' || !collisionEvents) return;

            const handler = (event: any) => {
                const infos = Array.isArray(event?.args?.[0]) ? event.args[0] : [];
                for (const info of infos) {
                    if (closed || this.scene.active === false) break;
                    const otherSo = info?.otherObject ?? null;
                    const otherGuid = otherSo ? this.guidOf(otherSo) : null;
                    const otherGo = otherGuid ? this.findGameObjectByGuid(otherGuid) : null;
                    const otherCollider = (info as any)?.otherCollider;
                    if (!Matter2DInternals.modeAllows(mode, selfCollider, otherCollider)) {
                        continue;
                    }
                    const collisionEvent = this.buildEvent(self, otherGo, info);
                    if (!this.matchesListenOptions(collisionEvent, options)) {
                        continue;
                    }
                    this.emit(eventName, collisionEvent);
                    callback?.(collisionEvent);
                }
            };

            let attached = false;
            const attach = () => {
                if (closed || attached) return;
                const emitter = emitterFactory(selfCollider);
                if (!emitter || typeof emitter.on !== 'function') return;
                if (selfCollider.emitCollisionEvent !== undefined) selfCollider.emitCollisionEvent = true;
                emitter.on(eventType, handler, this);
                bindings.push({emitter, eventType, handler});
                attached = true;
                const pending = this.pendingWorldBindings.get(eventName);
                pending?.delete(attach);
                if (pending?.size === 0) this.pendingWorldBindings.delete(eventName);
            };
            // Unused Stay/Exit phases must not adapt/filter every contact. A world
            // listener can request its phase before or after this source is registered.
            if (callback || this.worldEventNames.has(eventName)) {
                attach();
            } else {
                let pending = this.pendingWorldBindings.get(eventName);
                if (!pending) {
                    pending = new Set();
                    this.pendingWorldBindings.set(eventName, pending);
                }
                pending.add(attach);
                deferred.push({eventName, attach});
            }
        };

        for (const self of list) {
            const so = self.getSceneObject();
            if (!so) continue;
            const colliders = Matter2DInternals.getColliders2D(so);
            const collisionEvents = (APJS as any).CollisionEvent2D;
            if (!collisionEvents) continue;
            for (const collider of colliders) {
                bind(self, collider, collisionEvents.Enter, 'collisionstart', callbacks?.onStart);
                bind(self, collider, collisionEvents.Stay, 'collisionactive', callbacks?.onActive);
                bind(self, collider, collisionEvents.Exit, 'collisionend', callbacks?.onEnd);
            }
        }

        return {
            off: () => {
                if (closed) return;
                closed = true;
                for (const {eventName, attach} of deferred) {
                    const pending = this.pendingWorldBindings.get(eventName);
                    pending?.delete(attach);
                    if (pending?.size === 0) this.pendingWorldBindings.delete(eventName);
                }
                for (const binding of bindings) {
                    if (binding.emitter && typeof binding.emitter.off === 'function') {
                        binding.emitter.off(binding.eventType, binding.handler, this);
                    }
                }
            },
        };
    }

    private bindCallbacks(self: GameObject, selfCollider: any, targetGuids: Set<string>, mode: Matter2DCollisionMode, callbacks: {
        enter: (self: GameObject, other: GameObject | null, info?: any) => void;
        stay: (self: GameObject, other: GameObject | null, info?: any) => void;
        exit: (self: GameObject, other: GameObject | null, info?: any) => void;
    }) {
        const bind = (eventType: number, fn: (self: GameObject, other: GameObject | null, info?: any) => void) => {
            if (!fn) return;
            if (!selfCollider || typeof selfCollider.registerHitEventCallback !== 'function') return;
            selfCollider.registerHitEventCallback((_: any, otherCollider: any, collisionInfo: any) => {
                if (this.scene.active === false) return;
                const otherSo = otherCollider && typeof otherCollider.getSceneObject === 'function' ? otherCollider.getSceneObject() : null;
                if (!otherSo) return;
                const guid = this.guidOf(otherSo);
                if (!guid || !targetGuids.has(guid)) return;
                if (!Matter2DInternals.modeAllows(mode, selfCollider, otherCollider)) return;
                const otherGo = this.findGameObjectByGuid(guid);
                fn(self, otherGo, collisionInfo);
            }, eventType);
        };

        bind(0, callbacks.enter);
        bind(1, callbacks.stay);
        bind(2, callbacks.exit);
    }

    private resolveObjects(source: any): GameObject[] {
        if (!source) return [];
        if (Array.isArray(source)) return source;
        if (typeof source.getChildren === 'function') {
            const children = source.getChildren();
            return Array.isArray(children) ? children : [];
        }
        return [source];
    }

    private collectGuids(objects: GameObject[]): Set<string> {
        const set = new Set<string>();
        for (const o of objects) {
            const so = o.getSceneObject();
            if (!so) continue;
            const guid = this.guidOf(so);
            if (guid) set.add(guid);
        }
        return set;
    }

    private guidOf(sceneObject: any): string | null {
        // Runtime clones are explicitly renamed in Game2D.add.sprite(). On some
        // preview runtimes cloned native guids may alias the template/source, so
        // prefer the SceneObject name for wrapper lookup and target filtering.
        if (sceneObject && sceneObject.name) return String(sceneObject.name);
        try {
            const native = sceneObject.getNative ? sceneObject.getNative() : null;
            if (native && native.guid !== undefined) return native.guid.toString();
        } catch {
            // ignore
        }
        return null;
    }

    private findGameObjectByGuid(guid: string): GameObject | null {
        const cached = this.objectByGuid.get(guid);
        if (cached) return cached;

        // New runtime targets are discovered on a miss; rebuild from current
        // physics objects rather than accumulating earlier scene snapshots.
        this.indexDisplayObjects();
        return this.objectByGuid.get(guid) ?? null;
    }

    private indexDisplayObjects() {
        this._clearObjectIndex();
        for (const go of this.scene.sys.displayList.list) {
            const so = go.getSceneObject();
            if (!so || Matter2DInternals.getColliders2D(so).length === 0) continue;
            const guid = this.guidOf(so);
            if (guid) {
                this.objectByGuid.set(guid, go);
                this.guidByObject.set(go, guid);
            }
        }
    }

    private buildEvent(self: GameObject, other: GameObject | null, collisionInfo?: any): Matter2DCollisionEvent {
        return {
            gameObjectA: self,
            gameObjectB: other,
            collisionInfo,
            bodyA: this.getBody(self),
            bodyB: other ? this.getBody(other) : undefined,
        };
    }

    private matchesListenOptions(
        event: Matter2DCollisionEvent,
        options?: Matter2DCollisionListenOptions
    ): boolean {
        if (!options) {
            return true;
        }

        if (options.targets !== undefined) {
            const other = event.gameObjectB;
            if (!other) {
                return false;
            }
            const otherSo = other.getSceneObject();
            const otherGuid = otherSo ? this.guidOf(otherSo) : null;
            if (!otherGuid) {
                return false;
            }
            const targetGuids = this.collectGuids(this.resolveObjects(options.targets));
            if (!targetGuids.has(otherGuid)) {
                return false;
            }
        }

        if (options.filter && !options.filter(event)) {
            return false;
        }

        return true;
    }

    private getBody(go: GameObject): Matter2DBody | undefined {
        const cached = this.cache.get(go);
        if (cached) return cached;
        try {
            const so = go.getSceneObject();
            if (!so) return undefined;
            const rb = go.getEngineComponent('RigidBody2D');
            if (!rb) return undefined;
            const body = new Matter2DBody(go);
            this.cache.set(go, body);
            return body;
        } catch {
            return undefined;
        }
    }
}

export type Matter2DFluidContactPhase = 'enter' | 'stay' | 'exit';

export interface Matter2DFluidContactEvent {
    phase: Matter2DFluidContactPhase;
    emitter: Matter2DFluidEmitter;
    collider: Matter2DCollider;
    /** Current contact count for this pair, not contained water volume. */
    count: number;
    /** Native cumulative contact count; uniqueness is not guaranteed. */
    totalCount: number;
}

export interface Matter2DFluidContactCallbacks {
    onEnter?: (event: Matter2DFluidContactEvent) => void;
    onStay?: (event: Matter2DFluidContactEvent) => void;
    onExit?: (event: Matter2DFluidContactEvent) => void;
}

// Reuse ParticleSystem2D's single LateUpdate dispatch. Never poll the native buffer here:
// another consumer could drain it, and graph subscribers must continue to receive it.
class Matter2DFluidContactSubscription implements Matter2DCollisionSubscription {
    private map: Map<string, any[]> | null = null;
    private key = '';
    private rawEmitter: any = null;
    private rawCollider: any = null;
    private targetComponent: any = null;
    private closed = false;

    constructor(
        private plugin: Matter2DPlugin,
        private emitter: Matter2DFluidEmitter,
        private collider: Matter2DCollider,
        private callbacks: Matter2DFluidContactCallbacks,
    ) {}

    refresh(): void {
        if (this.closed) return;
        const component = Matter2DInternals.getFluidComponent(this.emitter.gameObject);
        const emitter = Matter2DInternals.getFluidRef(component);
        const collider = this.plugin.getColliders(this.collider.gameObject)[this.collider.index];
        if (!component || !collider) { this.off(); return; }
        // An index can shift after removal. Never silently subscribe to a different shape.
        if (this.targetComponent && this.targetComponent !== collider) { this.off(); return; }
        this.targetComponent = collider;
        // A script host can exist before its ref is initialized. Keep the subscription pending.
        if (!emitter) { this.detach(); return; }
        const emitterId = emitter.emitterId;
        const colliderId = collider.colliderId;
        if (this.emitter.gameObject.visible === false || this.collider.gameObject.visible === false ||
            emitter.enabled === false || collider.enabled === false || emitter.enableCollision !== true ||
            !Number.isInteger(emitterId) || emitterId < 0 || !Number.isInteger(colliderId) || colliderId < 0) {
            this.detach();
            return;
        }
        const physics = (APJS.Physics2D as any).getInstance();
        const map = physics.colliderParticleCollisionMap as Map<string, any[]>;
        if (!map || typeof map.get !== 'function' || typeof map.set !== 'function') {
            throw new Error('[Matter2D] Shared fluid contact dispatch is unavailable.');
        }
        const key = `${colliderId},${emitterId}`;
        if (this.map === map && this.key === key && this.rawEmitter === emitter && this.rawCollider === collider &&
            (map.get(key)?.indexOf(this) ?? -1) >= 0) return;
        this.detach();
        const simulator = (APJS.Physics2D as any).getSimulator().getNative();
        const finder = (APJS.Physics2D as any).getCollisionFinder().getNative();
        if (typeof simulator.setParticleEmitterEnableCollisionListener !== 'function' ||
            typeof finder.setCollisionListenerEnabled !== 'function') {
            throw new Error('[Matter2D] Native fluid contact listening is unavailable.');
        }
        simulator.setParticleEmitterEnableCollisionListener(emitterId, true);
        finder.setCollisionListenerEnabled(colliderId, true);
        this.map = map;
        this.key = key;
        this.rawEmitter = emitter;
        this.rawCollider = collider;
        map.set(key, [...(map.get(key) ?? []), this]);
    }

    onHit(state: number, count: number, totalCount: number): void {
        if (this.closed || this.emitter.gameObject.visible === false || this.collider.gameObject.visible === false ||
            !this.emitter.gameObject.getSceneObject() || !this.collider.gameObject.getSceneObject() ||
            this.rawEmitter?.enabled === false || this.rawEmitter?.enableCollision !== true ||
            this.rawCollider?.enabled === false) return;
        if (this.plugin.getColliders(this.collider.gameObject)[this.collider.index] !== this.targetComponent) {
            this.off();
            return;
        }
        if (`${this.rawCollider?.colliderId},${this.rawEmitter?.emitterId}` !== this.key ||
            (this.map?.get(this.key)?.indexOf(this) ?? -1) < 0) return;
        const phases: Matter2DFluidContactPhase[] = ['enter', 'stay', 'exit'];
        const names: Array<keyof Matter2DFluidContactCallbacks> = ['onEnter', 'onStay', 'onExit'];
        if (!phases[state] || !Number.isFinite(count) || count < 0 || !Number.isFinite(totalCount) || totalCount < 0) return;
        this.callbacks[names[state]]?.({
            phase: phases[state], emitter: this.emitter, collider: this.collider, count, totalCount,
        });
    }

    detach(): void {
        if (this.map) {
            // Replace the array instead of splicing a dispatch-in-progress array.
            const remaining = (this.map.get(this.key) ?? []).filter(listener => listener !== this);
            if (remaining.length) this.map.set(this.key, remaining);
            else this.map.delete(this.key);
            this.map = null;
        }
        this.rawEmitter = null;
        this.rawCollider = null;
        // Native flags are shared with graph and rigid-body listeners. Removing our
        // callback is sufficient; do not switch off a listener owned by someone else.
    }

    off(): void {
        if (this.closed) return;
        this.closed = true;
        this.detach();
        this.plugin.removeFluidSubscription(this);
    }
}

export class Matter2DFluidEmitter {
    readonly gameObject: GameObject;

    constructor(gameObject: GameObject) {
        this.gameObject = gameObject;
    }

    private getRaw(): any | null {
        return Matter2DInternals.getFluidRef(Matter2DInternals.getFluidComponent(this.gameObject));
    }

    setEnabled(enabled: boolean): this {
        this.gameObject.setVisible(enabled).setActive(enabled);
        return this;
    }

    setEmitting(enabled: boolean): this {
        const emitter = this.getRaw();
        if (emitter && emitter.startEmit !== undefined) {
            emitter.startEmit = enabled;
        }
        return this;
    }

    /** Initial velocity of subsequent Line particles in px/s, +Y down. */
    setInitialVelocity(velocity: Matter2DVector): this {
        const emitter = this.getRaw();
        if (emitter && emitter.initialVelocity !== undefined) {
            emitter.initialVelocity = new APJS.Vector2f(velocity.x / PIXELS_PER_UNIT, -velocity.y / PIXELS_PER_UNIT);
        }
        return this;
    }

    setCollisionEnabled(enabled: boolean): this {
        const emitter = this.getRaw();
        if (emitter && emitter.enableCollision !== undefined) {
            emitter.enableCollision = enabled;
        }
        return this;
    }

    /** Line only. Updates the emitter configuration without resetting particles. */
    setGravityScale(scale: number): this {
        this.assertRange(scale, 0, Number.MAX_VALUE, 'gravityScale');
        this.requireLine().gravityScale = scale;
        return this;
    }

    setLifetime(seconds: number): this {
        if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('[Matter2D] lifetime must be positive seconds.');
        const emitter = this.requireLine();
        emitter.lifetime = seconds;
        emitter.useLifetime = true;
        return this;
    }

    setUseLifetime(enabled: boolean): this {
        const emitter = this.requireLine();
        if (enabled && (!Number.isFinite(emitter.lifetime) || emitter.lifetime <= 0)) {
            throw new Error('[Matter2D] Configure a positive lifetime before enabling it.');
        }
        emitter.useLifetime = enabled;
        return this;
    }

    setSpawnRate(ratePerSecond: number): this {
        this.assertRange(ratePerSecond, 0, Number.MAX_VALUE, 'spawnRate');
        this.requireLine().spawnRate = ratePerSecond;
        return this;
    }

    private requireLine(): any {
        const emitter = this.getRaw();
        if (!emitter || emitter.emitterType !== 0) {
            throw new Error('[Matter2D] This runtime parameter requires a Line ParticleEmitter2D.');
        }
        return emitter;
    }

    onColliderContact(collider: Matter2DCollider, callbacks: Matter2DFluidContactCallbacks): Matter2DCollisionSubscription {
        return install(this.gameObject.scene).listenFluidContact(this, collider, callbacks);
    }

    setColors(tint: Matter2DFluidColor, edge?: Matter2DFluidColor): this {
        const emitter = this.getRaw();
        if (!emitter) return this;
        emitter.tintColor = this.toColor(tint, 'tint');
        if (edge) {
            emitter.edgeColor = this.toColor(edge, 'edge');
        }
        return this;
    }

    private toColor(value: Matter2DFluidColor, label: string): APJS.Color {
        const alpha = value.a ?? 1;
        this.assertRange(value.r, 0, 1, `${label}.r`);
        this.assertRange(value.g, 0, 1, `${label}.g`);
        this.assertRange(value.b, 0, 1, `${label}.b`);
        this.assertRange(alpha, 0, 1, `${label}.a`);
        return new APJS.Color(value.r, value.g, value.b, alpha);
    }

    private assertRange(value: number, min: number, max: number, label: string): void {
        if (!Number.isFinite(value) || value < min || value > max) {
            throw new Error(`[Matter2D] Fluid ${label} must be within ${min}-${max} (received ${value}).`);
        }
    }
}

export class Matter2DPlugin {
    scene: Scene;
    add: Matter2DAdd;
    world: Matter2DWorld;
    private fluidSubscriptions = new Set<Matter2DFluidContactSubscription>();
    private contactEvents: ReturnType<typeof APJS.EventManager.getGlobalEmitter> | null = null;
    private refreshRegistered = false;
    private resetRegistered = false;
    // Register from the engine update callback, not synchronously from user create().
    // This also retries pending script refs/native IDs, as the graph node does.
    private refreshFluidContacts = () => {
        for (const subscription of this.fluidSubscriptions) {
            try { subscription.refresh(); }
            catch (error) {
                console.error('[Matter2D] Fluid contact registration failed:', error);
                try { subscription.off(); }
                catch (cleanupError) { console.error('[Matter2D] Fluid contact cleanup failed:', cleanupError); }
            }
        }
    };
    private resetFluidContacts = () => {
        for (const subscription of this.fluidSubscriptions) subscription.detach();
    };

    constructor(scene: Scene) {
        this.scene = scene;
        const cache = new WeakMap<GameObject, Matter2DBody>();
        this.add = new Matter2DAdd(scene, cache);
        this.world = new Matter2DWorld(scene, cache);
    }

    removeFluidSubscription(subscription: Matter2DFluidContactSubscription): void {
        this.fluidSubscriptions.delete(subscription);
        if (this.fluidSubscriptions.size === 0 && this.contactEvents) {
            const events = this.contactEvents;
            const refreshRegistered = this.refreshRegistered;
            const resetRegistered = this.resetRegistered;
            this.contactEvents = null;
            this.refreshRegistered = false;
            this.resetRegistered = false;
            try {
                if (refreshRegistered) events.off(PHYSICS_UPDATE_EVENT, this.refreshFluidContacts, this);
            } finally {
                if (resetRegistered) events.off(APJS.EventType.RecordStart, this.resetFluidContacts, this);
            }
        }
    }

    listenFluidContact(
        emitter: Matter2DFluidEmitter, collider: Matter2DCollider, callbacks: Matter2DFluidContactCallbacks,
    ): Matter2DCollisionSubscription {
        if (emitter.gameObject.scene !== this.scene || collider.gameObject.scene !== this.scene) {
            throw new Error('[Matter2D] Fluid contact endpoints must belong to this scene.');
        }
        if (!Matter2DInternals.getFluidComponent(emitter.gameObject)) {
            throw new Error('[Matter2D] Fluid contact source script component does not exist.');
        }
        if (!this.getColliders(collider.gameObject)[collider.index]) {
            throw new Error('[Matter2D] Fluid contact target collider does not exist.');
        }
        const subscription = new Matter2DFluidContactSubscription(this, emitter, collider, callbacks);
        this.fluidSubscriptions.add(subscription);
        try {
            if (!this.contactEvents) {
                this.contactEvents = APJS.EventManager.getGlobalEmitter();
                this.contactEvents.on(PHYSICS_UPDATE_EVENT, this.refreshFluidContacts, this);
                this.refreshRegistered = true;
                this.contactEvents.on(APJS.EventType.RecordStart, this.resetFluidContacts, this);
                this.resetRegistered = true;
            }
        } catch (error) {
            try { subscription.off(); }
            catch (cleanupError) { console.error('[Matter2D] Fluid contact cleanup failed:', cleanupError); }
            throw error;
        }
        return subscription;
    }

    /**
     * Returns the underlying engine collider components attached to a GameObject.
     * Prefer `colliders()` / `collider()` when possible.
     */
    getColliders(gameObject: GameObject): any[] {
        const so = gameObject.getSceneObject();
        return so ? Matter2DInternals.getColliders2D(so) : [];
    }

    colliders(gameObject: GameObject, options?: {type?: 'auto' | 'box' | 'circle'}): Matter2DCollider[] {
        const type = options?.type ?? 'auto';
        const raw = this.getColliders(gameObject);
        const out: Matter2DCollider[] = [];
        for (let i = 0; i < raw.length; i++) {
            const c: any = raw[i];
            if (!c) continue;
            const isBox = c.size !== undefined;
            const isCircle = c.radius !== undefined;
            if (type === 'box' && !isBox) continue;
            if (type === 'circle' && !isCircle) continue;
            out.push(new Matter2DCollider(this, gameObject, i));
        }
        return out;
    }

    colliderCount(gameObject: GameObject): number {
        return this.getColliders(gameObject).length;
    }

    collider(gameObject: GameObject, index: number = 0): Matter2DCollider | null {
        const raw = this.getColliders(gameObject);
        if (index < 0 || index >= raw.length) return null;
        return new Matter2DCollider(this, gameObject, index);
    }

    requireCollider(gameObject: GameObject, index: number = 0): Matter2DCollider {
        const c = this.collider(gameObject, index);
        if (c) return c;
        const so = gameObject.getSceneObject?.();
        const name = so && so.name ? String(so.name) : 'unknown';
        const count = this.colliderCount(gameObject);
        throw new Error(`[Matter2D] Missing collider at index=${index} on '${name}' (colliderCount=${count}). Please update the scene or script index assumptions.`);
    }

    /**
     * Returns a serializable snapshot of collider properties in screen pixels.
     * The component stores world units with local `+Y` up, so values are scaled
     * and offset Y is flipped to the screen convention (`+Y` down).
     */
    getColliderInfo(gameObject: GameObject): Matter2DColliderInfo[] {
        const colliders = this.getColliders(gameObject);
        return colliders.map((c, index) => {
            const info: Matter2DColliderInfo = {index};
            if (!c) return info;
            if ((c as any).isTangible !== undefined) info.isTangible = !!(c as any).isTangible;
            if ((c as any).enabled !== undefined) info.enabled = !!(c as any).enabled;
            if ((c as any).size !== undefined) {
                info.width = (c as any).size.x * PIXELS_PER_UNIT;
                info.height = (c as any).size.y * PIXELS_PER_UNIT;
            }
            if ((c as any).radius !== undefined) info.radius = (c as any).radius * PIXELS_PER_UNIT;
            if ((c as any).offset !== undefined) {
                info.offsetX = (c as any).offset.x * PIXELS_PER_UNIT;
                info.offsetY = -(c as any).offset.y * PIXELS_PER_UNIT;
            }
            return info;
        });
    }

    fluidEmitter(gameObject: GameObject): Matter2DFluidEmitter | null {
        return Matter2DInternals.getFluidComponent(gameObject)
            ? new Matter2DFluidEmitter(gameObject)
            : null;
    }

    requireFluidEmitter(gameObject: GameObject): Matter2DFluidEmitter {
        const emitter = this.fluidEmitter(gameObject);
        if (emitter) return emitter;
        const so = gameObject.getSceneObject?.();
        const name = so && so.name ? String(so.name) : 'unknown';
        throw new Error(`[Matter2D] Missing ParticleEmitter2D on '${name}'. Configure it in SceneBuilder before using the fluid runtime API.`);
    }
}

let gameObjectMatter2DSugarInstalled = false;

function installGameObjectMatter2DSugar() {
    if (gameObjectMatter2DSugarInstalled) return;
    gameObjectMatter2DSugarInstalled = true;

    (GameObject as any).prototype.onCollide = function(callbacks: Matter2DCollisionCallbacks, options?: Matter2DCollisionListenOptions): Matter2DCollisionSubscription {
        return this.scene.matter2d.world.onCollide(this, callbacks, options);
    };

    (GameObject as any).prototype.onOverlap = function(callbacks: Matter2DCollisionCallbacks, options?: Matter2DCollisionListenOptions): Matter2DCollisionSubscription {
        return this.scene.matter2d.world.onOverlap(this, callbacks, options);
    };
}

declare module './Game2D' {
    interface GameObject {
        onCollide(callbacks: Matter2DCollisionCallbacks, options?: Matter2DCollisionListenOptions): Matter2DCollisionSubscription;
        onOverlap(callbacks: Matter2DCollisionCallbacks, options?: Matter2DCollisionListenOptions): Matter2DCollisionSubscription;
    }
}

export function install(scene: any): Matter2DPlugin {
    if (scene?.matter2d?.installed === true) {
        return scene.matter2d as Matter2DPlugin;
    }
    installGameObjectMatter2DSugar();
    const plugin = new Matter2DPlugin(scene);
    (plugin as any).installed = true;
    scene.matter2d = plugin;
    return plugin;
}
