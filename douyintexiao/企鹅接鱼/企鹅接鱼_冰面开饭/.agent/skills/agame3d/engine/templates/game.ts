// AGame host skeleton. Replace the placeholder gameplay and UI while preserving the typed contracts.
require('libs/agame-adapter.js');
const THREE = require('libs/three.js');
const {UI, designViewport} =
  require('./addons/three-ui.js') as typeof import('../types/three-ui');
const {createExperienceRuntime} = require('./experience-runtime.js');
const {createGamePlayConfig} =
  require('./runtime/gameplay-config.js') as typeof import('./runtime/gameplay-config');
const {createPresentation} =
  require('./runtime/visual-runtime.js') as typeof import('./runtime/visual-runtime');
const {createSceneModels} =
  require('./models.js') as typeof import('./models');
const {
  clampToVisibleBounds,
  createRendererPlan,
  visibleBoundsAtPlane,
} = require('./runtime/interaction-contracts.js') as typeof import('./runtime/interaction-contracts');

type Viewport = {
  width: number;
  height: number;
  pixelRatio: number;
  safeArea?: tt.SystemInfo['safeArea'];
};

type IndexedObject = AGameThree.Object3D & {
  userData: {index?: string | number};
};

const readConfig = (): AGameConfig => {
  try {
    const fs = typeof tt !== 'undefined' ? tt.getFileSystemManager() : undefined;
    if (fs?.readFileSync) {
      return JSON.parse(fs.readFileSync('game.config.json', 'utf8')) as AGameConfig;
    }
  } catch {
    // Host preview may not expose a file API.
  }
  return {gamePlayConfig: {controlRange: {value: 2.2}}};
};

const configNumber = (entry: AGameConfigValue | unknown, fallback: number): number => {
  const value =
    entry && typeof entry === 'object' && 'value' in entry
      ? (entry as AGameConfigValue).value
      : entry;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const configString = (entry: AGameConfigValue | unknown, fallback: string): string => {
  const value =
    entry && typeof entry === 'object' && 'value' in entry
      ? (entry as AGameConfigValue).value
      : entry;
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback;
};

const configBool = (entry: AGameConfigValue | unknown, fallback: boolean): boolean => {
  const value =
    entry && typeof entry === 'object' && 'value' in entry
      ? (entry as AGameConfigValue).value
      : entry;
  return typeof value === 'boolean' ? value : fallback;
};

const configColor = (entry: AGameConfigValue | unknown, fallback: number): number => {
  const value =
    entry && typeof entry === 'object' && 'value' in entry
      ? (entry as AGameConfigValue).value
      : entry;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(0xffffff, Math.round(value)));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().replace(/^0x/i, '#');
    const raw = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    if (/^[0-9a-fA-F]{3}$/.test(raw)) {
      const expanded = raw
        .split('')
        .map(ch => ch + ch)
        .join('');
      return parseInt(expanded, 16);
    }
    if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) {
      return parseInt(raw.slice(0, 6), 16);
    }
  }
  return fallback;
};

