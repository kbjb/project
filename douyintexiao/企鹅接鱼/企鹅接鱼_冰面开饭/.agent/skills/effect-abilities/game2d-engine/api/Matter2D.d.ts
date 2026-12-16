/**
 * Matter2D.d.ts - optional Matter2D API surface.
 *
 * Recommended usage:
 * 1) call `install(this)` inside a Scene `create()` or `init()`
 * 2) access via `this.matter2d` or `gameObject.onCollide(...)`
 */

import { EventEmitter, GameObject, PhysicsObjectSource, Scene } from './Game2D';

/** Internal pixel/world scale. Matter2D APIs already perform this conversion. */
export declare const PIXELS_PER_UNIT: 32;

export declare function install(scene: any): Matter2DPlugin;

//
// Matter2D (Matter-like wrapper on the engine's 2D physics components)
//

export interface Matter2DVector {
  x: number;
  y: number;
}

/**
 * Normalized RGBA channels, each in [0, 1]; omitted alpha defaults to 1.
 * Divide 8-bit RGB values by 255 (orange: { r: 1, g: 0.5, b: 0, a: 1 }).
 * Non-finite or out-of-range channels are rejected by setColors().
 */
export interface Matter2DFluidColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

/**
 * Force application modes.
 *
 * | Mode | Behavior | Uses mass? | Typical use |
 * | --- | --- | --- | --- |
 * | `force` | Registers a persistent force contribution | Yes | Permanent wind/thrust |
 * | `acceleration` | Registers a persistent acceleration contribution | No | Permanent acceleration |
 * | `impulse` | One-shot, instant | Yes | Mass-dependent hit, explosion, knockback |
 * | `velocityChange` | One-shot, instant | No | Mass-independent kick |
 *
 * Each `force` / `acceleration` call adds another persistent contribution.
 * Do not call either mode every frame. The current adapter has no public
 * removal API.
 */
export type Matter2DForceMode =
  | 'force'
  | 'acceleration'
  | 'impulse'
  | 'velocityChange';

/**
 * Matter2D units:
 * - Use screen pixels for collider geometry and body motion (`+Y` down), like Phaser.
 * - Collider size, radius and offset are converted between screen pixels and
 *   the collider component's world-unit representation by the adapter.
 * - Position is measured from the screen's top-left.
 * - The adapter performs all internal coordinate conversion. Do not offset from
 *   the screen center, flip Y, or divide values by `PIXELS_PER_UNIT`.
 * - Angular velocity is in radians per second; positive values rotate
 *   counter-clockwise (opposite of Game2D `setAngle` clockwise-positive degrees).
 */

export type Matter2DCollisionEventName =
  | 'collisionstart'
  | 'collisionactive'
  | 'collisionend';

export interface Matter2DCollisionEvent {
  /**
   * The source/listened object for this callback.
   *
   * In pair-based APIs this is the object from the first argument. In event-style
   * APIs this is the listened object passed to `world.onCollide/onOverlap`.
   */
  gameObjectA: GameObject;
  /**
   * The other object involved in this callback, if it could be resolved.
   *
   * Use this for collision routing. Route either by object reference
   * (`event.gameObjectB === wall`) or by authored/runtime name
   * (`event.gameObjectB?.getName() === 'wall'`).
   */
  gameObjectB: GameObject | null;
  /** Raw collision payload from the underlying collider callback. */
  collisionInfo?: any;
  /** Best-effort body wrappers if created via matter2d.add.* */
  bodyA?: Matter2DBody;
  bodyB?: Matter2DBody;
}

export interface Matter2DCollisionCallbacks {
  /**
   * Fired once on the first contact frame.
   */
  onStart?: (event: Matter2DCollisionEvent) => void;

  /**
   * Fired every frame while still overlapping.
   *
   * For score gates / sensors with extra conditions, prefer `onActive`
   * (plus an "already triggered" flag) over only `onStart`, to avoid missed triggers.
   */
  onActive?: (event: Matter2DCollisionEvent) => void;

  /**
   * Fired once when the overlap ends. Typically used to reset state.
   */
  onEnd?: (event: Matter2DCollisionEvent) => void;
}

