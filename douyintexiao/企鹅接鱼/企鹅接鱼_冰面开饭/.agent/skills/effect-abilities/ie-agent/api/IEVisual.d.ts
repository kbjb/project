/** Runtime adapter for APJS.IEVisual; synchronized by compileProject. */
export type IEVisualStatus = 'updated' | 'missing_component' | 'ambiguous_component'
    | 'not_ready' | 'invalid_input' | 'error' | 'unavailable';
export type IEVisualResult = {success: boolean; status: IEVisualStatus};
export interface IEVisualAPI {
    /** 按 applicationId 获取指定场景内唯一的 SurfaceGraphScript 组件，无需 Inspector 绑定。 */
    findComponent(scene: APJS.Scene, applicationId: string): APJS.Component | null;
    /** 传入组件引用、实际控制 ID 和有限值。 */
    setFloat(component: APJS.Component, controlId: string, value: number): IEVisualResult;
    setVector2(component: APJS.Component, controlId: string, value: APJS.Vector2f): IEVisualResult;
    setVector3(component: APJS.Component, controlId: string, value: APJS.Vector3f): IEVisualResult;
    setVector4(component: APJS.Component, controlId: string, value: APJS.Vector4f): IEVisualResult;
    /** 手势结束、输入丢失或生命周期重置时恢复全部控制默认值。 */
    resetControls(component: APJS.Component): IEVisualResult;
}
export declare const ieVisual: IEVisualAPI;
