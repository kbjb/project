// Editor model & material factory. Never imported by runtime game code.
// Sculpt every reference-board asset here; `setupAGame publish` bakes AO/GI and exports offline GLB assets automatically.
import {mixColor, shadeColor, smoothstep} from './shape-kit';
import type {ModelBuildContext, ModelDefinition} from './model-contract';

export type ScenePalette = {
  subject: number;
  accent: number;
  ground: number;
};

export const buildModels = ({THREE, kit, config}: ModelBuildContext): Record<string, ModelDefinition> => {
  const value = (key: string, fallback: number): number => {
    const entry = config.gamePlayConfig?.[key] as {value?: unknown} | undefined;
    const color = entry?.value;
    return typeof color === 'string' ? new THREE.Color(color).getHex() : typeof color === 'number' ? color : fallback;
  };
  const palette = {subject: value('subjectColor', 0x78c9ee), accent: value('accentColor', 0xffad42), ground: value('groundColor', 0xc7dfcf)};
  const showShadow = true;

  const surfaceBump = kit.noiseTexture({size: 64, cells: 12, low: 0.84, high: 1.0, repeat: [4, 4]});
  const bodyLook = kit.looks.soft(palette.subject, {bump: surfaceBump, bumpScale: 0.015, roughness: 0.52});
  const accentLook = kit.looks.glossy(palette.accent, {roughness: 0.36});
  const groundLook = kit.looks.matte(palette.ground, {roughness: 0.56});
  const trimLook = kit.looks.matte(0xfaf3e3, {roughness: 0.5});
  const eyeLook = kit.looks.glossy(0x1e2428, {roughness: 0.08});
  bodyLook.userData.agameColor = {key: 'subject', base: palette.subject};
  accentLook.userData.agameColor = {key: 'accent', base: palette.accent};
  groundLook.userData.agameColor = {key: 'ground', base: palette.ground};

  // Main subject wrapped in visuals.modelSlot so creators can swap in a custom .glb from Inspector
  // while keeping a rich multi-part procedural sculpture as the default.
  // NOTE: `kit.blob({size: [w, h, d]})` takes FULL width/height/depth (surface reaches ±w/2, ±h/2, ±d/2),
  // whereas `kit.tube(points, r)` and `kit.revolve([[r, y]])` take RADIUS `r`. Overlap joints by 20%-35%,
  // and angle the head/defining feature slightly toward the camera so it reads clearly in 3/4 view.
  const subject = (() => {
      const group = new THREE.Group();
      const torso = kit.mesh(
        kit.blob({
          size: [0.68, 0.78, 0.72],
          shape: ([x, y, z]) => {
            const taper = 1 - 0.18 * smoothstep(-0.2, 1, y);
            return [x * taper, y, z * (1 - 0.12 * z)];
          },
        }),
        bodyLook,
        {at: [0, 0.39, 0]},
      );
      const collar = kit.mesh(
        kit.revolve([[0.28, -0.05], [0.33, 0], [0.29, 0.05]], {smooth: true, sides: 24, color: palette.accent}),
        accentLook,
        {at: [0, 0.69, 0]},
      );
      // Articulated head group angled slightly so facial features/beak break the outer silhouette
      const head = kit.pivot('head', [0, 0.89, 0]);
      head.rotation.y = -0.28;
      head.add(
        kit.mesh(
          kit.blob({
            size: [0.52, 0.50, 0.50],
            roundness: [0.7, 0.6, 1],
            shape: ([x, y, z]) => [x * (1 - 0.08 * y), y, z],
          }),
          bodyLook,
        ),
        kit.mesh(
          kit.loft({
            spine: t => [0, -0.02 - 0.03 * t * t, 0.22 + 0.32 * t],
            section: (t, a) => {
              const r = Math.max(0.08, 1 - 0.78 * t);
              return [Math.cos(a * Math.PI * 2) * 0.12 * r, Math.sin(a * Math.PI * 2) * 0.065 * r];
            },
            color: t => mixColor(0xffbe3b, palette.accent, t),
          }),
          accentLook,
          {name: 'front'},
        ),
      );
      for (const side of [-1, 1]) {
        head.add(
          kit.mesh(kit.blob({size: [0.075, 0.095, 0.055], color: 0x1e2428}), eyeLook, {at: [side * 0.15, 0.06, 0.21]}),
          kit.mesh(kit.blob({size: [0.028, 0.034, 0.025], color: 0xffffff}), trimLook, {at: [side * 0.165, 0.085, 0.23]}),
        );
        // Layered side wings / fins with feather sub-lobes
        const wing = kit.pivot(side < 0 ? 'leftArm' : 'rightArm', [side * 0.31, 0.45, 0]);
        wing.add(
          kit.mesh(
            kit.blob({
              size: [0.18, 0.38, 0.44],
              shape: ([x, y, z]) => [x, y * (1 - 0.32 * Math.max(0, -z)), z],
            }),
            bodyLook,
            {rotate: [0.12, 0, side * 0.18]},
          ),
        );
        group.add(wing);
      }
      // Extruded crest / badge emblem demonstrating surface detail construction
      const emblem = kit.mesh(
        kit.extrude([[-0.09, -0.07], [0.09, -0.07], [0, 0.10]], {depth: 0.03, bevel: 0.01, color: 0xfff6e0}),
        trimLook,
        {at: [0, 0.47, 0.35]},
      );
      torso.castShadow = showShadow;
      group.add(torso, collar, head, emblem);
      return group;
  })();

  // Multi-layered stage slice: foundation + striped main deck (top surface at y = 0) + raised curbs.
  // The tool optimizes static parts after baking; palette-bound material boundaries remain intact.
  const groundGroup = new THREE.Group();
  const baseFoundation = kit.mesh(
    kit.bevelBox(6.6, 0.16, 8.4, {color: shadeColor(palette.ground, -0.18), bevel: 0.03}),
    groundLook,
    {at: [0, -0.22, -1]},
  );
  const baseBoard = kit.mesh(
    kit.bevelBox(6.0, 0.20, 8.0, {color: palette.ground, bevel: 0.03}),
    Object.assign(kit.looks.matte(palette.ground, {
      map: kit.stripeTexture({colors: [0xffffff, 0xe4eef6], count: 4, repeat: [1, 8]}),
    }), {userData: {agameColor: {key: 'ground', base: palette.ground}}}),
    {at: [0, -0.10, -1]},
  );
  for (const side of [-1, 1]) {
    groundGroup.add(
      kit.mesh(kit.bevelBox(0.22, 0.16, 8.0, {color: 0xfaf3e3, bevel: 0.028}), trimLook, {at: [side * 2.96, 0.02, -1]}),
      kit.mesh(kit.blob({size: [0.28, 0.20, 0.28], color: palette.accent}), accentLook, {at: [side * 2.96, 0.13, 2.75]}),
    );
  }
  baseBoard.receiveShadow = showShadow;
  groundGroup.add(baseFoundation, baseBoard);

  // Keep the border separate so runtime events can flash it without covering the subject.
  const stageRim = new THREE.Group();
  for (const side of [-1, 1]) {
    stageRim.add(
      kit.mesh(kit.bevelBox(0.08, 0.06, 7.6, {color: palette.accent, bevel: 0.015}), accentLook, {at: [side * 2.82, 0.06, -1]}),
    );
  }
  // Bake the theme micro-piece once; the runtime emitter clones this prebuilt prototype.
  const themePiece = kit.mesh(kit.bevelBox(0.11, 0.07, 0.11, {color: palette.accent, bevel: 0.02}), accentLook);

  return {
    subject: {root: subject},
    ground: {root: groundGroup},
    stageRim: {root: stageRim},
    themePiece: {root: themePiece},
  };
};