export interface Matter2DCollisionListenOptions {
  /**
   * Optional dynamic target filter. Resolved on every event, so new children added
   * into a target Group are automatically included.
   */
  targets?: PhysicsObjectSource;
  /**
   * Optional semantic filter after GameObject adaptation.
   */
  filter?: (event: Matter2DCollisionEvent) => boolean;
}

export interface Matter2DCollisionSubscription {
  off(): void;
}

export declare class Matter2DBody {
  readonly gameObject: GameObject;
  readonly parts: any[];
  readonly part: any;
  /**
   * Returns screen-pixel velocity with `+Y` down.
   */
  getVelocity(): Matter2DVector;
  /**
   * Recommended for player-controlled jumps, launches, and prescribed
   * trajectories: set once in screen pixels per second. `x > 0` moves right,
   * `x < 0` moves left, `y > 0` moves down, and `y < 0` moves up. Do not set
   * velocity every frame when forces and collisions should control normal motion.
   *
   * For a target displacement `(dx, dy)` reached in `T` seconds under the
   * acceleration returned by `getGravity()`:
   * `vx = (dx - 0.5 * gravity.x * T * T) / T`
   * `vy = (dy - 0.5 * gravity.y * T * T) / T`
   *
   * These equations assume a dynamic body, unfrozen axes, zero damping,
   * normal physics time speed, no contact, and no other forces.
   */
  setVelocity(velocityPx: Matter2DVector): this;
  /**
   * Returns angular velocity in radians per second. Positive values are
   * counter-clockwise (opposite sign of Game2D `setAngle`).
   */
  getAngularVelocity(): number;
  /** Uses the same units and direction convention as `getAngularVelocity()`. */
  setAngularVelocity(value: number): this;

  /**
   * `true` makes the body static: it is not simulated but still participates
   * in contacts, and its position may be driven through the GameObject.
   *
   * `false` returns transform ownership to physics. Set the body dynamic before
   * applying velocity or force, and do not concurrently drive the same
   * transform through `gameObject.setPosition(...)`. Use `body.setPosition(...)`
   * only to reposition/teleport a dynamic body. For dragging, drive the GameObject
   * while static, then release with `setStatic(false)` before setting velocity or
   * applying a deliberately mass-dependent impulse.
   */
  getStatic(): boolean;
  setStatic(value: boolean): this;

  /** Axis locks; true freezes position on that axis. */
  getFreezePosition(): {x: boolean; y: boolean};
  setFreezePosition(x: boolean, y: boolean): this;

  /**
   * Whether gravity affects the body.
   *
   * For physics-driven motion, enable gravity and use one-shot velocity or
   * impulse commands. For fully manual motion, disable gravity before
   * integrating and writing movement yourself. Do not mix both ownership
   * models for the same movement phase.
   */
  getAllowGravity(): boolean;
  setAllowGravity(value: boolean): this;

  /**
   * Gravity multiplier. `setAllowGravity(false)` disables gravity without
   * changing the stored multiplier.
   */
  getGravityScale(): number;
  setGravityScale(value: number): this;
  /**
   * Returns the configured gravitational acceleration in screen pixels per
   * second squared (`+Y` down), derived from world gravity, `gravityScale`
   * and `setAllowGravity(...)`. With default settings this returns
   * `{x: 0, y: 313.6}`.
   *
   * This is a configuration value: it does not become zero while the body is
   * temporarily `static` or while axes are frozen, and it does not fold in
   * `Physics2D.timeSpeed`.
   */
  getGravity(): Matter2DVector;

  /**
   * Mass of the body in kilograms.
   *
   * Affects how `applyForce(..., mode)` changes velocity in mass-dependent
   * linear modes (`force`, `impulse`). Must be a finite positive number;
   * non-finite or non-positive values are rejected.
   */
  getMass(): number;
  setMass(value: number): this;

  /**
   * Angular damping. Higher values make the body stop rotating faster.
   */
  getAngularDamping(): number;
  setAngularDamping(value: number): this;

  /**
   * Matter-like naming alias for linear damping.
   */
  getFrictionAir(): number;
  setFrictionAir(value: number): this;

