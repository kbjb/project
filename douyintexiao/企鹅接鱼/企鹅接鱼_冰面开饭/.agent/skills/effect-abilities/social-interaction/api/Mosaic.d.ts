/**
 * Runtime adapter for the built-in ExportExcludedMaskJS component.
 * Use mosaic for gameplay visibility control; masking and posting remain native.
 * compileProject synchronizes Mosaic.ts to Assets/UserScriptRuntime.
 */
export type MosaicStatus = 'updated' | 'missing_component' | 'ambiguous_component'
    | 'not_ready' | 'invalid_input' | 'error' | 'unavailable';
export type MosaicResult = {
    success: boolean;
    status: MosaicStatus;
};
export interface MosaicAPI {
    /**
     * 控制「开始出现马赛克」对应的运行时 showMask：true 展示，false 隐藏。
     * 传入原生 APJS.SceneObject；不修改对象 enabled 或工程保存的初始值。
     * 在指定玩法事件中调用一次，检查返回的 success；不要每帧重复写入。
     */
    setVisible(object: unknown, visible: boolean): MosaicResult;
    /** 读取运行时 showMask；null 表示 API、组件或运行时尚不可用。 */
    getVisible(object: unknown): boolean | null;
}
export declare const mosaic: MosaicAPI;
