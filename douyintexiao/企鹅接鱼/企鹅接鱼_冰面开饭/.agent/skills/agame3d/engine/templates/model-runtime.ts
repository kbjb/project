// Runtime support for prebuilt GLB assets. Geometry and baking belong to editor/shape-kit.
import {createBakedLightRestorer} from '../shared/baked-light';
export type P3 = readonly [number, number, number];
type V3 = [number, number, number];
type Disposable = {dispose(): void};
type RawGeometry = AGameThree.BufferGeometry & {
  attributes: Record<string, {count: number} | undefined>;
  index: {count: number} | null;
};
type Orientable = AGameThree.Object3D & {
  quaternion: {setFromUnitVectors(from: AGameThree.Vector3, to: AGameThree.Vector3): unknown};
};
const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const span = edge1 - edge0;
  const t = clamp((x - edge0) / (Math.abs(span) < 1e-9 ? 1e-9 : span), 0, 1);
  return t * t * (3 - 2 * t);
};
const sub = (a: P3, b: P3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const addScaled = (a: P3, b: P3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: P3): number => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: P3, fallback: P3 = [0, 1, 0]): V3 => {
  const size = length(a);
  return size < 1e-9 ? [...fallback] : [a[0] / size, a[1] / size, a[2] / size];
};

