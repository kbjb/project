/**
 * Runtime adapter for an imported IE visual effect.
 * compileProject synchronizes this file to Assets/UserScriptRuntime.
 * Find the component by applicationId in the current scene, then reuse its reference.
 */
export type IEVisualStatus = 'updated' | 'missing_component' | 'ambiguous_component'
    | 'not_ready' | 'invalid_input' | 'error' | 'unavailable';

export type IEVisualResult = {success: boolean; status: IEVisualStatus};

export interface IEVisualAPI {
    /** 按 applicationId 获取指定场景内唯一的 SurfaceGraphScript 组件；不存在或有歧义时返回 null。 */
    findComponent(scene: APJS.Scene, applicationId: string): APJS.Component | null;
    /** 按实际语义控制 ID 写入有限 float，范围由宿主合同约束。 */
    setFloat(component: APJS.Component, controlId: string, value: number): IEVisualResult;
    /** 向量必须为对应的 APJS 类型；各分量按宿主合同范围钳制。 */
    setVector2(component: APJS.Component, controlId: string, value: APJS.Vector2f): IEVisualResult;
    setVector3(component: APJS.Component, controlId: string, value: APJS.Vector3f): IEVisualResult;
    setVector4(component: APJS.Component, controlId: string, value: APJS.Vector4f): IEVisualResult;
    /** 恢复全部 float 和向量控制的合同默认值。 */
    resetControls(component: APJS.Component): IEVisualResult;
}

const getRuntimeAPI = (): IEVisualAPI | null => {
    if (typeof APJS === 'undefined') return null;
    const api = APJS.IEVisual;
    return api && typeof api.findComponent === 'function' && typeof api.setFloat === 'function' ? api : null;
};

export const ieVisual: IEVisualAPI = {
    findComponent(scene, applicationId) {
        return getRuntimeAPI()?.findComponent(scene, applicationId) ?? null;
    },
    setFloat(component, controlId, value) {
        if (!component || !controlId || typeof value !== 'number' || !Number.isFinite(value)) {
            return {success: false, status: 'invalid_input'};
        }
        const api = getRuntimeAPI();
        if (!api) return {success: false, status: 'unavailable'};
        return api.setFloat(component, controlId, value);
    },
    setVector2(component, controlId, value) {
        const api = getRuntimeAPI();
        if (!api || typeof api.setVector2 !== 'function') return {success: false, status: 'unavailable'};
        return api.setVector2(component, controlId, value);
    },
    setVector3(component, controlId, value) {
        const api = getRuntimeAPI();
        if (!api || typeof api.setVector3 !== 'function') return {success: false, status: 'unavailable'};
        return api.setVector3(component, controlId, value);
    },
    setVector4(component, controlId, value) {
        const api = getRuntimeAPI();
        if (!api || typeof api.setVector4 !== 'function') return {success: false, status: 'unavailable'};
        return api.setVector4(component, controlId, value);
    },
    resetControls(component) {
        if (!component) return {success: false, status: 'invalid_input'};
        const api = getRuntimeAPI();
        if (!api || typeof api.resetControls !== 'function') return {success: false, status: 'unavailable'};
        return api.resetControls(component);
    },
};
