import type {ShapeKit, VertexLightOptions, OfflineLightOptions} from './shape-kit';

export interface ModelBuildContext {
  THREE: typeof AGameThree;
  kit: ShapeKit;
  config: {gamePlayConfig?: Record<string, unknown>; presentation?: Record<string, unknown>};
  /** Project-relative delivered image, loaded before buildModels is called. */
  textures: Record<string, AGameThree.Texture>;
}

export interface ModelDefinition {
  root: AGameThree.Object3D;
  /** Default is fast vertex AO/GI on publish; false is only for unlit glow/HUD pieces. */
  bake?: false | {mode?: 'vertex'; options?: VertexLightOptions} | {mode: 'offline'; options?: OfflineLightOptions};
  optimize?: boolean;
  /** @deprecated Ignored; kept optional for legacy compatibility. */
  preview?: Record<string, unknown>;
  /** @deprecated Ignored; kept optional for legacy compatibility. */
  reference?: Record<string, unknown>;
}

export interface ModelBuildPlan {
  /** Delivered paths relative to the workspace, e.g. assets/leaves.png. */
  textures?: Record<string, string>;
}