/** Analytic two-bone IK for existing model joints. */
export const solveTwoBone = (
  root: P3, target: P3, upperLength: number, lowerLength: number, bendToward: P3,
): {joint: V3; end: V3} => {
  if (![upperLength, lowerLength].every(v => Number.isFinite(v) && v > 0) ||
    ![root, target, bendToward].every(p => p.every(Number.isFinite))) {
    throw new Error('model-runtime: solveTwoBone requires finite points and finite positive bone lengths.');
  }
  const toTarget = sub(target, root), distance = length(toTarget);
  if (!Number.isFinite(distance)) {throw new Error('model-runtime: solveTwoBone requires a finite target distance.');}
  const direction: V3 = distance > 0 ? [toTarget[0] / distance, toTarget[1] / distance, toTarget[2] / distance] : [0, -1, 0];
  const reach = clamp(distance, Math.abs(upperLength - lowerLength), upperLength + lowerLength);
  const scale = Math.max(upperLength, lowerLength), upper = upperLength / scale, lower = lowerLength / scale, r = reach / scale;
  const cosRoot = reach === 0 ? 0 : clamp((upper * upper + r * r - lower * lower) / (2 * upper * r), -1, 1);
  const sinRoot = Math.sqrt(1 - cosRoot * cosRoot);
  const fallbackBend = normalize(cross(direction, Math.abs(direction[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const bend = normalize(addScaled(bendToward, direction, -dot(bendToward, direction)), fallbackBend);
  return {
    joint: addScaled(addScaled(root, direction, upperLength * cosRoot), bend, upperLength * sinRoot),
    end: addScaled(root, direction, reach),
  };
};

export type ContactShadow = {
  mesh: AGameThree.Mesh<AGameThree.PlaneGeometry, AGameThree.MeshBasicMaterial>;
  update(height: number): void;
  dispose(): void;
};
export type CharacterAnimAction = 'idle' | 'run' | 'jump' | 'slide' | 'dive' | 'hit';
export type CharacterAnimState = {
  action?: CharacterAnimAction;
  time: number;
  actionProgress?: number;
  lateralVelocity?: number;
  forwardZ?: -1 | 1;
  strideFrequency?: number;
};

export const createModelRuntime = (THREE: typeof AGameThree) => {
  const scratchFrom = new THREE.Vector3(0, 1, 0), scratchTo = new THREE.Vector3();
  const attachBakedLight = createBakedLightRestorer(THREE);

  /** Stretch an existing unit-Y model segment between moving endpoints. */
  const alignBetween = (object: AGameThree.Object3D, from: P3, to: P3): void => {
    if (![from, to].every(point => point.every(Number.isFinite))) {
      throw new Error('model-runtime: alignBetween requires finite endpoints.');
    }
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], span = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(span)) {throw new Error('model-runtime: alignBetween requires a finite span.');}
    const mx = from[0] + to[0], my = from[1] + to[1], mz = from[2] + to[2];
    object.position.set(
      Number.isFinite(mx) ? mx / 2 : from[0] / 2 + to[0] / 2,
      Number.isFinite(my) ? my / 2 : from[1] / 2 + to[1] / 2,
      Number.isFinite(mz) ? mz / 2 : from[2] / 2 + to[2] / 2,
    );
    if (span > 0) {scratchTo.set(dx / span, dy / span, dz / span);}
    else {scratchTo.set(0, 1, 0);}
    (object as Orientable).quaternion.setFromUnitVectors(scratchFrom, scratchTo);
    object.scale.set(1, span, 1);
  };

  /** Presentation shadow over a camera feed. */
  const contactShadow = (radius: number, opacity = 0.35): ContactShadow => {
    const canvas = tt.createCanvas();
    canvas.width = 64; canvas.height = 64;
    const context = canvas.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.55, 'rgba(0,0,0,0.45)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient; context.fillRect(0, 0, 64, 64);
    }
    const map = new THREE.CanvasTexture(canvas);
    const material = new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, opacity});
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), material);
    shadow.rotation.set(-Math.PI / 2, 0, 0);
    return {
      mesh: shadow,
      update: (height: number) => {
        const lift = Math.max(0, height) / Math.max(1e-6, radius), spread = 1 + lift * 0.35;
        shadow.scale.set(spread, spread, 1);
        material.opacity = opacity * clamp(1 - lift * 0.3, 0.15, 1);
      },
      dispose: () => {shadow.geometry.dispose(); material.dispose(); map.dispose();},
    };
  };
  const stats = (root: AGameThree.Object3D): {meshes: number; triangles: number} => {
    let meshes = 0, triangles = 0;
    root.traverse(object => {
      const geometry = object.geometry as RawGeometry | undefined, position = geometry?.attributes?.position;
      if (!geometry || !position) {return;}
      meshes += 1;
      triangles += Math.floor((geometry.index ? geometry.index.count : position.count) / 3) * ((object as {count?: number}).count ?? 1);
    });
    return {meshes, triangles};
  };
  const disposeTree = (root: AGameThree.Object3D): void => {
    const seen = new Set<unknown>();
    const release = (item: Disposable | undefined): void => {
      if (item && !seen.has(item)) {seen.add(item); item.dispose();}
    };
    root.traverse(object => {
      if ((object as {isInstancedMesh?: boolean}).isInstancedMesh) {release(object as unknown as Disposable);}
      release(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        const textured = material as (Disposable & Record<string, unknown>) | undefined;
        for (const value of Object.values(textured ?? {})) {
          if ((value as {isTexture?: boolean} | null)?.isTexture) {release(value as Disposable);}
        }
        release(material);
      }
    });
  };

  type SavedTransform = {node: AGameThree.Object3D; x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number};
  type CharacterRig = {
    body: SavedTransform; torso?: SavedTransform; head?: SavedTransform;
    armL?: SavedTransform; armR?: SavedTransform; legL?: SavedTransform; legR?: SavedTransform;
    forwardAxis: 'x' | 'z'; autoForwardSign: -1 | 1;
    lastTime: number; lastX: number; lastPosition: V3; smoothBank: number; pose: Float64Array;
  };
  const characterRigs = new WeakMap<AGameThree.Object3D, CharacterRig>();
  const resetCharacterAnimation = (root: AGameThree.Object3D): void => {
    const rig = characterRigs.get(root);
    if (!rig) {return;}
    for (const s of [rig.body, rig.torso, rig.head, rig.armL, rig.armR, rig.legL, rig.legR]) {
      if (s) {s.node.position.set(s.x, s.y, s.z); s.node.rotation.set(s.rx, s.ry, s.rz); s.node.scale.set(s.sx, s.sy, s.sz);}
    }
    characterRigs.delete(root);
  };
  const saveTransform = (node: AGameThree.Object3D): SavedTransform => ({
    node, x: node.position.x, y: node.position.y, z: node.position.z,
    rx: node.rotation.x, ry: node.rotation.y, rz: node.rotation.z,
    sx: node.scale.x, sy: node.scale.y, sz: node.scale.z,
  });
  const sidedPart = (name: string, parts: readonly string[], side: 'left' | 'right'): boolean => {
    const tokens = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/);
    const short = side === 'left' ? 'l' : 'r', joined = tokens.join('');
    return (tokens.some(token => parts.includes(token)) && tokens.some(token => token === side || token === short)) ||
      parts.some(part => joined === part + side || joined === part + short || joined === side + part || joined === short + part);
  };
  const localOffsetInTarget = (node: AGameThree.Object3D, target: AGameThree.Object3D): V3 => {
    let x = 0, y = 0, z = 0;
    const posAttr = (node as AGameThree.Mesh).geometry?.attributes?.position;
    if (posAttr && posAttr.array && posAttr.count > 0) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
      const arr = posAttr.array;
      for (let i = 0; i < posAttr.count * 3; i += 3) {
        const vx = arr[i], vy = arr[i + 1], vz = arr[i + 2];
        if (vx < minX) {minX = vx;} if (vx > maxX) {maxX = vx;}
        if (vy < minY) {minY = vy;} if (vy > maxY) {maxY = vy;}
        if (vz < minZ) {minZ = vz;} if (vz > maxZ) {maxZ = vz;}
      }
      if (Number.isFinite(minX)) {
        x = (minX + maxX) * 0.5; y = (minY + maxY) * 0.5; z = (minZ + maxZ) * 0.5;
      }
    }
    let cur: AGameThree.Object3D | null = node;
    while (cur && cur !== target) {
      x = x * cur.scale.x + cur.position.x;
      y = y * cur.scale.y + cur.position.y;
      z = z * cur.scale.z + cur.position.z;
      cur = cur.parent;
    }
    return [x, y, z];
  };
  const buildCharacterRig = (root: AGameThree.Object3D): CharacterRig => {
    let target = root;
    for (const child of root.children) {
      if (child.name.endsWith('_fallback') && child.children.length > 0) {
        target = child.children.length === 1 && !(child.children[0] as AGameThree.Mesh).isMesh ? child.children[0] : child;
        break;
      }
    }
    let torso: SavedTransform | undefined, head: SavedTransform | undefined;
    let armL: SavedTransform | undefined, armR: SavedTransform | undefined, legL: SavedTransform | undefined, legR: SavedTransform | undefined;
    let forwardAxis: 'x' | 'z' | undefined;
    let autoForwardSign: -1 | 1 = -1;
    target.traverse(node => {
      if (node === target || !node.name) {return;}
      const name = node.name;
      if (!forwardAxis && /^(front|face|nose|beak|visor)$/i.test(name)) {
        const [fx, , fz] = localOffsetInTarget(node, target);
        if (Math.abs(fx) > Math.max(0.02, Math.abs(fz) * 1.35)) {
          forwardAxis = 'x'; autoForwardSign = fx >= 0 ? 1 : -1;
        } else if (Math.abs(fz) > Math.max(0.02, Math.abs(fx) * 1.35)) {
          forwardAxis = 'z'; autoForwardSign = fz >= 0 ? 1 : -1;
        }
      }
      if (!armL && sidedPart(name, ['arm', 'hand', 'wing'], 'left')) {armL = saveTransform(node);}
      else if (!armR && sidedPart(name, ['arm', 'hand', 'wing'], 'right')) {armR = saveTransform(node);}
      else if (!legL && sidedPart(name, ['leg', 'foot', 'shoe'], 'left')) {legL = saveTransform(node);}
      else if (!legR && sidedPart(name, ['leg', 'foot', 'shoe'], 'right')) {legR = saveTransform(node);}
      else if (!head && /^(head|neck)$/i.test(name)) {head = saveTransform(node);}
      else if (!torso && /^(torso|body|chest)$/i.test(name)) {torso = saveTransform(node);}
    });
    if (!forwardAxis) {
      const pairL = armL?.node ?? legL?.node, pairR = armR?.node ?? legR?.node;
      if (pairL && pairR) {
        const [lx, , lz] = localOffsetInTarget(pairL, target);
        const [rx, , rz] = localOffsetInTarget(pairR, target);
        if (Math.abs(lz - rz) > Math.max(0.04, Math.abs(lx - rx) * 1.5)) {
          forwardAxis = 'x'; autoForwardSign = 1;
        }
      }
    }
    const pose = new Float64Array(14); pose[5] = 1;
    return {body: saveTransform(target), torso, head, armL, armR, legL, legR,
      forwardAxis: forwardAxis ?? 'z', autoForwardSign, lastTime: -1,
      lastX: root.position.x, lastPosition: [target.position.x, target.position.y, target.position.z], smoothBank: 0, pose};
  };
  const animateCharacter = (root: AGameThree.Object3D, state: CharacterAnimState): void => {
    if (root.children.some(child => child.name.endsWith('_custom') && child.visible)) {return;}
    if ([state.actionProgress, state.lateralVelocity, state.strideFrequency].some(v => v !== undefined && !Number.isFinite(v))) {
      throw new Error('model-runtime: animateCharacter requires finite optional animation parameters.');
    }
    let rig = characterRigs.get(root);
    if (!rig) {rig = buildCharacterRig(root); characterRigs.set(root, rig);}
    const action = state.action ?? 'run', time = Number.isFinite(state.time) ? state.time : 0;
    const dt = rig.lastTime < 0 ? 0.016 : clamp(time - rig.lastTime, 0.001, 0.05), b = rig.body;
    // Preserve game-authored root motion without accumulating animation offsets.
    if (b.node === root) {
      if (root.position.x !== rig.lastPosition[0]) {b.x = root.position.x;}
      if (root.position.y !== rig.lastPosition[1]) {b.y = root.position.y;}
      if (root.position.z !== rig.lastPosition[2]) {b.z = root.position.z;}
    }
    const inputX = b.node === root ? b.x : root.position.x, dx = rig.lastTime < 0 ? 0 : inputX - rig.lastX;
    rig.lastTime = time; rig.lastX = inputX;
    const rawBank = state.lateralVelocity !== undefined ? clamp(state.lateralVelocity, -1, 1) : clamp((dx / Math.max(0.008, dt)) / 5, -1, 1);
    rig.smoothBank += (rawBank - rig.smoothBank) * (1 - Math.pow(2, -dt / 0.05));
    const bank = rig.smoothBank;
    const f: -1 | 1 = state.forwardZ ?? (rig.forwardAxis === 'x' ? 1 : rig.autoForwardSign);
    const phi = time * (state.strideFrequency ?? 2.6) * TAU, s = Math.sin(phi), c = Math.cos(phi), p = clamp(state.actionProgress ?? 0.5, 0, 1);
    // offsetX/Y, pitch/yaw/roll, scaleY, headPitch/Yaw, armLPitch/Roll, armRPitch/Roll, legLPitch, legRPitch
    const target = [0, 0, 0, 0, -bank * 0.16, 1, 0, -bank * 0.08, 0, 0, 0, 0, 0, 0];
    if (action === 'idle') {
      const breath = Math.sin(time * 2.8), armSwing = Math.sin(time * 2.1) * 0.08;
      target[1] = breath * 0.02; target[2] = f * 0.02 * breath; target[4] = Math.sin(time * 1.5) * 0.02;
      target[8] = armSwing; target[10] = -armSwing;
    } else if (action === 'run') {
      const bounce = -Math.cos(phi * 2);
      target[0] = s * 0.025; target[1] = bounce * 0.048 + 0.03; target[2] = f * (0.14 + 0.03 * bounce);
      target[3] = s * 0.10; target[4] = c * 0.04 - bank * 0.18; target[6] = -f * 0.06; target[7] = -s * 0.08 - bank * 0.08;
      target[8] = f * s * 0.65; target[9] = -Math.max(0, s) * 0.08; target[10] = -f * s * 0.65; target[11] = Math.max(0, -s) * 0.08;
      target[12] = -f * s * 0.68; target[13] = f * s * 0.68;
    } else if (action === 'jump') {
      const arc = Math.sin(p * Math.PI);
      target[5] = 1 + (p < 0.18 ? (1 - p / 0.18) * 0.10 : p > 0.82 ? -((p - 0.82) / 0.18) * 0.09 : 0);
      target[2] = f * lerp(0.16, -0.08, p);
      target[8] = -f * 0.65 * arc; target[9] = -0.22 * arc; target[10] = -f * 0.65 * arc; target[11] = 0.22 * arc;
      target[12] = f * 0.48 * arc; target[13] = -f * 0.42 * arc;
    } else if (action === 'slide') {
      const w = p < 0.15 ? smoothstep(0, 0.15, p) : p > 0.82 ? smoothstep(1, 0.82, p) : 1;
      target[1] = -0.24 * w; target[2] = -f * 0.58 * w; target[3] = 0.16 * w; target[4] = -0.10 * w - bank * 0.12;
      target[6] = f * 0.32 * w; target[8] = f * 0.42 * w; target[10] = f * 0.30 * w; target[12] = -f * 0.28 * w; target[13] = f * 0.22 * w;
    } else if (action === 'dive') {
      const w = p < 0.15 ? smoothstep(0, 0.15, p) : p > 0.84 ? smoothstep(1, 0.84, p) : 1, kick = Math.sin(time * 22) * 0.14 * w;
      target[1] = Math.sin(p * Math.PI) * 0.08; target[2] = f * 0.68 * w; target[6] = -f * 0.28 * w;
      target[8] = -f * 0.75 * w; target[10] = -f * 0.75 * w; target[12] = f * (0.25 * w + kick); target[13] = f * (0.25 * w - kick);
    } else if (action === 'hit') {
      target[2] = -f * 0.22 * (1 - p); target[4] = Math.sin(time * 32) * (1 - p) * 0.16;
    }
    const blend = 1 - Math.pow(2, -dt / 0.028), q = rig.pose;
    for (let i = 0; i < 14; i += 1) {q[i] += (target[i] - q[i]) * blend;}
    const scaleXZ = 1 / Math.sqrt(Math.max(0.5, q[5]));
    b.node.scale.set(b.sx * scaleXZ, b.sy * q[5], b.sz * scaleXZ);
    if (rig.forwardAxis === 'x') {
      const s = rig.autoForwardSign;
      b.node.position.set(b.x, b.y + q[1], b.z + s * q[0]);
      rig.lastPosition[0] = b.node.position.x; rig.lastPosition[1] = b.node.position.y; rig.lastPosition[2] = b.node.position.z;
      b.node.rotation.set(b.rx - s * q[4], b.ry + q[3], b.rz - s * q[2]);
      if (rig.torso) {rig.torso.node.rotation.set(rig.torso.rx, rig.torso.ry + q[3] * 0.4, rig.torso.rz);}
      if (rig.head) {rig.head.node.rotation.set(rig.head.rx, rig.head.ry + q[7], rig.head.rz - s * q[6]);}
      if (rig.armL) {rig.armL.node.rotation.set(rig.armL.rx - s * q[9], rig.armL.ry, rig.armL.rz - s * q[8]);}
      if (rig.armR) {rig.armR.node.rotation.set(rig.armR.rx - s * q[11], rig.armR.ry, rig.armR.rz - s * q[10]);}
      if (rig.legL) {rig.legL.node.rotation.set(rig.legL.rx, rig.legL.ry, rig.legL.rz - s * q[12]);}
      if (rig.legR) {rig.legR.node.rotation.set(rig.legR.rx, rig.legR.ry, rig.legR.rz - s * q[13]);}
    } else {
      b.node.position.set(b.x + q[0], b.y + q[1], b.z);
      rig.lastPosition[0] = b.node.position.x; rig.lastPosition[1] = b.node.position.y; rig.lastPosition[2] = b.node.position.z;
      b.node.rotation.set(b.rx + q[2], b.ry + q[3], b.rz + q[4]);
      if (rig.torso) {rig.torso.node.rotation.set(rig.torso.rx, rig.torso.ry + q[3] * 0.4, rig.torso.rz);}
      if (rig.head) {rig.head.node.rotation.set(rig.head.rx + q[6], rig.head.ry + q[7], rig.head.rz);}
      if (rig.armL) {rig.armL.node.rotation.set(rig.armL.rx + q[8], rig.armL.ry, rig.armL.rz + q[9]);}
      if (rig.armR) {rig.armR.node.rotation.set(rig.armR.rx + q[10], rig.armR.ry, rig.armR.rz + q[11]);}
      if (rig.legL) {rig.legL.node.rotation.set(rig.legL.rx + q[12], rig.legL.ry, rig.legL.rz);}
      if (rig.legR) {rig.legR.node.rotation.set(rig.legR.rx + q[13], rig.legR.ry, rig.legR.rz);}
    }
  };
  return {alignBetween, animateCharacter, resetCharacterAnimation, contactShadow, stats, disposeTree, attachBakedLight};
};
export type ModelRuntime = ReturnType<typeof createModelRuntime>;
