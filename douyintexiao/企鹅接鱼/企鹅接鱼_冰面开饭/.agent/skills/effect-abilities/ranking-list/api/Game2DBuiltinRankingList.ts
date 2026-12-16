/**
 * Runtime adapters for built-in settlement and realtime leaderboard scenes.
 * Import `game2DBuiltinRankingList` or `game2DRealtimeRankingList` from this module.
 *
 * If gameplay uses a built-in `GameRankingListJS`, generated scripts must import
 * `game2DBuiltinRankingList` from `./Game2DBuiltinRankingList` instead of controlling the
 * ranking-list scene object or component directly.
 *
 * Settlement flow:
 * - hide in initial setup
 * - hide and setScore(scene, 0) on every RecordStart / full reset
 * - setScore with the final comparable result before the first show in settlement
 * Realtime flow: setScore(scene, 0) on every RecordStart, then show during gameplay
 * and update the current score as it changes. Time-based scores are updated from
 * Scene.update (integer seconds may be written only when the second changes),
 * not only at completion. Updating HUD text does not update the leaderboard.
 * Both components share the score: use the realtime adapter as the single writer
 * when both exist. A false setScore result means the write failed; retry when ready.
 * Configure sortType at creation: countdown time scores default to descending (0);
 * speedrun completion times where shorter is better use ascending (1). A countdown
 * HUD alone does not change the scoring metric or an explicitly requested order.
 */
export interface Game2DBuiltinRankingListAPI {
    /** Find the underlying GameRankingList ref if the component exists. */
    getRef(scene: unknown): RankingListRef | null;
    /** Set the current/final score, or 0 to reset this round. Returns whether the write succeeded. */
    setScore(scene: unknown, score: number): boolean;
    show(scene: unknown): boolean;
    hide(scene: unknown): boolean;
}

type RankingListRef = {
    name?: string;
    score?: number;
    sortingOrder?: number;
    entity?: {
        visible?: boolean;
    } | null;
};

type RankingListScript = {
    className?: string;
    name?: string;
    score?: number;
    sortingOrder?: number;
    constructor?: { name?: string };
    ref?: RankingListRef | null;
};

type SceneLike = {
    sys?: { engineScene?: SceneLike | null };
    entities?: unknown;
    scene?: SceneLike | null;
    getAllSceneObjects?: () => SceneObjectLike[];
    getSceneObject?: () => SceneObjectLike | null;
    findSceneObject?: (id: string) => SceneObjectLike | null;
};

type SceneObjectLike = {
    enabled: boolean;
    scene?: SceneLike | null;
    getComponents?: (type?: string) => unknown[];
    getComponent?: (type?: string) => unknown;
};

type RankingListComponent = {
    path?: string;
    getSceneObject?: () => SceneObjectLike | null;
    getScript?: () => RankingListScript | null;
    setProperty?: (name: string, value: unknown) => void;
};

type RankingListKind = 'settlement' | 'realtime';

const TOP_RENDER_ORDER = 100000;

const toArray = <T>(list: unknown): T[] => {
    if (!list) return [];
    if (Array.isArray(list)) return list as T[];
    const indexed = list as { size?: () => number; get?: (i: number) => T } | null;
    const size = typeof indexed?.size === 'function' ? indexed.size() : 0;
    if (typeof indexed?.get !== 'function' || size <= 0) return [];
    const out: T[] = [];
    for (let i = 0; i < size; i++) out.push(indexed.get(i));
    return out;
};

const resolveEngineScene = (sceneLike: unknown): SceneLike | null => {
    if (!sceneLike || typeof sceneLike !== 'object') return null;
    const carrier = sceneLike as SceneLike;
    if (carrier.sys?.engineScene) return carrier.sys.engineScene;
    if (typeof carrier.getAllSceneObjects === 'function' || carrier.entities !== undefined) return carrier;
    const sceneFromComponent = carrier.getSceneObject?.()?.scene;
    if (sceneFromComponent) return sceneFromComponent;
    if (carrier.scene) return carrier.scene;
    return null;
};

const isGameRankingListScript = (jsScript: RankingListScript | null | undefined, kind: RankingListKind): boolean => {
    if (!jsScript) return false;
    const names = [
        jsScript.className,
        jsScript.name,
        jsScript.constructor?.name,
        jsScript.ref?.name,
    ];
    if (kind === 'realtime') return names.some(name => name === 'RealtimeGameRankingList');
    return names.some(name =>
        name === 'GameRankingList'
        || name === 'CGGameRankingList'
        || name === 'CGGroupGameRankingList'
    );
};