  /**
   * Applies a physical force or impulse in screen coordinates (`+X` right, `+Y` down).
   * Mode behavior is defined by `Matter2DForceMode`; the adapter performs all
   * pixel/world conversion.
   *
   * Prefer `setVelocity(...)` for ordinary jumps, launches, and prescribed
   * trajectories. Use `impulse` for mass-dependent one-shot impacts. Persistent
   * modes accumulate on repeated calls and must not be added every frame.
   */
  applyForce(forcePx: Matter2DVector, mode?: Matter2DForceMode): this;

  /**
   * Gets current position in screen pixels (top-left origin, `+Y` down).
   */
  getPosition(): Matter2DVector;

  /**
   * Sets position in screen pixels (top-left origin, `+Y` down).
   *
   * Note: for dynamic bodies this acts like a teleport.
   */
  setPosition(xPx: number, yPx: number): this;

  /**
   * Applies torque to the rigid body in engine physical units (no pixel
   * scaling). Only `'force'` (persistent torque) and `'impulse'` (one-shot
   * angular kick) are supported; passing `'acceleration'` or
   * `'velocityChange'` throws, because rotational inertia is not exposed.
   *
   * Positive torque rotates counter-clockwise, matching angular velocity.
   */
  applyTorque(value: number, mode?: 'force' | 'impulse'): this;
}

export interface Matter2DColliderInfo {
  index: number;
  /**
   * Whether this collider blocks physically.
   *
   * Important: a blocking/separating contact requires BOTH colliders in the contact to have
   * `isTangible === true`. If either side is non-tangible (`false`), the interaction is treated
   * as overlap/pass-through (no blocking).
   */
  isTangible?: boolean;
  /** Inherited from the underlying component when available. */
  enabled?: boolean;
  /**
   * Box-like size in screen pixels (if collider exposes `size`).
   * Values do not fold in the object's runtime world scale.
   */
  width?: number;
  height?: number;
  /** Circle radius in screen pixels (if collider exposes `radius`). */
  radius?: number;
  /**
   * Collider offset in screen pixels relative to the object's
   * reference point, screen convention with `+Y` down (if collider exposes `offset`).
   */
  offsetX?: number;
  offsetY?: number;
}

export declare class Matter2DCollider {
  readonly gameObject: GameObject;
  readonly index: number;
  getInfo(): Matter2DColliderInfo;
  /**
   * Sets whether this collider is tangible.
   *
   * Note: blocking/separation happens only when BOTH colliders in a contact are tangible.
   */
  setTangible(isTangible: boolean): this;
  /**
   * Enables or disables the collider component. Object visibility also controls
   * physics participation; use this method only when a visible object must
   * temporarily stop collision and overlap callbacks.
   */
  setEnabled(enabled: boolean): this;
  /** Sets box size in screen pixels. No-op for non-box colliders. */
  setSize(width: number, height: number): this;
  /** Sets collider offset in screen pixels with `+Y` down. */
  setOffset(x: number, y: number): this;
  /** Sets circle radius in screen pixels. No-op for non-circle colliders. */
  setRadius(r: number): this;
}

export declare class Matter2DAdd {
  constructor(scene: Scene);
  sprite(x: number, y: number, templateId: string): Matter2DBody;
  existing(gameObject: GameObject): Matter2DBody;
}

