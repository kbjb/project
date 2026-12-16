/**
 * Runtime adapters for built-in settlement and realtime leaderboard scenes.
 * Use `game2DBuiltinRankingList` or `game2DRealtimeRankingList` for the selected component.
 *
 * If gameplay uses a built-in `GameRankingListJS`, generated scripts must use
 * `game2DBuiltinRankingList` instead of controlling its object or component directly.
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
declare type RankingListRef = {
    name?: string;
    score?: number;
    sortingOrder?: number;
    entity?: {
        visible?: boolean;
    } | null;
};
export declare const game2DBuiltinRankingList: Game2DBuiltinRankingListAPI;
/** Controls the realtime leaderboard; setScore uses the current game score. */
export declare const game2DRealtimeRankingList: Game2DBuiltinRankingListAPI;
export {};
