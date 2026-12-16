// Runtime factories only. Sculpt and bake every asset in src/editor/model-build.ts.
// Host handle APIs (no need to re-read visual-runtime.ts):
// - visuals.modelSlot(cfg, {slot, targetSize?, anchor?, yaw?, scale?, fallback}) -> {root, fallback, size:[w,h,d], halfExtents:[hx,hy,hz], createInstance(), releaseInstance(g), update(dt), playClip(name?), dispose()}
// - visuals.soundBank(clipsRecord, cfg?) -> {play(key), stopAll(), dispose()}
// - visuals.outline(target, {color?, width?, opacity?, visible?}) -> {visible:boolean, setColor(c), setTarget(obj), dispose()}
// - visuals.flash(target, {color?, emissive?, squash?, duration?}); visuals.pulse(target, intensity?, duration?); visuals.shake(intensity?, duration?); visuals.animate(duration, (t, easeOut) => void, onRestore?)
import {loadPrebuiltModel} from './runtime/prebuilt-models';
import type {createPresentation} from './runtime/visual-runtime';

export type ScenePalette = {subject: number; accent: number; ground: number};
export type SceneModelOptions = {
  THREE: typeof AGameThree;
  visuals: ReturnType<typeof createPresentation>;
  gamePlayConfig: Record<string, unknown> | undefined;
  palette: ScenePalette;
  showShadow: boolean;
};

export const createSceneModels = ({THREE, visuals, gamePlayConfig, palette, showShadow}: SceneModelOptions) => {
  const loadModel = (key: string): AGameThree.Object3D => {
    const colors = {...palette};
    for (const name of Object.keys(colors) as Array<keyof ScenePalette>) {
      const value = (gamePlayConfig?.[`${name}Color`] as {value?: unknown} | undefined)?.value;
      if (typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)) {
        colors[name] = parseInt(value.slice(1), 16);
      }
    }
    return loadPrebuiltModel(THREE, key, colors);
  };
  const subjectSlot = visuals.modelSlot(gamePlayConfig, {
    slot: 'subjectModel',
    targetSize: [0.76, 1.24, 0.76],
    fallback: () => loadModel('subject'),
  });
  const groundGroup = loadModel('ground');
  groundGroup.traverse(node => {node.receiveShadow = showShadow;});
  const stageRim = loadModel('stageRim');
  const themePiece = loadModel('themePiece');
  const createThemePiece = () => themePiece.clone(true);
  return {subjectSlot, groundGroup, stageRim, themePiece, createThemePiece};
};