const isGameRankingListComponent = (comp: RankingListComponent | null | undefined, kind: RankingListKind): comp is RankingListComponent => {
    if (!comp) return false;
    if (isGameRankingListScript(comp.getScript?.() ?? null, kind)) {
        return true;
    }
    if (typeof comp.path === 'string') {
        const realtime = comp.path.endsWith('RealtimeGameRankingList.js');
        return kind === 'realtime' ? realtime : !realtime && comp.path.endsWith('GameRankingList.js');
    }
    return false;
};

const getSceneObjectComponents = (sceneObject: SceneObjectLike | null): RankingListComponent[] => {
    if (!sceneObject) return [];
    const list = toArray<RankingListComponent>(sceneObject.getComponents?.('JSScriptComponent'));
    const single = sceneObject.getComponent?.('JSScriptComponent') as RankingListComponent | null | undefined;
    if (single && list.indexOf(single) < 0) {
        list.push(single);
    }
    return list;
};

const findGameRankingListComponent = (sceneLike: unknown, kind: RankingListKind): RankingListComponent | null => {
    const engineScene = resolveEngineScene(sceneLike);
    if (!engineScene) return null;

    const sceneObjects =
        typeof engineScene.getAllSceneObjects === 'function'
            ? engineScene.getAllSceneObjects()
            : toArray<SceneObjectLike>(engineScene.entities);
    for (const sceneObject of sceneObjects) {
        if (!sceneObject) continue;
        const comps = getSceneObjectComponents(sceneObject);
        for (const comp of comps) {
            if (isGameRankingListComponent(comp, kind)) {
                return comp;
            }
        }
    }
    return null;
};

const setGameRankingListObjectEnabled = (sceneLike: unknown, enabled: boolean, kind: RankingListKind): boolean => {
    const sceneObject = findGameRankingListComponent(sceneLike, kind)?.getSceneObject?.();
    if (!sceneObject) return false;
    sceneObject.enabled = enabled;
    return true;
};

const findGameRankingListRef = (sceneLike: unknown, kind: RankingListKind): RankingListRef | null => {
    const comp = findGameRankingListComponent(sceneLike, kind);
    if (!comp) return null;
    const script = comp.getScript?.() ?? null;
    if (isGameRankingListScript(script, kind)) {
        return script?.ref ?? null;
    }
    return null;
};

const setScriptProperty = (
    sceneLike: unknown,
    propertyName: 'score' | 'sortingOrder',
    value: number,
    kind: RankingListKind
): boolean => {
    const comp = findGameRankingListComponent(sceneLike, kind);
    if (!comp) {
        console.warn(`[Game2DBuiltinRankingList] ${propertyName} update failed: component not found`);
        return false;
    }
    let didSet = false;
    if (typeof comp.setProperty === 'function') {
        comp.setProperty(propertyName, value);
        didSet = true;
    }
    const ref = findGameRankingListRef(sceneLike, kind);
    if (ref && propertyName in ref) {
        (ref as Record<string, unknown>)[propertyName] = value;
        didSet = true;
    }
    const script = comp.getScript?.() ?? null;
    if (script && propertyName in script) {
        (script as Record<string, unknown>)[propertyName] = value;
        didSet = true;
    }
    if (!didSet) {
        console.warn(`[Game2DBuiltinRankingList] ${propertyName} update failed: setter not found`);
        return false;
    }
    console.log(`[Game2DBuiltinRankingList] ${propertyName} set to ${String(value)}`);
    return true;
};

const bringToTop = (sceneLike: unknown, kind: RankingListKind): boolean => {
    const didSet = setScriptProperty(sceneLike, 'sortingOrder', TOP_RENDER_ORDER, kind);
    return didSet;
};

const setRankingListVisible = (sceneLike: unknown, ref: RankingListRef | null, visible: boolean, kind: RankingListKind): boolean => {
    bringToTop(sceneLike, kind);
    if (ref?.entity) {
        ref.entity.visible = visible;
        return true;
    }
    console.warn(`[Game2DBuiltinRankingList] ${visible ? 'show' : 'hide'} failed: ref.entity not found`);
    return false;
};

const createBuiltinRankingList = (kind: RankingListKind): Game2DBuiltinRankingListAPI => ({
    getRef(scene: unknown) {
        return findGameRankingListRef(scene, kind);
    },
    setScore(scene: unknown, score: number) {
        return setScriptProperty(scene, 'score', score, kind);
    },
    show(scene: unknown) {
        setGameRankingListObjectEnabled(scene, true, kind);
        const ref = findGameRankingListRef(scene, kind);
        return setRankingListVisible(scene, ref, true, kind);
    },
    hide(scene: unknown) {
        setGameRankingListObjectEnabled(scene, false, kind);
        return setRankingListVisible(scene, findGameRankingListRef(scene, kind), false, kind);
    },
});

export const game2DBuiltinRankingList = createBuiltinRankingList('settlement');
export const game2DRealtimeRankingList = createBuiltinRankingList('realtime');