export declare class Matter2DWorld extends EventEmitter {
  constructor(scene: Scene);
  /**
   * Registers a collision rule for a specific pair of object sets.
   *
   * Best for static, known pairs or small fixed sets.
   * Physical blocking requires both colliders to be tangible.
   */
  addCollider(
    object1: PhysicsObjectSource,
    object2: PhysicsObjectSource,
    callbacks?: Matter2DCollisionCallbacks
  ): void;
  /**
   * Registers an overlap rule for a specific pair of object sets. At least one
   * collider must be non-tangible. Best for static, known overlap pairs.
   */
  addOverlap(
    object1: PhysicsObjectSource,
    object2: PhysicsObjectSource,
    callbacks?: Matter2DCollisionCallbacks
  ): void;
  /**
   * Registers an event-style collision listener.
   *
   * Best when the listened object is stable and targets may be created later.
   * The listened `object` source is bound at registration time; adding later-spawned objects
   * into that source Group does not bind new listeners. Register later-spawned sources explicitly,
   * or keep one stable source and put later-spawned objects in `options.targets`.
   * In callbacks, use `event.gameObjectB` for the contacted object. Route either
   * by object reference (`event.gameObjectB === wall`) or by authored/runtime
   * name (`event.gameObjectB?.getName() === 'wall'`). Do not build custom id
   * fallback helpers.
   */
  onCollide(
    object: PhysicsObjectSource,
    callbacks?: Matter2DCollisionCallbacks,
    options?: Matter2DCollisionListenOptions
  ): Matter2DCollisionSubscription;
  /**
   * Registers an event-style overlap listener. Source and target binding follow
   * `onCollide(...)`. Best for dynamic pickups, gates, checkpoints, and sensors.
   */
  onOverlap(
    object: PhysicsObjectSource,
    callbacks?: Matter2DCollisionCallbacks,
    options?: Matter2DCollisionListenOptions
  ): Matter2DCollisionSubscription;
  /**
   * Receives events from sources registered through onCollide/onOverlap or
   * addCollider/addOverlap; does not automatically watch every scene object.
   * May be registered before or after the source. Event-style sources bind only
   * phases requested by a local callback or a world listener.
   */
  on(
    event: Matter2DCollisionEventName,
    listener: (event: Matter2DCollisionEvent) => void,
    context?: any
  ): void;
}

/**
 * Native aggregate contact state for one emitter/collider pair:
 * enter begins contact, stay reports continuing contact, exit ends contact.
 * These are pair-level reports, not separate callbacks for each particle;
 * exit does not mean the emitter has emptied or all water has left a container.
 */
export type Matter2DFluidContactPhase = 'enter' | 'stay' | 'exit';

/** Native contact report forwarded without synthesizing counts or deduplicating particles. */
export interface Matter2DFluidContactEvent {
  /** Contact state reported by the particle system. */
  phase: Matter2DFluidContactPhase;
  /** The subscribed fluid source. */
  emitter: Matter2DFluidEmitter;
  /** The subscribed collider, including non-tangible sensors. */
  collider: Matter2DCollider;
  /** Native current contact count for this pair; not flow rate or contained water volume. */
  count: number;
  /**
   * Native cumulative contact count, not an adapter-maintained sum.
   * Unique-particle counting and reset on gameplay-round changes are not guaranteed.
   * Do not use it as an exact measure of water quantity.
   */
  totalCount: number;
}

/**
 * Fresh native reports are dispatched in ParticleSystem2D's LateUpdate after
 * particle simulation; registration does not replay earlier reports.
 * There is no guarantee of one callback per render frame or physics substep.
 * onStay is a continuing-contact report, not a periodic timer.
 */
export interface Matter2DFluidContactCallbacks {
  /** Called when the native pair enters contact. */
  onEnter?: (event: Matter2DFluidContactEvent) => void;
  /** Called when a fresh native report indicates continuing contact. */
  onStay?: (event: Matter2DFluidContactEvent) => void;
  /** Called when the native pair exits contact. */
  onExit?: (event: Matter2DFluidContactEvent) => void;
}