const configColorCss = (entry: AGameConfigValue | unknown, fallback: string): string => {
  const fallbackNum = parseInt(fallback.replace(/^#/, '').slice(0, 6), 16);
  const hex = configColor(entry, Number.isFinite(fallbackNum) ? fallbackNum : 0xffffff);
  return `#${hex.toString(16).padStart(6, '0').toUpperCase()}`;
};

const getHostCanvas = (): HTMLCanvasElement => {
  if (typeof window !== 'undefined' && window.canvas) {
    return window.canvas;
  }
  const element =
    typeof document !== 'undefined' ? document.getElementById('gameCanvas') : null;
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error('AGame host canvas is missing');
  }
  return element;
};

const readViewport = (canvas: HTMLCanvasElement): Viewport => {
  if (typeof tt !== 'undefined' && typeof tt.getSystemInfoSync === 'function') {
    const info = tt.getSystemInfoSync();
    return {
      ...createRendererPlan(
        info.windowWidth || info.screenWidth || 720,
        info.windowHeight || info.screenHeight || 1280,
        info.pixelRatio || info.devicePixelRatio || 1,
      ),
      safeArea: info.safeArea,
    };
  }
  return createRendererPlan(
    canvas.clientWidth || canvas.width || 720,
    canvas.clientHeight || canvas.height || 1280,
    1,
  );
};

/**
 * Moves `current` toward `target` by a fixed fraction per unit of time rather than per
 * frame, so the motion looks identical at 30fps and 60fps. `halfLife` is the seconds it
 * takes to close half the remaining distance.
 *
 * Use this instead of `current += (target - current) * 0.1`: that form moves twice as far
 * per second when the frame rate doubles, which is why the same code feels different on
 * different devices.
 */
const damp = (
  current: number,
  target: number,
  halfLife: number,
  deltaTime: number,
): number => target + (current - target) * Math.pow(2, -deltaTime / halfLife);

const loadImage = (
  relativePath: string,
  onDone: (image: HTMLImageElement | null) => void,
): void => {
  let image: HTMLImageElement | null = null;
  try {
    image =
      typeof tt !== 'undefined' && typeof tt.createImage === 'function'
        ? tt.createImage()
        : new Image();
  } catch {
    onDone(null);
    return;
  }
  image.onload = () => onDone(image);
  image.onerror = () => onDone(null);
  image.src = relativePath;
};

const createRenderer = (
  canvas: HTMLCanvasElement,
  view: Viewport,
): AGameThree.WebGLRenderer => {
  // Pre-size the host surface before requesting a WebGL context so Krypton/native backing
  // framebuffers allocate at full high-DPI resolution instead of the 300x150 / NaN stub default.
  canvas.width = Math.max(1, Math.round(view.width * view.pixelRatio));
  canvas.height = Math.max(1, Math.round(view.height * view.pixelRatio));
  let renderer: AGameThree.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true});
  } catch (error) {
    // Some hosts only hand back a drawing context when it is requested explicitly.
    const context = canvas.getContext
      ? canvas.getContext('webgl2', {alpha: true, antialias: true})
      : null;
    if (!context) {
      throw new Error(`AGame renderer creation failed: ${String(error)}`);
    }
    renderer = new THREE.WebGLRenderer({canvas, context, antialias: true, alpha: true});
  }
  renderer.setClearColor(0x000000, 0);
  view.pixelRatio = Math.min(view.pixelRatio,
    renderer.capabilities.maxTextureSize / Math.max(view.width, view.height));
  renderer.setPixelRatio(view.pixelRatio);
  renderer.setSize(view.width, view.height, false);
  // Without this the whole scene renders washed out against the camera feed.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
};

// Placeholder palette. Replace it with colors sampled from the concept image and Brief so
// materials, background, fog and HUD share one color system.
const PALETTE = {
  subject: 0xffd36b,
  subjectAccent: 0x3a4a6b,
  ground: 0x6ec4ff,
  hudText: '#ffffff',
  hudAccent: '#ffd36b',
};

const findByIndex = <T extends IndexedObject>(
  list: readonly T[],
  index: string | number,
): T | null => list.find(item => item.userData.index === index) ?? null;

