/**
 * Runtime adapter for the built-in ExportExcludedMaskJS component.
 * Import mosaic from ./UserScriptRuntime/Mosaic in the gameplay controller.
 * This delegates to the host API; it does not implement masking or posting.
 * Do not modify this managed adapter from generated gameplay code.
 *
 * 「开始出现马赛克」对应组件属性 showMask。
 * 在结果生成、倒计时结束等需要展示遮挡的事件中调用：
 *   const result = mosaic.setVisible(mosaicObject, true);
 * 在需要取消遮挡的事件中传 false，并检查 result.success。
 * mosaicObject 必须是原生 APJS.SceneObject，不是 Game2D 包装对象。
 * 接口只修改运行时 showMask 并触发原生同步，不修改对象 enabled，
 * 也不回写工程中保存的初始值；初始值通过 sceneOps set_component 配置 showMask。
 * 自动重置开启时，录制开始会恢复保存值；需要覆盖时在后续首个 update 调用一次，
 * 不要每帧重复写入，也不要把自行取消遮挡称为“投稿后解锁”。
 */
export type MosaicStatus = 'updated' | 'missing_component' | 'ambiguous_component'
    | 'not_ready' | 'invalid_input' | 'error' | 'unavailable';

export type MosaicResult = {
    success: boolean;
    status: MosaicStatus;
};

export interface MosaicAPI {
    /** 设置「开始出现马赛克」的运行时 showMask：true 展示，false 隐藏。 */
    setVisible(object: unknown, visible: boolean): MosaicResult;
    /** 读取运行时 showMask；null 表示当前无法确认。 */
    getVisible(object: unknown): boolean | null;
}

type NativeMosaicAPI = Pick<MosaicAPI, 'setVisible' | 'getVisible'>;

const getRuntimeAPI = (): NativeMosaicAPI | null => {
    const api = APJS.Mosaic as NativeMosaicAPI | undefined;
    return api && typeof api.setVisible === 'function' && typeof api.getVisible === 'function' ? api : null;
};

export const mosaic: MosaicAPI = {
    setVisible(object, visible) {
        if (!object || typeof visible !== 'boolean') {
            return {success: false, status: 'invalid_input'};
        }
        const api = getRuntimeAPI();
        if (!api) return {success: false, status: 'unavailable'};
        try {
            return api.setVisible(object, visible);
        } catch {
            return {success: false, status: 'error'};
        }
    },
    getVisible(object) {
        const api = getRuntimeAPI();
        if (!object || !api) return null;
        try {
            return api.getVisible(object);
        } catch {
            return null;
        }
    },
};