export declare class Matter2DFluidEmitter {
  readonly gameObject: GameObject;
  constructor(gameObject: GameObject);
  /**
   * Shows or hides the whole emitter object. Hiding it also hides particles that
   * have already been emitted.
   */
  setEnabled(enabled: boolean): this;
  /**
   * Controls the engine's `startEmit`/pause flag.
   *
   * Use only for Line emission after validating it in Preview. It does not hide
   * the emitter, but it is not a stable freeze/release mechanism for a
   * prefilled Polygon water mass.
   */
  setEmitting(enabled: boolean): this;
  /**
   * Updates the initial velocity for subsequently emitted Line particles.
   *
   * Use this to change the stream's launch direction or speed at runtime. The
   * vector uses screen pixels per second, the same as SceneOps `initialVelocity`
   * and body.setVelocity: `+X` points right and `+Y` points down. It does not move
   * or alter particles already emitted, and is not used by Polygon water masses.
   */
  setInitialVelocity(velocity: Matter2DVector): this;
  /** Enables or disables particle collision work. */
  setCollisionEnabled(enabled: boolean): this;
  /** Line-only emitter configuration; no existing-particle or Polygon reset guarantee. */
  setGravityScale(scale: number): this;
  /**
   * Sets particle lifetime in seconds and enables useLifetime. Line only.
   * Lifetime is measured from each particle's creation; entering a container or
   * contacting a collider does not restart it.
   *
   * This does not schedule emission to stop; use setEmitting(false) at the
   * planned stop event. Particle lifetime and emission duration are separate.
   * Calling this during initialization/reset also turns lifetime on: if the
   * planned baseline disables it, explicitly restore setUseLifetime(false).
   * This is configuration, not a particle reset/rebuild API; do not rely on it
   * to reset existing particle ages/distribution or restore expired particles.
   *
   * @param seconds A finite, strictly positive lifetime in seconds.
   */
  setLifetime(seconds: number): this;
  /**
   * Toggles lifetime in the emitter configuration. Line only.
   * Enabling requires an already configured finite, strictly positive lifetime;
   * setLifetime(seconds) configures that value and also enables it.
   * Disabling leaves the configured lifetime value unchanged.
   * This does not start/stop emission, clear particles, or restore their initial
   * ages/distribution. Restore the source plan's flag during initialization/reset.
   */
  setUseLifetime(enabled: boolean): this;
  /**
   * Sets the Line emission rate in particles per second; Polygon emitters throw.
   * Updates emitter configuration, without resetting or replaying existing particles.
   * @param ratePerSecond A finite number >= 0.
   */
  setSpawnRate(ratePerSecond: number): this;
  /**
   * Aggregate native particle contact, separate from rigid-body onCollide/onOverlap.
   * Tangible walls and non-tangible sensors are supported. Endpoints may initially
   * be disabled; contacts require enabled endpoints and fluid collision.
   * Delivers fresh enter/stay/exit records with native count and totalCount.
   * Native registration runs on an engine update, after the script ref and IDs
   * are ready. Bindings refresh on RecordStart/re-enable. Registration failures
   * are logged and cancel the affected subscription.
   * Register once and reuse across rounds; stopping emission does not unsubscribe.
   * Call off() when replacing a listener/target or leaving its scene. It is idempotent
   * and preserves native flags shared with graph/rigid-body listeners.
   */
  onColliderContact(collider: Matter2DCollider, callbacks: Matter2DFluidContactCallbacks): Matter2DCollisionSubscription;
  /** Updates fluid body and optional edge colors. Values are RGBA in the 0-1 range. */
  setColors(tint: Matter2DFluidColor, edge?: Matter2DFluidColor): this;
}

export declare class Matter2DPlugin {
  scene: Scene;
  add: Matter2DAdd;
  world: Matter2DWorld;
  /**
   * Returns lightweight collider wrappers for a GameObject.
   *
   * Note:
   * - `index` is the collider's position in the engine-provided collider list and may change if the scene collider order changes.
   */
  colliders(gameObject: GameObject, options?: { type?: 'auto' | 'box' | 'circle' }): Matter2DCollider[];
  colliderCount(gameObject: GameObject): number;
  /** Returns one collider by index, or `null` when missing. */
  collider(gameObject: GameObject, index?: number): Matter2DCollider | null;
  /** Returns one collider by index and throws when missing. */
  requireCollider(gameObject: GameObject, index?: number): Matter2DCollider;
  /** Returns collider snapshots in screen-pixel units. */
  getColliderInfo(gameObject: GameObject): Matter2DColliderInfo[];
  /** Returns a wrapper for the ParticleEmitter2D script host, or null when missing. */
  fluidEmitter(gameObject: GameObject): Matter2DFluidEmitter | null;
  /** Requires the script host; its ref/native IDs may still be pending initialization. */
  requireFluidEmitter(gameObject: GameObject): Matter2DFluidEmitter;
}

declare module './Game2D' {
  interface GameObject {
    /**
     * Object-level sugar for `scene.matter2d.world.onCollide(this, ...)`.
     */
    onCollide(
      callbacks: Matter2DCollisionCallbacks,
      options?: Matter2DCollisionListenOptions
    ): Matter2DCollisionSubscription;
    /**
     * Object-level sugar for `scene.matter2d.world.onOverlap(this, ...)`.
     */
    onOverlap(
      callbacks: Matter2DCollisionCallbacks,
      options?: Matter2DCollisionListenOptions
    ): Matter2DCollisionSubscription;
  }
}