const createGame = () => {
  const config = readConfig();
  const gameplay = config.gamePlayConfig ?? {};
  const experience = createExperienceRuntime({
    seed: config.gameDescription?.gameName,
    maxEvents: 160,
    contract: config.experienceContract,
  });
  let controlRange = configNumber(gameplay.controlRange, 2.2);
  let moveSmoothness = configNumber(gameplay.moveSmoothness, 0.06);
  const showShadow = configBool(gameplay.showShadow, true);
  const subjectColor = configColor(gameplay.subjectColor, PALETTE.subject);
  const accentColor = configColor(gameplay.accentColor, PALETTE.subjectAccent);
  const groundColor = configColor(gameplay.groundColor, PALETTE.ground);
  const hudAccentCss = configColorCss(gameplay.accentColor, PALETTE.hudAccent);
  let standbyText = configString(gameplay.standbyText, '开拍后按住左右拖动控制目标');
  const canvas = getHostCanvas();
  const requestedRatio = config.presentation?.pixelRatio ?? 1;
  const renderPixelRatio = Number.isFinite(requestedRatio) && requestedRatio > 0 ? requestedRatio : 1;
  let view = readViewport(canvas);
  view.pixelRatio = renderPixelRatio;
  const renderer = createRenderer(canvas, view);

  const scene = new THREE.Scene();
  const visuals = createPresentation(THREE, renderer, scene, config.presentation);
  renderer.shadowMap.enabled = showShadow;
  const camera = new THREE.PerspectiveCamera(34, view.width / view.height, 0.1, 200);
  camera.position.set(0, 5.2, 8.8);
  camera.lookAt(0, 0.9, 0);
  scene.add(camera);
  const hudViewport = (): ReturnType<typeof designViewport> => {
    const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
    return designViewport(view.width, view.height, buffer.x, buffer.y);
  };
  let design = hudViewport();
  const hud = new UI(THREE, {
    canvas: tt.createCanvas(),
    width: design.width,
    height: design.height,
    pixelRatio: design.pixelRatio,
    maxTextureSize: renderer.capabilities.maxTextureSize,
    theme: {text: PALETTE.hudText, primary: hudAccentCss, font: 'sans-serif', fontSize: 24},
  });
  hud.mesh.name = 'hud';
  const hudSafe = (): {left: number; right: number; top: number; actionBottom: number} => {
    const safe = view.safeArea;
    const portraitWidth = Math.min(hud.width, hud.height * (9 / 16));
    const cropMargin = Math.max(0, (hud.width - portraitWidth) * 0.5);
    const recordingDiameter = Math.min(view.width, view.height) * 0.3;
    const recordingTop = Math.min(view.height * 0.82,
      (safe?.bottom ?? view.height) - recordingDiameter - 8 * design.scale) / design.scale;
    return {
      left: Math.round(cropMargin + Math.max(40, (safe?.left ?? 0) / design.scale + 8)),
      right: Math.round(cropMargin + Math.max(40, (view.width - (safe?.right ?? view.width)) / design.scale + 8)),
      top: Math.max(148, (safe?.top ?? 0) / design.scale + 8),
      actionBottom: Math.max(185, hud.height - recordingTop + 24),
    };
  };
  // Standby prompt only: visible before recording starts, hidden once gameplay begins.
  // Add only the HUD controls explicitly drawn in conceptImage and UI spec.
  const hudStandby = hud.pin('text', 'top-left', {
    x: 40, y: 148, height: 42,
    text: standbyText, fontSize: 24, color: hudAccentCss,
  }).bind(() => {
    const safe = hudSafe();
    return {x: safe.left, y: safe.top, width: hud.width - safe.left - safe.right};
  });

  // Geometry is built in src/editor/model-build.ts; src/models.ts loads prebuilt assets.
  const modelRuntime = visuals.modelRuntime;
  const {subjectSlot, groundGroup, stageRim, themePiece, createThemePiece} = createSceneModels({
    THREE,
    visuals,
    gamePlayConfig: config.gamePlayConfig,
    palette: {
      subject: subjectColor,
      accent: accentColor,
      ground: groundColor,
    },
    showShadow,
  });
  const subject = subjectSlot.root;
  subject.name = 'subject';
  groundGroup.name = 'ground';
  stageRim.name = 'stageRim';
  subject.position.set(0, 0, 0);
  subject.userData.index = 'subject';
  scene.add(subject);
  scene.add(groundGroup);
  scene.add(stageRim);
  const pieceEmitter = visuals.emitter(createThemePiece);
  const contact = modelRuntime.contactShadow(0.6, 0.25);
  contact.mesh.name = 'contactShadow';
  contact.mesh.visible = showShadow;
  contact.mesh.position.set(0, 0.01, 0);
  scene.add(contact.mesh);

  let bounds = visibleBoundsAtPlane(50, view.width / view.height, 8);
  // Gameplay truth. Snapping a value here is fine and often required, because hit tests and
  // scoring need an exact answer the same frame the rule fires.
  const state = {
    recordingStarted: false,
    previous: 0,
    pointerDown: false,
    pointerStartX: 0,
    pointerOriginControl: 0,
    pointerActiveId: null as number | null,
    control: 0,
    frame: 0,
    rendered: false,
  };
  // What the viewer sees. Only tick() writes these, and only by easing toward the values
  // above. Assigning a mesh transform or material colour straight from a gameplay branch is
  // what makes a landing or a state change look like it teleported.
  const presentation = {
    subjectX: 0,
    cameraX: 0,
    // One-shot cues decay here every frame. Raise one from a gameplay outcome — landed,
    // hit, collected — and never from a raw pointer event: a cue tied to the finger is lit
    // almost all the time and stops carrying information. Keep the decay shorter than the
    // gap between the events that raise it.
    impact: 0,
  };

  /**
   * A worked example of the "continuous adjustment" input shape, not a game shape. It is here
   * because it is the shortest thing that exercises the whole contract — relative-to-press
   * mapping, a unit with dimensions, a gameplay value, and a damped presentation value — so the
   * split stays visible when you replace it.
   *
   * Replace it with whatever the brief asks for. The other two shapes are instantaneous
   * triggers (tap, fist, pinch: judge throughout the hold, not on the entry frame) and
   * follow-the-hand (anchor on the point the viewer aims with, ease with a short half-life).
   * Nothing below assumes the controlled quantity is horizontal, or that there is one subject.
   */
  const applyHeldSwipe = (x: number): void => {
    if (!state.pointerDown) {
      return;
    }
    const pointerX = x;
    const unit = Math.max(28, view.width * 0.1);
    const delta = (pointerX - state.pointerStartX) / (unit * 2);
    const nextControl = Math.max(-1, Math.min(1, state.pointerOriginControl + delta));
    if (Math.abs(nextControl - state.control) >= 0.01) {
      state.control = nextControl;
      experience.effect('control_changed', {control: state.control});
    }
  };

  const pointerStart = (x: number, id: number): void => {
    if (!state.recordingStarted) {
      return;
    }
    const pointerX = x;
    state.pointerDown = true;
    state.pointerStartX = pointerX;
    state.pointerOriginControl = state.control;
    state.pointerActiveId = id;
    experience.input('pointer_start', {x: pointerX});
  };

  const pointerMove = (x: number, id: number): void => {
    if (!state.recordingStarted || !state.pointerDown || state.pointerActiveId !== id) {
      return;
    }
    applyHeldSwipe(x);
  };

  const pointerEnd = (x: number | undefined, id: number): void => {
    if (!state.recordingStarted || !state.pointerDown || state.pointerActiveId !== id) {
      return;
    }
    if (x !== undefined) {
      applyHeldSwipe(x);
    }
    state.pointerDown = false;
    state.pointerActiveId = null;
    presentation.impact = 1;
    // Event-specific, theme-matched 3D feedback (`emitter` / `flash` / `animate` / `pulse`):
    // implement each event described in design_brief.md's 事件声画反馈 with its own 3D carrier.
    const releaseDirX = state.control >= 0 ? 0.65 : -0.65;
    pieceEmitter.emit(subject, {dir: [releaseDirX, 0.75, 0.25], spread: 0.72, count: 7, color: accentColor});
    visuals.flash(stageRim, {color: accentColor, emissive: 0.85, duration: 0.28});
    visuals.pulse(subject, 0.18);
    experience.recover('pointer_released', {control: state.control});
  };

  const uiPointers = new Map<number, {x: number; y: number}>();
  const inputDisposers: Array<() => void> = [];
  let disposed = false;
  const cancelInput = (): void => {
    for (const [id, point] of uiPointers) {hud.pointer('cancel', point.x, point.y, id);}
    uiPointers.clear();
    state.pointerDown = false;
    state.pointerActiveId = null;
  };
  const dispatchPointer = (
    type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, id: number,
  ): void => {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(y)) {return;}
    const point = {x: x / design.scale, y: y / design.scale};
    if (type === 'down') {
      if (hud.pointer(type, point.x, point.y, id)) {
        uiPointers.set(id, point);
        return;
      }
      if (state.pointerActiveId === null) {pointerStart(x, id);}
    } else if (uiPointers.has(id)) {
      uiPointers.set(id, point);
      hud.pointer(type, point.x, point.y, id);
      if (type === 'up' || type === 'cancel') {uiPointers.delete(id);}
    } else if (type === 'move') {
      pointerMove(x, id);
    } else {
      pointerEnd(type === 'cancel' ? undefined : x, id);
    }
  };
  if (typeof tt !== 'undefined' && typeof tt.onTouchStart === 'function') {
    const forward = (type: 'down' | 'move' | 'up' | 'cancel') => (event: AGameTouchEvent): void => {
      const sx = typeof event.viewWidth === 'number' && Number.isFinite(event.viewWidth) && event.viewWidth > 0
        ? view.width / event.viewWidth : 1;
      const sy = typeof event.viewHeight === 'number' && Number.isFinite(event.viewHeight) && event.viewHeight > 0
        ? view.height / event.viewHeight : 1;
      for (const touch of event.changedTouches ?? event.touches ?? []) {
        dispatchPointer(type, (touch.clientX ?? touch.x ?? 0) * sx, (touch.clientY ?? touch.y ?? 0) * sy,
          touch.identifier ?? 0);
      }
    };
    const down = forward('down');
    const move = forward('move');
    const up = forward('up');
    const cancel = forward('cancel');
    tt.onTouchStart(down); tt.onTouchMove(move); tt.onTouchEnd(up); tt.onTouchCancel(cancel);
  } else {
    for (const [name, type] of [
      ['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'cancel'],
    ] as const) {
      const listener = (event: AGamePointerEvent): void => {
        const rect = canvas.getBoundingClientRect?.() ??
          {left: 0, top: 0, width: view.width, height: view.height};
        dispatchPointer(type, (event.clientX - rect.left) * view.width / rect.width,
          (event.clientY - rect.top) * view.height / rect.height, event.pointerId);
      };
      canvas.addEventListener(name, listener);
      inputDisposers.push(() => canvas.removeEventListener?.(name, listener));
    }
  }
  let viewportDirty = false;
  const invalidateViewport = (): void => {if (!disposed) {viewportDirty = true;}};
  if (typeof tt !== 'undefined') {tt.onWindowResize?.(invalidateViewport);}
  if (typeof window !== 'undefined') {window.addEventListener?.('resize', invalidateViewport);}
  inputDisposers.push(() => {
    if (typeof window !== 'undefined') {window.removeEventListener?.('resize', invalidateViewport);}
  });
  const resizeViewport = (): void => {
    if (!viewportDirty) {return;}
    viewportDirty = false;
    cancelInput();
    view = readViewport(canvas);
    view.pixelRatio = Math.min(renderPixelRatio,
      renderer.capabilities.maxTextureSize / Math.max(view.width, view.height));
    renderer.setPixelRatio(view.pixelRatio);
    renderer.setSize(view.width, view.height, false);
    camera.aspect = view.width / view.height;
    camera.updateProjectionMatrix();
    bounds = visibleBoundsAtPlane(50, camera.aspect, 8);
    design = hudViewport();
    hud.resize(design.width, design.height, design.pixelRatio);
    hud.refresh();
  };

  const enterStandby = (): void => {
    cancelInput();
    visuals.clearEffects();
    state.recordingStarted = false;
    state.previous = 0;
    state.pointerDown = false;
    state.pointerActiveId = null;
    state.control = 0;
    presentation.subjectX = 0;
    presentation.cameraX = 0;
    presentation.impact = 0;
    subject.position.set(0, 0, 0);
    subject.scale.set(1, 1, 1);
    camera.position.x = 0;
    hudStandby.set({text: standbyText, visible: true});
  };

  const resetRun = (): void => {
    cancelInput();
    visuals.clearEffects();
    state.recordingStarted = true;
    experience.startRun('RecordStart');
    state.previous = 0;
    state.pointerDown = false;
    state.pointerActiveId = null;
    state.control = 0;
    state.frame = 0;
    state.rendered = false;
    // A reset is the one place presentation may jump: there is no previous pose worth
    // easing from, and gliding in from the last round would read as a stray animation.
    presentation.subjectX = 0;
    presentation.cameraX = 0;
    presentation.impact = 0;
    subject.position.set(0, 0, 0);
    subject.scale.set(1, 1, 1);
    camera.position.x = 0;
    hudStandby.set({visible: false});
    experience.state('PLAYING');
    experience.boundsSample(bounds);
    experience.ready({target: 'subject'});
  };

  const attachRecordingReset = (): void => {
    enterStandby();
    if (typeof tt === 'undefined' || typeof tt.onEffectEvent !== 'function') {
      resetRun();
      return;
    }
    tt.onEffectEvent(event => {
      if (disposed) {return;}
      try {
        const args = JSON.parse(event.args) as unknown;
        if (!Array.isArray(args) || args[0] !== 2200) {
          return;
        }
        if (args[1] === 1) {
          resetRun();
        } else if (args[1] === 0 || args[1] === 2) {
          enterStandby();
        }
      } catch {
        // Ignore malformed host events.
      }
    });
  };

  let frameHandle = 0;
  const liveConfig = createGamePlayConfig(config, {
    controlRange: (value: number) => {controlRange = value;},
    moveSmoothness: (value: number) => {moveSmoothness = value;},
    standbyText: (value: string) => {
      standbyText = value;
      if (!state.recordingStarted) {hudStandby.set({text: value});}
    },
    showShadow: (value: boolean) => {
      renderer.shadowMap.enabled = value;
      contact.mesh.visible = value;
      for (const root of [subject, groundGroup]) {
        root.traverse((object: AGameThree.Object3D) => {
          if (object instanceof THREE.Mesh) {
            object.castShadow = value;
            object.receiveShadow = value;
          }
        });
      }
    },
  });
  const tick = (time: number): void => {
    if (disposed) {return;}
    resizeViewport();
    if (!state.recordingStarted) {
      renderer.render(scene, camera);
      hud.tick(0);
      hud.render(renderer);
      if (!state.rendered) {
        state.rendered = true;
        experience.renderReady({width: view.width, height: view.height});
      }
      frameHandle = requestAnimationFrame(tick);
      return;
    }
    const deltaTime =
      state.previous === 0 ? 0 : Math.min((time - state.previous) / 1000, 0.05);
    state.previous = time;
    state.frame += 1;

    const controlTarget = clampToVisibleBounds(
      state.control * controlRange,
      bounds.minX,
      bounds.maxX,
      0.35,
    );
    // The subject reacts quickly so the control still feels direct; the camera trails with a
    // longer half-life so it settles instead of mirroring every twitch.
    presentation.subjectX = damp(presentation.subjectX, controlTarget, moveSmoothness, deltaTime);
    presentation.cameraX = damp(presentation.cameraX, controlTarget * 0.35, 0.22, deltaTime);
    presentation.impact = Math.max(0, presentation.impact - deltaTime / 0.18);

    subject.position.x = presentation.subjectX;
    contact.mesh.position.x = subject.position.x;
    contact.update(Math.max(0, subject.position.y));
    // Volume-preserving squash: widening without flattening reads as growth, not impact.
    const squash = presentation.impact * 0.22;
    subject.scale.set(1 + squash, 1 - squash * 0.8, 1 + squash);
    camera.position.x = presentation.cameraX;
    camera.lookAt(presentation.subjectX * 0.5, 0.55, 0);
    renderer.render(scene, camera);
    if (deltaTime >= 0 && state.frame % 60 === 0) {
      experience.sample({
        objects: scene.children.length,
        triangles: renderer.info.render.triangles,
      });
    }
    hud.tick(deltaTime);
    hud.render(renderer);
    if (!state.rendered) {
      state.rendered = true;
      experience.renderReady({width: view.width, height: view.height});
    }
    frameHandle = requestAnimationFrame(tick);
  };

  attachRecordingReset();
  void visuals.environmentReady.then(() => {
    if (!disposed) {frameHandle = requestAnimationFrame(tick);}
  }).catch(() => {}); // The presentation loader records the initialization error.

  return {
    resetRun,
    findByIndex,
    loadImage,
    diagnostics: experience.snapshot,
    dispose: (): void => {
      if (disposed) {return;}
      disposed = true;
      liveConfig.dispose();
      cancelAnimationFrame(frameHandle);
      cancelInput();
      inputDisposers.forEach(dispose => dispose());
      hud.dispose();
      scene.remove(contact.mesh);
      contact.dispose();
      visuals.dispose();
      modelRuntime.disposeTree(subject);
      modelRuntime.disposeTree(groundGroup);
      modelRuntime.disposeTree(stageRim);
      modelRuntime.disposeTree(themePiece);
      renderer.dispose();
    },
  };
};

// The host evaluates game.js as a plain script. Do not export the entry.
createGame();
