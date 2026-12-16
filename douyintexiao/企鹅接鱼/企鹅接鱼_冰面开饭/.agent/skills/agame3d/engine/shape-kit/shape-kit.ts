// Editor-only authoritative modeller. setupAGame builds src/editor/model-build.ts before packaging.
// Keep game-specific geometry in model-build.ts; games consume only exported GLB assets.
import {createBakedLightRestorer} from '../shared/baked-light';

export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];
/** 0xRRGGBB, '#rrggbb' / '#rgb', or sRGB channels in [0, 1]. */
export type ColorInput = number | string | Readonly<{r: number; g: number; b: number}>;
export type Rgb = {r: number; g: number; b: number};

type V3 = [number, number, number];
type RawAttribute = {array: Float32Array | Uint16Array | Uint32Array; itemSize: number; count: number; needsUpdate: boolean};
type RawGeometry = AGameThree.BufferGeometry & {attributes: Record<string, RawAttribute | undefined>; index: RawAttribute | null};
type KitThree = typeof AGameThree & {
  MeshToonMaterial: new (parameters?: Record<string, unknown>) => AGameThree.MeshStandardMaterial;
  RepeatWrapping: number;
  DoubleSide: number;
};
type Orientable = AGameThree.Object3D & {quaternion: {setFromUnitVectors(from: AGameThree.Vector3, to: AGameThree.Vector3): unknown}};
type Repeatable = AGameThree.Texture & {wrapS: number; wrapT: number; repeat: {set(x: number, y: number): void}};
type Disposable = {dispose(): void};
type BakeShader = {vertexShader: string; fragmentShader: string};
type InternalPbrMaterial = AGameThree.MeshStandardMaterial & {
  isMeshStandardMaterial?: boolean;
  onBeforeCompile?: (shader: BakeShader, renderer: unknown) => void;
  customProgramCacheKey?: () => string;
  userData?: Record<string, unknown>;
  needsUpdate?: boolean;
  color?: {r: number; g: number; b: number; setHex?: (hex: number) => void};
  vertexColors?: boolean;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenRoughness?: number;
  transparent?: boolean;
  opacity?: number;
  transmission?: number;
  map?: AGameThree.Texture | null;
  bumpMap?: AGameThree.Texture | null;
  bumpScale?: number;
  emissive?: {r: number; g: number; b: number};
  emissiveIntensity?: number;
  side?: number;
  clone?: () => AGameThree.MeshCompatibleMaterial;
};

const TAU = Math.PI * 2;
const WHITE = 0xffffff;

// Shared across kits so a shared source Color is wrapped once and restored
// only after the last mesh using it has been released.
const mutableColors = new WeakMap<object, {notify: Set<() => void>; restore: () => void}>();
const watchColor = (color: object, notify: () => void): (() => void) => {
  let state = mutableColors.get(color);
  if (!state) {
    const target = color as Record<string, unknown>, callbacks = new Set<() => void>();
    const restore: (() => void)[] = [];
    let depth = 0;
    for (const key of ['set', 'setHex', 'setRGB', 'setStyle', 'setHSL', 'setScalar', 'setColorName', 'copy', 'lerp', 'lerpColors']) {
      const original = target[key], descriptor = Object.getOwnPropertyDescriptor(target, key);
      if (typeof original !== 'function') {continue;}
      const wrapped = function(this: unknown, ...args: unknown[]): unknown {
        depth += 1;
        try {return original.apply(this, args);}
        finally {
          depth -= 1;
          if (depth === 0 && this === color) {for (const callback of callbacks) {callback();}}
        }
      };
      Object.defineProperty(target, key, {value: wrapped, configurable: true, writable: true});
      restore.push(() => {
        if (target[key] !== wrapped) {return;}
        if (descriptor) {Object.defineProperty(target, key, descriptor);} else {delete target[key];}
      });
    }
    state = {notify: callbacks, restore: () => {for (const reset of restore) {reset();}}};
    mutableColors.set(color, state);
  }
  state.notify.add(notify);
  return () => {
    state!.notify.delete(notify);
    if (!state!.notify.size) {state!.restore(); mutableColors.delete(color);}
  };
};

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Smooth 0 → 1 ramp between two edges. Edges may be given in either order. */
export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const span = edge1 - edge0;
  const t = clamp((x - edge0) / (Math.abs(span) < 1e-9 ? 1e-9 : span), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Deterministic [0, 1) generator. Use it for scattered detail so every run builds the same model. */
export const seeded = (seed: number): (() => number) => {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const readRgb = (input: ColorInput): Rgb => {
  if (typeof input === 'number') {
    return {r: ((input >> 16) & 255) / 255, g: ((input >> 8) & 255) / 255, b: (input & 255) / 255};
  }
  if (typeof input === 'string') {
    const hex = input.trim().replace(/^#/, '');
    const full = hex.length === 3 ? hex.split('').map(char => char + char).join('') : hex;
    const value = Number.parseInt(full, 16);
    return readRgb(Number.isFinite(value) ? value : 0);
  }
  return {r: input.r, g: input.g, b: input.b};
};

export const mixColor = (from: ColorInput, to: ColorInput, t: number): Rgb => {
  const a = readRgb(from);
  const b = readRgb(to);
  const k = clamp(t, 0, 1);
  return {r: lerp(a.r, b.r, k), g: lerp(a.g, b.g, k), b: lerp(a.b, b.b, k)};
};

export const shadeColor = (color: ColorInput, amount: number): Rgb =>
  mixColor(color, amount < 0 ? 0x000000 : 0xffffff, Math.abs(amount));

const toHex = (input: ColorInput): number => {
  const {r, g, b} = readRgb(input);
  const ch = (v: number): number => Math.round(clamp(v, 0, 1) * 255);
  return (ch(r) << 16) | (ch(g) << 8) | ch(b);
};

const toCss = (input: ColorInput, alpha = 1): string => {
  const {r, g, b} = readRgb(input);
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${alpha})`;
};

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const sub = (a: P3, b: P3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const addScaled = (a: P3, b: P3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: P3): number => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: P3, fallback: P3 = [0, 1, 0]): V3 => {
  const size = length(a);
  return size < 1e-9 ? [fallback[0], fallback[1], fallback[2]] : [a[0] / size, a[1] / size, a[2] / size];
};

export const oval = (a: number, radiusSide: number, radiusUp = radiusSide): P2 => [
  Math.cos(a * TAU) * radiusSide,
  Math.sin(a * TAU) * radiusUp,
];

/** Smooth curve through control points (Fritsch-Carlson monotone cubic Hermite), t ∈ [0, 1]. */
export const curve = <T extends readonly number[]>(points: readonly T[]) => (t: number): number[] => {
  const n = points.length;
  if (n === 0) {return [];}
  if (n === 1) {return [...points[0]];}
  const scaled = clamp(t, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const u = scaled - i, u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const p1 = points[i], p2 = points[i + 1];
  return p1.map((_, k) => {
    const d1 = p2[k] - p1[k];
    if (Math.abs(d1) < 1e-9) {return h00 * p1[k] + h01 * p2[k];}
    const d0 = i > 0 ? p1[k] - points[i - 1][k] : d1;
    const d2 = i + 2 < n ? points[i + 2][k] - p2[k] : d1;
    const maxSlope = 3 * Math.abs(d1);
    const m1 = clamp(i > 0 ? (d0 * d1 <= 0 ? 0 : 0.5 * (d0 + d1)) : d1, -maxSlope, maxSlope);
    const m2 = clamp(i + 2 < n ? (d1 * d2 <= 0 ? 0 : 0.5 * (d1 + d2)) : d1, -maxSlope, maxSlope);
    return h00 * p1[k] + h10 * m1 + h01 * p2[k] + h11 * m2;
  });
};

/** Analytic two-bone IK solver placing the middle joint toward `bendToward`. */
export const solveTwoBone = (
  root: P3,
  target: P3,
  upperLength: number,
  lowerLength: number,
  bendToward: P3,
): {joint: V3; end: V3} => {
  if (![upperLength, lowerLength].every(v => Number.isFinite(v) && v > 0) ||
    ![root, target, bendToward].every(p => p.every(Number.isFinite))) {
    throw new Error('shape-kit: solveTwoBone requires finite points and finite positive bone lengths.');
  }
  const toTarget = sub(target, root);
  const distance = length(toTarget);
  if (!Number.isFinite(distance)) {throw new Error('shape-kit: solveTwoBone requires a finite target distance.');}
  const direction: V3 = distance > 0 ? [toTarget[0] / distance, toTarget[1] / distance, toTarget[2] / distance] : [0, -1, 0];
  const reach = clamp(distance, Math.abs(upperLength - lowerLength), upperLength + lowerLength);
  // Normalize lengths before squaring; handle the fully folded equal-length
  // case without a fixed epsilon that exceeds small models' entire reach.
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

export type LoftOptions = {
  spine: (t: number) => P3;
  section: (t: number, a: number) => P2;
  segments?: number;
  sides?: number;
  caps?: boolean;
  /** Share side normals with caps for the legacy rounded rim. Defaults to false. */
  smoothCaps?: boolean;
  up?: P3;
  color?: ColorInput | ((t: number, a: number) => ColorInput);
};

export type BlobOptions = {
  /** Full extents [width, height, depth] along x, y and z (surface at ±w/2, ±h/2, ±d/2). */
  size: P3;
  axis?: 'x' | 'y' | 'z';
  /** Explicit subdivisions take priority over the color-dependent defaults. */
  segments?: number;
  sides?: number;
  /** Superellipsoid exponents per world axis; 1 keeps the ellipsoid, values below 1 fill out cheeks and ends. */
  roundness?: number | P3;
  shape?: (p: P3) => P3;
  color?: ColorInput | ((p: P3) => ColorInput);
};

export type TubeOptions = {
  segments?: number;
  sides?: number;
  caps?: boolean;
  smoothCaps?: boolean;
  up?: P3;
  color?: ColorInput | ((t: number, a: number) => ColorInput);
};

export type RevolveOptions = {
  sides?: number;
  segments?: number;
  smooth?: boolean;
  caps?: boolean;
  smoothCaps?: boolean;
  color?: ColorInput | ((t: number, a: number) => ColorInput);
};

export type OutlineOptions = {smooth?: boolean; curveSegments?: number};
export type ExtrudeOptions = OutlineOptions & {
  depth: number;
  /** Closed contours inside the outline, in the same XY coordinates; leave room for the bevel. */
  holes?: readonly (readonly P2[])[];
  bevel?: number;
  bevelSegments?: number;
  /** Connect bevel normals to the planar caps and nearby smooth walls. Opt-in. */
  smoothBevel?: boolean;
  /** Separate face/side projections by default; 'planar' keeps the legacy XY projection. */
  uvMode?: 'surface' | 'planar';
  color?: ColorInput | ((position: P3, normal: P3) => ColorInput);
};

export type RoundedBoxOptions = {
  /** Radius on each axis, clamped to half the dimension. All positive, or all zero for a sharp box. */
  radius?: number | P3;
  /** Subdivisions per half edge arc, 1..24 (default 5). */
  segments?: number;
  color?: ColorInput;
};

export type TransformOptions = {at?: P3; rotate?: P3; scale?: number | P3};
export type MeshOptions = TransformOptions & {
  name?: string;
  color?: ColorInput | ((position: P3, normal: P3) => ColorInput);
  /** Keep colour edits live; only vertex-painted parts need their own geometry. */
  mutableColor?: boolean;
};
export type StaticOptions = {
  /** Freeze different tints with exactly equal untextured PBR finishes into one material. */
  byFinish?: boolean;
};

export type SurfaceOptions = {
  /** Rectangular parameter domain [0,1]²; use tapered width for leaves or sails. */
  point: (u: number, v: number) => P3;
  uSegments?: number;
  vSegments?: number;
  color?: ColorInput | ((u: number, v: number) => ColorInput);
  doubleSided?: boolean;
};

export type InstancePlacement = TransformOptions & {color?: ColorInput};

export type VertexLightOptions = {
  /** Longest surface-grid dimension, clamped to 12..64. Default 24. */
  resolution?: number;
  /** Legacy ray controls, accepted for compatibility; the surface solver does not use rays. */
  samples?: number;
  steps?: number;
  radius?: number;
  /** Ambient occlusion strength, 0..2. Default 1. */
  ao?: number;
  /** Diffuse colour bounce strength, 0..1. Default 0.5. */
  bounce?: number;
  /** Sky fill strength, 0..0.5. Default 0.1. */
  sky?: number;
  skyColor?: ColorInput;
  groundColor?: ColorInput;
  groundY?: number;
  /** Split long receiver edges once, preserving the surface. Default: 2.5 grid cells; false disables. */
  maxEdge?: number | false;
  /** Total new receiver vertices allowed in one bake. Default 1200, maximum 24000. */
  maxExtraVertices?: number;
};
export type VertexLightResult = {
  milliseconds: number;
  receiverVertices: number;
  shadedSamples: number;
  cacheHits: number;
  occupiedCells: number;
  gridCells: number;
  voxelSamples: number;
  instanceReceiversSkipped: number;
  addedVertices: number;
  refinementMilliseconds: number;
  surfacePatches: number;
};

export type OfflineLightOptions = {
  /** Cosine hemisphere paths per distinct vertex. Offline only, default 128. */
  samples?: number;
  /** Diffuse surface bounces, 0..3, default 2. */
  bounces?: number;
  /** Surface refinement is bounded independently from path count. */
  maxEdge?: number | false;
  maxExtraVertices?: number;
  skyColor?: ColorInput;
  groundColor?: ColorInput;
  skyIntensity?: number;
  /** Added isotropic irradiance; default 0.18. */
  ambient?: number;
  lights?: readonly {direction: P3; color?: ColorInput; intensity: number; angularRadius?: number}[];
  lightSamples?: number;
  /** No implicit floor by default. An optional infinite matte ground also reflects light. */
  groundY?: number;
  groundAlbedo?: ColorInput;
  seed?: number;
};
export type OfflineLightResult = {
  milliseconds: number; rays: number; triangles: number; bvhNodes: number;
  receiverVertices: number; uniqueVertices: number; cacheHits: number; addedVertices: number;
  skippedMeshes: number; instanceReceiversSkipped: number; samples: number; bounces: number;
};

export type LookOptions = {
  map?: AGameThree.Texture;
  normalMap?: AGameThree.Texture;
  roughnessMap?: AGameThree.Texture;
  metalnessMap?: AGameThree.Texture;
  bump?: AGameThree.Texture;
  bumpScale?: number;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: ColorInput;
  transparent?: boolean;
  opacity?: number;
  emissive?: ColorInput;
  emissiveIntensity?: number;
  doubleSided?: boolean;
  /** Physical material options; ignored by the toon preset. */
  transmission?: number;
  ior?: number;
  thickness?: number;
  attenuationDistance?: number;
  attenuationColor?: ColorInput;
  specularIntensity?: number;
  specularColor?: ColorInput;
  envMapIntensity?: number;
};

export type NoiseTextureOptions = {
  size?: number;
  cells?: number;
  seed?: number;
  low?: number;
  high?: number;
  repeat?: number | P2;
};

export type StripeTextureOptions = {
  colors: readonly ColorInput[];
  count?: number;
  vertical?: boolean;
  angle?: number;
  size?: number;
  repeat?: number | P2;
};

export const createShapeKit = (three: typeof AGameThree) => {
  const THREE = three as KitThree;
  const raw = (geometry: AGameThree.BufferGeometry): RawGeometry => geometry as RawGeometry;
  const colorData = (geometry: AGameThree.BufferGeometry): Record<string, unknown> => {
    const target = geometry as AGameThree.BufferGeometry & {userData: Record<string, unknown>};
    return target.userData ?? (target.userData = {});
  };
  const linearRgb = (color: ColorInput): V3 => {
    const rgb = readRgb(color);
    return [toLinear(rgb.r), toLinear(rgb.g), toLinear(rgb.b)];
  };
  const materialBase = (geometry: AGameThree.BufferGeometry): V3 | undefined => {
    const value = colorData(geometry).kitBaseColor;
    return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite) ? value as V3 : undefined;
  };
  const markColorSource = <G extends AGameThree.BufferGeometry>(geometry: G, base?: ColorInput, vertex = false): G => {
    const data = {...colorData(geometry)};
    (geometry as G & {userData: Record<string, unknown>}).userData = data;
    data.kitColorMode = vertex ? 'vertex' : 'material';
    delete data.kitBaseColor;
    delete data.aoOnly;
    if (!vertex && base !== undefined) {data.kitBaseColor = linearRgb(base);}
    else if (!vertex) {data.aoOnly = true;}
    return geometry;
  };
  const ensureColor = <G extends AGameThree.BufferGeometry>(geometry: G): G => {
    const target = raw(geometry);
    const position = target.attributes.position;
    if (position && !target.attributes.color) {
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
    }
    return geometry;
  };
  const scratchFrom = new THREE.Vector3(0, 1, 0);
  const scratchTo = new THREE.Vector3();
  const validateGrid = (u: number, v: number): void => {
    if (!Number.isFinite(u) || !Number.isFinite(v) || u < 1 || v < 1 ||
      (Math.round(u) + 1) * (Math.round(v) + 1) > 1000000) {
      throw new Error('shape-kit: subdivisions must be finite positive counts within the 1000000 vertex grid budget.');
    }
  };
  const validatePoint = (p: P3): void => {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2]) ||
      Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) > 3.4028234663852886e38) {
      throw new Error('shape-kit: surface points must be finite and representable in Float32.');
    }
  };
  const drawInterval = (geometry: AGameThree.BufferGeometry): {start: number; end: number} => {
    const g = raw(geometry) as RawGeometry & {drawRange?: {start: number; count: number}};
    const count = g.index?.count ?? g.attributes.position?.count ?? 0;
    const start = Math.max(0, Math.min(count, g.drawRange?.start ?? 0));
    return {start, end: Math.min(count, start + (g.drawRange?.count ?? Infinity))};
  };
  const dynamicBoundary = (object: AGameThree.Object3D): boolean => {
    let node: AGameThree.Object3D | null = object;
    while (node) {
      const data = (node as AGameThree.Object3D & {userData?: Record<string, unknown>}).userData;
      if (data?.dynamic === true || data?.shapeKitDynamic === true) {return true;}
      node = node.parent;
    }
    return false;
  };

  const createCanvas = (size: number): HTMLCanvasElement => {
    const canvas = tt.createCanvas();
    canvas.width = size;
    canvas.height = size;
    return canvas;
  };

  const setRepeat = (texture: AGameThree.Texture, repeat: number | P2 = 1): void => {
    const repeatable = texture as Repeatable;
    repeatable.wrapS = THREE.RepeatWrapping;
    repeatable.wrapT = THREE.RepeatWrapping;
    const [x, y] = typeof repeat === 'number' ? [repeat, repeat] : repeat;
    repeatable.repeat.set(x, y);
  };

  /** Closed grid (`rows + 1` rings of `sides + 1` vertices) with welded seam/pole normals. */
  const buildSurface = (options: {
    rows: number;
    sides: number;
    point: (t: number, a: number) => P3;
    color?: ColorInput | ((t: number, a: number) => ColorInput);
    capStart?: P3;
    capEnd?: P3;
    smoothCaps?: boolean;
  }): AGameThree.BufferGeometry => {
    validateGrid(options.rows, options.sides);
    const rows = Math.max(1, Math.round(options.rows));
    const sides = Math.max(3, Math.round(options.sides));
    const ringSize = sides + 1;
    const positions: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [];
    const resolveColor = (t: number, a: number): ColorInput =>
      typeof options.color === 'function' ? options.color(t, a) : WHITE;
    const pushColor = (color: ColorInput): void => {
      const {r, g, b} = readRgb(color);
      colors.push(toLinear(r), toLinear(g), toLinear(b));
    };
    for (let i = 0; i <= rows; i += 1) {
      const t = i / rows;
      for (let j = 0; j <= sides; j += 1) {
        const a = j === sides ? 0 : j / sides;
        const point = options.point(t, a); validatePoint(point);
        positions.push(...point);
        uvs.push(j / sides, t);
        pushColor(resolveColor(t, a));
      }
    }
    for (let i = 0; i < rows; i += 1) {
      for (let j = 0; j < sides; j += 1) {
        const a = i * ringSize + j, b = a + 1, c = a + ringSize, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const vertexAt = (idx: number): V3 => [positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2]];
    const ringCenter = (ring: number): V3 => {
      let sx = 0, sy = 0, sz = 0;
      for (let j = 0; j < sides; j += 1) {
        const v = vertexAt(ring * ringSize + j);
        sx += v[0]; sy += v[1]; sz += v[2];
      }
      return [sx / sides, sy / sides, sz / sides];
    };
    const addCap = (center: P3, ring: number, neighbourRing: number): void => {
      const centerIndex = positions.length / 3;
      positions.push(...center);
      uvs.push(0.5, options.smoothCaps ? (ring === 0 ? 0 : 1) : 0.5);
      pushColor(resolveColor(ring === 0 ? 0 : 1, 0));
      const oppositeRing = ring === 0 ? rows : 0;
      let outward = sub(center, ringCenter(neighbourRing));
      if (length(outward) < 1e-6) {outward = sub(center, ringCenter(oppositeRing));}
      let facing = 0;
      for (let j = 0; j < sides; j += 1) {
        facing += dot(cross(sub(vertexAt(ring * ringSize + j), center), sub(vertexAt(ring * ringSize + j + 1), center)), outward);
      }
      let capRing = ring * ringSize;
      if (!options.smoothCaps) {
        // A cap is a separate surface: sharing its rim with the wall rounds the
        // lighting of a flat end and collapses its UVs to the edge of the map.
        capRing = positions.length / 3;
        const area: V3 = [0, 0, 0];
        let radius = 0, radial: V3 = [1, 0, 0];
        for (let j = 0; j < sides; j += 1) {
          const p = sub(vertexAt(ring * ringSize + j), center);
          const q = sub(vertexAt(ring * ringSize + j + 1), center);
          const face = cross(p, q);
          area[0] += face[0]; area[1] += face[1]; area[2] += face[2];
          if (length(p) > radius) {radius = length(p); radial = p;}
        }
        const u = normalize(radial, [1, 0, 0]);
        const v = normalize(cross(normalize(area, normalize(outward)), u), [0, 0, 1]);
        const diameter = radius > 0 ? radius * 2 : 1;
        for (let j = 0; j <= sides; j += 1) {
          const source = ring * ringSize + j;
          const point = vertexAt(source), offset = sub(point, center);
          positions.push(...point);
          uvs.push(0.5 + dot(offset, u) / diameter, 0.5 + dot(offset, v) / diameter);
          colors.push(colors[source * 3], colors[source * 3 + 1], colors[source * 3 + 2]);
        }
      }
      for (let j = 0; j < sides; j += 1) {
        const p = capRing + j, q = p + 1;
        indices.push(...(facing >= 0 ? [centerIndex, p, q] : [centerIndex, q, p]));
      }
    };
    if (options.capStart) {addCap(options.capStart, 0, Math.min(1, rows));}
    if (options.capEnd) {addCap(options.capEnd, rows, Math.max(0, rows - 1));}

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const normal = raw(geometry).attributes.normal;
    if (normal) {
      const n = normal.array;
      const average = (members: number[]): void => {
        const sum: V3 = [0, 0, 0];
        for (const idx of members) {
          sum[0] += n[idx * 3]; sum[1] += n[idx * 3 + 1]; sum[2] += n[idx * 3 + 2];
        }
        const unit = normalize(sum);
        for (const idx of members) {
          n[idx * 3] = unit[0]; n[idx * 3 + 1] = unit[1]; n[idx * 3 + 2] = unit[2];
        }
      };
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) for (let j = 0; j < 3; j += 1) {
        low[j] = Math.min(low[j], positions[i + j]); high[j] = Math.max(high[j], positions[i + j]);
      }
      const poleTolerance = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) * 1e-10;
      for (let i = 0; i <= rows; i += 1) {
        const first = i * ringSize, origin = vertexAt(first);
        let collapsed = true;
        for (let j = 1; j < sides && collapsed; j += 1) {
          collapsed = length(sub(vertexAt(first + j), origin)) <= poleTolerance;
        }
        average(collapsed ? Array.from({length: ringSize}, (_, j) => first + j) : [first, first + sides]);
      }
      normal.needsUpdate = true;
    }
    // Remove collapsed-pole faces after normals are computed, preserving the
    // lighting of every surviving face. Relative threshold only removes faces
    // far below float32's usable aspect ratio, not a world-unit area cutoff.
    const p = raw(geometry).attributes.position!.array;
    const valid: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
      const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
      const cx = y * w - z * v, cy = z * u - x * w, cz = x * v - y * u;
      const edge2 = Math.max(x * x + y * y + z * z, u * u + v * v + w * w,
        (u - x) ** 2 + (v - y) ** 2 + (w - z) ** 2);
      if (cx * cx + cy * cy + cz * cz > edge2 * edge2 * 1e-20) {valid.push(indices[i], indices[i + 1], indices[i + 2]);}
    }
    geometry.setIndex(valid);
    geometry.computeBoundingSphere();
    return markColorSource(geometry, typeof options.color === 'function' ? undefined : options.color, typeof options.color === 'function');
  };

  const toShape = (outline: readonly P2[], smooth: boolean): AGameThree.Shape => {
    const shape = new THREE.Shape();
    const count = outline.length;
    if (count < 3) {throw new Error('shape-kit: an outline needs at least 3 points.');}
    if (!smooth) {
      shape.moveTo(outline[0][0], outline[0][1]);
      for (let i = 1; i < count; i += 1) {shape.lineTo(outline[i][0], outline[i][1]);}
      return shape.closePath();
    }
    const cornerFraction = count <= 8 ? 0.16 : 0.32;
    const cornerPoints = outline.map((curr, i) => {
      const prev = outline[(i - 1 + count) % count], next = outline[(i + 1) % count];
      const inDx = prev[0] - curr[0], inDy = prev[1] - curr[1];
      const outDx = next[0] - curr[0], outDy = next[1] - curr[1];
      const inLen = Math.hypot(inDx, inDy), outLen = Math.hypot(outDx, outDy);
      if (inLen < 1e-6 || outLen < 1e-6) {return {entry: curr, corner: curr, exit: curr};}
      const r = Math.min(inLen, outLen) * cornerFraction;
      return {
        entry: [curr[0] + (inDx / inLen) * r, curr[1] + (inDy / inLen) * r] as P2,
        corner: curr,
        exit: [curr[0] + (outDx / outLen) * r, curr[1] + (outDy / outLen) * r] as P2,
      };
    });
    shape.moveTo(cornerPoints[0].entry[0], cornerPoints[0].entry[1]);
    for (let i = 0; i < count; i += 1) {
      const {entry, corner, exit} = cornerPoints[i];
      if (i > 0) {shape.lineTo(entry[0], entry[1]);}
      shape.quadraticCurveTo(corner[0], corner[1], exit[0], exit[1]);
    }
    shape.lineTo(cornerPoints[0].entry[0], cornerPoints[0].entry[1]);
    return shape.closePath();
  };

  /** Bakes a transform into the vertices, so parts can be merged into one mesh. */
  const transform = <G extends AGameThree.BufferGeometry>(geometry: G, options: TransformOptions): G => {
    const [sx, sy, sz] = typeof options.scale === 'number' ? [options.scale, options.scale, options.scale] : options.scale ?? [1, 1, 1];
    const [rx, ry, rz] = options.rotate ?? [0, 0, 0];
    const [tx, ty, tz] = options.at ?? [0, 0, 0];
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    const m = [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c];
    const rot = (x: number, y: number, z: number): V3 => [
      m[0] * x + m[1] * y + m[2] * z,
      m[3] * x + m[4] * y + m[5] * z,
      m[6] * x + m[7] * y + m[8] * z,
    ];
    const target = raw(geometry);
    const position = target.attributes.position;
    if (position) {
      const p = position.array;
      for (let i = 0; i < position.count; i += 1) {
        const moved = rot(p[i * 3] * sx, p[i * 3 + 1] * sy, p[i * 3 + 2] * sz);
        p[i * 3] = moved[0] + tx; p[i * 3 + 1] = moved[1] + ty; p[i * 3 + 2] = moved[2] + tz;
      }
      position.needsUpdate = true;
    }
    const normal = target.attributes.normal;
    if (normal) {
      const n = normal.array;
      for (let i = 0; i < normal.count; i += 1) {
        const turned = normalize(rot(n[i * 3] / sx, n[i * 3 + 1] / sy, n[i * 3 + 2] / sz));
        n[i * 3] = turned[0]; n[i * 3 + 1] = turned[1]; n[i * 3 + 2] = turned[2];
      }
      normal.needsUpdate = true;
    }
    geometry.computeBoundingSphere();
    return geometry;
  };

  const loft = (options: LoftOptions): AGameThree.BufferGeometry => {
    validateGrid(options.segments ?? 24, options.sides ?? 16);
    const rows = Math.max(2, Math.round(options.segments ?? 24));
    const centers: V3[] = [];
    for (let i = 0; i <= rows; i += 1) {
      const p = options.spine(i / rows);
      centers.push([p[0], p[1], p[2]]);
    }
    const tangents: V3[] = centers.map((_, i) => {
      const ahead = centers[Math.min(rows, i + 1)];
      const behind = centers[Math.max(0, i - 1)];
      return normalize(sub(ahead, behind), [1, 0, 0]);
    });
    // Parallel transport: each frame is the previous one turned just enough to stay square to
    // the spine, so sections do not twist around a curving centre line.
    const hint = options.up ?? [0, 1, 0];
    const firstUp = addScaled(hint, tangents[0], -dot(hint, tangents[0]));
    const alternative = Math.abs(tangents[0][0]) < 0.9 ? [1, 0, 0] as V3 : [0, 0, 1] as V3;
    const ups: V3[] = [
      normalize(firstUp, normalize(addScaled(alternative, tangents[0], -dot(alternative, tangents[0])))),
    ];
    for (let i = 1; i <= rows; i += 1) {
      const previous = ups[i - 1];
      ups.push(normalize(addScaled(previous, tangents[i], -dot(previous, tangents[i])), previous));
    }
    const sidesAxis = tangents.map((tangent, i) => normalize(cross(tangent, ups[i])));
    const caps = options.caps ?? true;
    return buildSurface({
      rows,
      sides: options.sides ?? 16,
      point: (t, a) => {
        const i = Math.round(t * rows);
        const [side, up] = options.section(t, a);
        return addScaled(addScaled(centers[i], sidesAxis[i], side), ups[i], up);
      },
      color: options.color,
      capStart: caps ? centers[0] : undefined,
      capEnd: caps ? centers[rows] : undefined,
      smoothCaps: options.smoothCaps,
    });
  };

  const blob = (options: BlobOptions): AGameThree.BufferGeometry => {
    const [sx, sy, sz] = options.size;
    if (![sx, sy, sz].every(v => Number.isFinite(v) && v > 0)) {
      throw new Error('shape-kit: blob requires finite positive dimensions.');
    }
    const roundness = options.roundness ?? 1;
    const powers: P3 = typeof roundness === 'number' ? [roundness, roundness, roundness] : roundness;
    if (powers.length !== 3 || !powers.every(v => Number.isFinite(v) && v > 0)) {
      throw new Error('shape-kit: blob roundness requires three finite positive exponents.');
    }
    const axis = options.axis ?? (sx >= sy && sx >= sz ? 'x' : sy >= sz ? 'y' : 'z');
    const unitPoint = (t: number, a: number): V3 => {
      const along = -Math.cos(Math.PI * t), radius = Math.sin(Math.PI * t);
      const cosine = Math.cos(a * TAU) * radius, sine = Math.sin(a * TAU) * radius;
      const unit: V3 = axis === 'x' ? [along, sine, cosine] : axis === 'y' ? [cosine, along, sine] : [sine, cosine, along];
      return unit.map((v, i) => powers[i] === 1 ? v :
        Math.abs(v) < 1e-12 ? 0 : Math.sign(v) * Math.pow(Math.abs(v), powers[i])) as V3;
    };
    const rawColor = options.color;
    // Sparse probes cannot establish that a callback is constant: a local band,
    // spot or gradient may lie between all probes. Evaluate it at every vertex.
    const colorOf = typeof rawColor === 'function' ? rawColor : undefined;
    const maxExtent = Math.max(sx, sy, sz);
    const hasPatternColor = Boolean(colorOf) && maxExtent >= 0.05;
    const defaultSegments = hasPatternColor ? 32 : maxExtent < 0.12 ? 12 : maxExtent < 0.45 ? 18 : 24;
    const defaultSides = hasPatternColor ? 56 : maxExtent < 0.12 ? 14 : maxExtent < 0.45 ? 20 : 24;
    const geo = buildSurface({
      rows: options.segments ?? defaultSegments,
      sides: options.sides ?? defaultSides,
      point: (t, a) => {
        const unit = unitPoint(t, a);
        const shaped = options.shape ? options.shape(unit) : unit;
        return [shaped[0] * sx / 2, shaped[1] * sy / 2, shaped[2] * sz / 2];
      },
      color: (t, a) => {
        const unit = unitPoint(t, a);
        if (colorOf) {return colorOf(unit);}
        const topLight = Math.max(0, -unit[0] * 0.42 + unit[1] * 0.78 + unit[2] * 0.45);
        const bottomAo = smoothstep(-0.95, 0.25, unit[1]);
        return shadeColor(WHITE, clamp(topLight * 0.09 - (1 - bottomAo) * 0.14, -0.16, 0.11));
      },
    });
    if (rawColor === undefined) {
      const target = geo as AGameThree.BufferGeometry & {userData?: Record<string, unknown>};
      target.userData = {...target.userData, aoOnly: true};
    }
    return markColorSource(geo, colorOf ? undefined : rawColor as ColorInput | undefined, Boolean(colorOf));
  };

  const tube = (
    points: readonly P3[],
    radius: number | ((t: number) => number),
    options: TubeOptions = {},
  ): AGameThree.BufferGeometry => {
    const spine = curve(points);
    const radiusAt = typeof radius === 'number' ? () => radius : radius;
    return loft({
      spine: t => spine(t) as unknown as P3,
      section: (t, a) => oval(a, radiusAt(t)),
      segments: options.segments ?? Math.max(10, points.length * 6),
      sides: options.sides ?? 12,
      caps: options.caps,
      smoothCaps: options.smoothCaps,
      up: options.up,
      color: options.color,
    });
  };

  /** Spins a [radius, y] profile around the Y axis: bottles, domes, wheels, helmets, bowls. */
  const revolve = (profile: readonly P2[], options: RevolveOptions = {}): AGameThree.BufferGeometry => {
    if (profile.length < 2) {throw new Error('shape-kit: a revolve profile needs at least 2 points.');}
    const smooth = options.smooth ?? true;
    const rows = smooth ? Math.max(2, options.segments ?? profile.length * 6) : profile.length - 1;
    const sample = curve(profile);
    const at = (t: number): P2 => {
      if (!smooth) {
        const point = profile[Math.round(t * rows)];
        return [point[0], point[1]];
      }
      const point = sample(t);
      return [Math.max(0, point[0]), point[1]];
    };
    const caps = options.caps, first = at(0), last = at(1);
    const firstClosedOnAxis = first[0] <= 1e-6, lastClosedOnAxis = last[0] <= 1e-6;
    const openVessel = firstClosedOnAxis !== lastClosedOnAxis && caps !== true;
    const capStart = !firstClosedOnAxis && (caps === true || (caps !== false && !lastClosedOnAxis)) ? ([0, first[1], 0] as P3) : undefined;
    const capEnd = !lastClosedOnAxis && (caps === true || (caps !== false && !firstClosedOnAxis)) ? ([0, last[1], 0] as P3) : undefined;
    const geo = buildSurface({
      rows,
      sides: options.sides ?? 24,
      point: (t, a) => {
        const [r, y] = at(t);
        return [Math.cos(a * TAU) * r, y, Math.sin(a * TAU) * r];
      },
      color: options.color,
      capStart,
      capEnd,
      smoothCaps: options.smoothCaps,
    });
    if (openVessel) {
      (geo as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData = {
        ...(geo as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData,
        doubleSided: true,
      };
    }
    return geo;
  };

  /** A flat outline given thickness, centred on z = 0: fins, feet, badges, blades, leaves. */
  const extrude = (outline: readonly P2[], options: ExtrudeOptions): AGameThree.BufferGeometry => {
    validateGrid(options.curveSegments ?? 6, options.bevelSegments ?? 2);
    if (outline.length < 3 || ![outline, ...(options.holes ?? [])].every(ring =>
      ring.length >= 3 && ring.every(p => p.every(Number.isFinite))) ||
      !Number.isFinite(options.depth) || options.depth <= 0 ||
      (options.bevel !== undefined && (!Number.isFinite(options.bevel) || options.bevel < 0))) {
      throw new Error('shape-kit: extrude requires finite contours, positive depth and nonnegative bevel.');
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of outline) {
      if (x < minX) {minX = x;} if (x > maxX) {maxX = x;}
      if (y < minY) {minY = y;} if (y > maxY) {maxY = y;}
    }
    const smallest = Math.min(maxX - minX, maxY - minY, options.depth);
    if (!(smallest > 0)) {throw new Error('shape-kit: extrude contour must have positive extents.');}
    if (smallest < 1e-4) {
      const factor = 1 / smallest;
      if (!Number.isFinite(factor)) {throw new Error('shape-kit: extrude scale is too small to normalize.');}
      const scaleRing = (ring: readonly P2[]): P2[] => ring.map(p => [p[0] * factor, p[1] * factor]);
      const result = extrude(scaleRing(outline), {...options, depth: options.depth * factor,
        bevel: options.bevel === undefined ? undefined : options.bevel * factor,
        holes: options.holes?.map(scaleRing), color: undefined});
      transform(result, {scale: 1 / factor});
      return options.color !== undefined ? paint(result, options.color) : result;
    }
    const spanX = maxX - minX, spanY = maxY - minY;
    const maxSafeBevel = Math.min(spanX, spanY, options.depth) * 0.25;
    const bevel = Math.min(Math.max(0, options.bevel ?? Math.min(options.depth * 0.3, maxSafeBevel)), maxSafeBevel);
    const innerDepth = Math.max(1e-4, options.depth - bevel * 2);
    const shape = toShape(outline, options.smooth ?? true);
    shape.holes = (options.holes ?? []).map(hole => toShape(hole, options.smooth ?? true));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: innerDepth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: options.bevelSegments ?? 2,
      curveSegments: options.curveSegments ?? 6,
    });
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    transform(geometry, {at: [-cx, -cy, -innerDepth / 2]});
    transform(geometry, {scale: [spanX / (spanX + bevel * 2), spanY / (spanY + bevel * 2), 1], at: [cx, cy, 0]});
    const posAttr = raw(geometry).attributes.position, uvAttr = raw(geometry).attributes.uv;
    if (posAttr && uvAttr && posAttr.count === uvAttr.count) {
      const pArr = posAttr.array, uArr = uvAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i += 1) {
        uArr[i * 2] = clamp((pArr[i * 3] - minX) / spanX, 0, 1);
        uArr[i * 2 + 1] = clamp((pArr[i * 3 + 1] - minY) / spanY, 0, 1);
      }
      if (options.uvMode !== 'planar') {
        // ExtrudeGeometry emits non-indexed quads (two triangles), with group 0
        // for the lids and group 1 for the walls/bevels, including hole walls.
        // Use the same U axis for both triangles so a diagonal cannot split UVs.
        for (const group of geometry.groups) {
          if (group.materialIndex !== 1) {continue;}
          for (let i = group.start; i < group.start + group.count; i += 6) {
            const dx = Math.abs(pArr[(i + 1) * 3] - pArr[i * 3]);
            const dy = Math.abs(pArr[(i + 1) * 3 + 1] - pArr[i * 3 + 1]);
            const axis = dx >= dy ? 0 : 1;
            const minimum = axis === 0 ? minX : minY;
            const span = axis === 0 ? spanX : spanY;
            for (let j = i; j < i + 6; j += 1) {
              uArr[j * 2] = (pArr[j * 3 + axis] - minimum) / span;
              // Keep equal texel scale along the selected wall axis and depth;
              // fitting all of V into a thin wall would squeeze it into stripes.
              uArr[j * 2 + 1] = (pArr[j * 3 + 2] + options.depth / 2) / span;
            }
          }
        }
      }
      uvAttr.needsUpdate = true;
    }
    if ((options.smoothBevel ?? true) && bevel > 0) {smoothExtrudeNormals(geometry);}
    return options.color !== undefined ? paint(geometry, options.color) : ensureColor(geometry);
  };

  /** Keep caps planar; join bevel bands without rounding sharp wall corners. */
  const smoothExtrudeNormals = (geometry: AGameThree.BufferGeometry): void => {
    const p = raw(geometry).attributes.position!, n = raw(geometry).attributes.normal!;
    let extent = 0;
    for (let i = 0; i < p.array.length; i += 1) {extent = Math.max(extent, Math.abs(p.array[i]));}
    const quantum = Math.max(extent * 1e-7, Number.MIN_VALUE);
    const key = (i: number): string => `${Math.round(p.array[i] / quantum)}:${Math.round(p.array[i + 1] / quantum)}:${Math.round(p.array[i + 2] / quantum)}`;
    const neighbours = new Map<string, V3[]>();
    for (let i = 0; i < p.count * 3; i += 9) {
      const normal: V3 = [n.array[i], n.array[i + 1], n.array[i + 2]];
      for (let j = 0; j < 9; j += 3) {
        const k = key(i + j), list = neighbours.get(k) ?? [];
        if (!list.some(v => dot(v, normal) > 0.99999)) {list.push(normal);}
        neighbours.set(k, list);
      }
    }
    for (let i = 0; i < n.count * 3; i += 3) {
      const normal: V3 = [n.array[i], n.array[i + 1], n.array[i + 2]];
      if (Math.abs(normal[2]) > 0.9999) {continue;}
      const wall = Math.abs(normal[2]) < 1e-5;
      const nearby = (neighbours.get(key(i)) ?? []).filter(v => dot(v, normal) > (wall ? 0.85 : 0.25));
      const boundary = nearby.filter(v => Math.abs(v[2]) > 0.9999 || Math.abs(v[2]) < 1e-5);
      const selected = wall ? nearby.filter(v => Math.abs(v[2]) < 1e-5) : boundary.length ? boundary : nearby;
      const sum: V3 = [0, 0, 0];
      for (const v of selected) {for (let c = 0; c < 3; c += 1) {sum[c] += v[c];}}
      (n.array as Float32Array).set(normalize(sum, normal), i);
    }
    n.needsUpdate = true;
  };

  const roundedBoxCache = new Map<string, AGameThree.BufferGeometry>();
  /** Exact-size block with elliptical rolling edges and analytic, seam-continuous normals. */
  const roundedBox = (width: number, height: number, depth: number, options: RoundedBoxOptions = {}): AGameThree.BufferGeometry => {
    const dimensions: V3 = [width, height, depth], divisions = Math.round(options.segments ?? 5);
    const input = options.radius ?? Math.min(...dimensions) * 0.12;
    const requested: P3 = typeof input === 'number' ? [input, input, input] : input;
    if (!dimensions.every(v => Number.isFinite(v) && v > 0 && v <= 3.4028234663852886e38) ||
      !Number.isFinite(divisions) || divisions < 1 || divisions > 24 ||
      requested.length !== 3 || !requested.every(v => Number.isFinite(v) && v >= 0) ||
      (requested.some(v => v === 0) && requested.some(v => v > 0))) {
      throw new Error('shape-kit: roundedBox requires positive Float32 dimensions, 1..24 segments and three positive radii (or all zero).');
    }
    const half = dimensions.map(v => v / 2) as V3;
    if (half.some(v => v === 0)) {throw new Error('shape-kit: roundedBox dimensions are too small.');}
    const radii = requested.map((v, i) => Math.min(v, half[i])) as V3;
    const cacheKey = `${dimensions.join('|')}|${radii.join('|')}|${divisions}`;
    let template = roundedBoxCache.get(cacheKey);
    if (!template) {
      if (radii.every(v => v === 0)) {
        template = ensureColor(new THREE.BoxGeometry(width, height, depth));
      } else {
        const inner = half.map((v, i) => v - radii[i]) as V3;
        // Dense edge strips plus one flat middle quad avoid uniformly subdividing
        // large planar faces. Adjacent faces map identical samples at their seams.
        const coordinates = half.map((h, axis) => {
          const values: number[] = [];
          for (let i = 0; i <= divisions; i += 1) {values.push(-h + radii[axis] * i / divisions);}
          if (inner[axis] > 0) {values.push(inner[axis]);}
          for (let i = 1; i <= divisions; i += 1) {values.push(inner[axis] + radii[axis] * i / divisions);}
          return values;
        });
        const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
        const minimumRadius = Math.min(...radii);
        for (let axis = 0; axis < 3; axis += 1) {for (const sign of [-1, 1]) {
          const u = (axis + 1) % 3, v = (axis + 2) % 3, us = coordinates[u], vs = coordinates[v];
          const start = positions.length / 3;
          for (let j = 0; j < vs.length; j += 1) {for (let i = 0; i < us.length; i += 1) {
            const source: V3 = [0, 0, 0]; source[axis] = sign * half[axis]; source[u] = us[i]; source[v] = vs[j];
            const center = source.map((p, c) => clamp(p, -inner[c], inner[c])) as V3;
            const direction = normalize(source.map((p, c) => (p - center[c]) / radii[c]) as V3);
            positions.push(...center.map((p, c) => p + radii[c] * direction[c]));
            // Multiplying by the smallest radius avoids 1/r overflow at tiny scales.
            normals.push(...normalize(direction.map((p, c) => p * (minimumRadius / radii[c])) as V3));
            uvs.push((source[u] + half[u]) / dimensions[u], (source[v] + half[v]) / dimensions[v]);
          }}
          for (let j = 0; j < vs.length - 1; j += 1) {for (let i = 0; i < us.length - 1; i += 1) {
            const a = start + j * us.length + i, b = a + 1, c = a + us.length, d = c + 1;
            indices.push(...(sign > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
          }}
        }}
        template = new THREE.BufferGeometry();
        template.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
        template.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
        template.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
        template.setIndex(indices);ensureColor(template);template.computeBoundingSphere();
      }
      if (roundedBoxCache.size >= 160) {
        const oldest = roundedBoxCache.keys().next().value;
        if (oldest !== undefined) {roundedBoxCache.delete(oldest);}
      }
      roundedBoxCache.set(cacheKey, template);
    }
    const result = template.clone();
    return options.color === undefined ? result : paint(result, options.color);
  };

  const bevelBoxCache = new Map<string, AGameThree.BufferGeometry>();

  /** Smooth only narrow bevel faces. Large planar faces stay perfectly flat. */
  const bevelNormals = (geometry: AGameThree.BufferGeometry): void => {
    const attrs = raw(geometry).attributes, p = attrs.position!, n = attrs.normal!;
    const faces = new Map<string, {normal: V3; area: number}[]>();
    const keyAt = (i: number): string => `${Math.round(p.array[i] * 1e6)}:${Math.round(p.array[i + 1] * 1e6)}:${Math.round(p.array[i + 2] * 1e6)}`;
    for (let i = 0; i < p.count * 3; i += 9) {
      const ab: V3 = [p.array[i + 3] - p.array[i], p.array[i + 4] - p.array[i + 1], p.array[i + 5] - p.array[i + 2]];
      const ac: V3 = [p.array[i + 6] - p.array[i], p.array[i + 7] - p.array[i + 1], p.array[i + 8] - p.array[i + 2]];
      const face = cross(ab, ac), area = length(face);
      if (area < 1e-16) {continue;}
      const normal = normalize(face);
      for (let j = 0; j < 9; j += 3) {
        const key = keyAt(i + j), list = faces.get(key) ?? [];
        if (!list.some(f => dot(f.normal, normal) > 0.99999)) {list.push({normal, area});}
        faces.set(key, list);
      }
    }
    for (let i = 0; i < n.count * 3; i += 3) {
      const normal: V3 = [n.array[i], n.array[i + 1], n.array[i + 2]];
      // Axis-aligned lids and walls must not acquire bulging highlights.
      if (Math.max(...normal.map(Math.abs)) > 0.9999) {continue;}
      const sum: V3 = [0, 0, 0];
      const neighbours = (faces.get(keyAt(i)) ?? []).filter(f => dot(f.normal, normal) >= 0.25);
      const planar = neighbours.filter(f => Math.max(...f.normal.map(Math.abs)) > 0.9999);
      for (const face of planar.length ? planar : neighbours) {
        if (dot(face.normal, normal) < 0.25) {continue;}
        // Equal face weights avoid the large lid overwhelming a thin bevel.
        for (let c = 0; c < 3; c += 1) {sum[c] += face.normal[c];}
      }
      const result = normalize(sum, normal);
      (n.array as Float32Array).set(result, i);
    }
    n.needsUpdate = true;
  };

  /** Rounded 3D block with smooth beveled edges on all 12 edges and subtle vertical AO shading. */
  const bevelBox = (
    width: number,
    height: number,
    depth: number,
    options: {bevel?: number; smooth?: boolean; color?: ColorInput; bevelSegments?: number; smoothBevel?: boolean} = {},
  ): AGameThree.BufferGeometry => {
    if (![width, height, depth].every(v => Number.isFinite(v) && v > 0) ||
      (options.bevel !== undefined && (!Number.isFinite(options.bevel) || options.bevel < 0))) {
      throw new Error('shape-kit: bevelBox requires finite positive dimensions and a finite nonnegative bevel.');
    }
    const hw = Math.max(1e-4, width / 2), hd = Math.max(1e-4, depth / 2);
    const minDim = Math.min(width, height, depth);
    if (minDim < 1e-4) {
      const factor = 1 / minDim;
      if (!Number.isFinite(factor)) {throw new Error('shape-kit: bevelBox scale is too small to normalize.');}
      const normalized = bevelBox(width * factor, height * factor, depth * factor,
        {...options, bevel: (options.bevel ?? minDim * 0.12) * factor});
      transform(normalized, {scale: 1 / factor});
      return normalized;
    }
    const bevel = Math.min(minDim * 0.22, options.bevel ?? minDim * 0.12);
    const baseColor = options.color ?? WHITE;
    const segments = clamp(Math.round(options.bevelSegments ?? 2), 1, 6);
    const rgb = readRgb(baseColor);
    // A rounded dimension or quantized colour can reuse a different shape.
    // Default white also carries AO metadata that explicit white does not.
    const cacheKey = `${width}|${height}|${depth}|${bevel}|${Boolean(options.smooth)}|${rgb.r}|${rgb.g}|${rgb.b}|${options.color === undefined}|${segments}|${options.smoothBevel !== false}`;
    let template = bevelBoxCache.get(cacheKey);
    if (!template) {
      const c = Math.min(hw * 0.45, hd * 0.45, bevel * 1.35);
      const outline: P2[] = c > 1e-4
        ? [[-hw + c, -hd], [hw - c, -hd], [hw, -hd + c], [hw, hd - c], [hw - c, hd], [-hw + c, hd], [-hw, hd - c], [-hw, -hd + c]]
        : [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      const geo = extrude(outline, {
        depth: height, bevel, bevelSegments: segments, smooth: options.smooth ?? false, curveSegments: options.smooth ? 4 : 1,
      });
      transform(geo, {rotate: [-Math.PI / 2, 0, 0]});
      if (bevel > 0 && options.smoothBevel !== false) {bevelNormals(geo);}
      paint(geo, ([, y], [, ny]) => {
        const vy = clamp((y / Math.max(1e-4, height)) + 0.5, 0, 1);
        const bottomAo = (1 - vy) * 0.11 + (ny < -0.4 ? 0.05 : 0);
        return shadeColor(WHITE, clamp(-bottomAo, -0.16, 0));
      });
      if (options.color === undefined) {
        (geo as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData = {
          ...(geo as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData,
          aoOnly: true,
        };
      }
      if (bevelBoxCache.size > 160) {
        const oldestKey = bevelBoxCache.keys().next().value;
        if (oldestKey !== undefined) {bevelBoxCache.delete(oldestKey);}
      }
      bevelBoxCache.set(cacheKey, geo);
      template = geo;
    }
    const cloned = template.clone();
    if (options.color === undefined) {
      (cloned as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData = {
        ...(cloned as AGameThree.BufferGeometry & {userData?: Record<string, unknown>}).userData,
        aoOnly: true,
      };
    }
    return markColorSource(cloned, options.color);
  };

  /** A zero-thickness outline in the XY plane. Pair with a `doubleSided` look. */
  const sheet = (outline: readonly P2[], options: OutlineOptions = {}): AGameThree.BufferGeometry =>
    ensureColor(new THREE.ShapeGeometry(toShape(outline, options.smooth ?? true), options.curveSegments ?? 8));

  /** Open parameter surface: curved sails, petals, roofs, ribbons and cutaway walls. */
  const surface = (options: SurfaceOptions): AGameThree.BufferGeometry => {
    validateGrid(options.uSegments ?? 24, options.vSegments ?? 12);
    const us = Math.max(1, Math.round(options.uSegments ?? 24));
    const vs = Math.max(1, Math.round(options.vSegments ?? 12));
    const count = (us + 1) * (vs + 1);
    const p = new Float32Array(count * 3), uv = new Float32Array(count * 2), colors = new Float32Array(count * 3);
    const indices: number[] = [];
    for (let i = 0; i <= us; i += 1) {
      for (let j = 0; j <= vs; j += 1) {
        const u = i / us, v = j / vs, index = i * (vs + 1) + j;
        const point = options.point(u, v); validatePoint(point);
        p.set(point, index * 3); uv.set([u, v], index * 2);
        const color = readRgb(typeof options.color === 'function' ? options.color(u, v) : WHITE);
        colors.set([toLinear(color.r), toLinear(color.g), toLinear(color.b)], index * 3);
      }
    }
    const push = (a: number, b: number, c: number): void => {
      const ab: V3 = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]];
      const ac: V3 = [p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]];
      if (dot(cross(ab, ac), cross(ab, ac)) > dot(ab, ab) * dot(ac, ac) * 1e-20) {indices.push(a, b, c);}
    };
    for (let i = 0; i < us; i += 1) {
      for (let j = 0; j < vs; j += 1) {
        const a = i * (vs + 1) + j, b = a + vs + 1, c = a + 1, d = b + 1;
        push(a, b, c); push(b, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    (geometry as AGameThree.BufferGeometry & {userData: Record<string, unknown>}).userData.doubleSided = options.doubleSided ?? true;
    return markColorSource(geometry, typeof options.color === 'function' ? undefined : options.color, typeof options.color === 'function');
  };

  const vertexLightBase = new WeakMap<AGameThree.BufferGeometry, Float32Array>();
  const vertexLightRefined = new WeakSet<AGameThree.BufferGeometry>();
  const mutableMeshes = new WeakMap<AGameThree.Object3D, () => void>();
  type MutableBinding = {color: NonNullable<InternalPbrMaterial['color']>; initial: V3};
  const mutableGeometries = new WeakMap<AGameThree.BufferGeometry, MutableBinding>();
  const readVertexColors = (geometry: AGameThree.BufferGeometry): Float32Array => {
    const attribute = geometry.getAttribute('color');
    const values = new Float32Array(geometry.getAttribute('position').count * 3);
    if (!attribute) {values.fill(1); return values;}
    for (let i = 0; i < attribute.count; i += 1) {
      values.set([attribute.getX(i), attribute.getY(i), attribute.getZ(i)], i * 3);
    }
    return values;
  };
  const bindMutableColor = (object: AGameThree.Mesh): void => {
    if (object.userData.kitMutableMaterial === true) {
      if (!mutableMeshes.has(object)) {mutableMeshes.set(object, () => {});}
      return;
    }
    const binding = mutableGeometries.get(object.geometry);
    if (!binding || mutableMeshes.has(object)) {return;}
    const {color, initial} = binding;
    const notify = (): void => {
      const tint: V3 = [color.r, color.g, color.b];
      if (!tint.every(Number.isFinite)) {return;}
      const attrs = raw(object.geometry).attributes, base = attrs.kitMutableBase, factors = attrs.kitMutableLight;
      if (!base || !factors || base.count !== attrs.color?.count) {return;}
      const out = new Float32Array(base.array.length);
      const same = tint.every((value, i) => value === initial[i]);
      const lum = initial[0] * 0.2126 + initial[1] * 0.7152 + initial[2] * 0.0722, low = Math.min(...initial);
      for (let i = 0; i < out.length; i += 3) {
        const r = base.array[i], g = base.array[i + 1], b = base.array[i + 2];
        const scale = lum > 1e-4 ? (r * 0.2126 + g * 0.7152 + b * 0.0722) / lum : 1;
        const spec = lum > 1e-4 ? Math.max(0, Math.min(r, g, b) - low * scale) : 0;
        for (let c = 0; c < 3; c += 1) {
          out[i + c] = same ? base.array[i + c] :
            clamp(lum > 1e-4 ? tint[c] * scale + spec : base.array[i + c] + tint[c], 0, 1.5);
        }
      }
      if (vertexLightBase.has(object.geometry)) {vertexLightBase.set(object.geometry, new Float32Array(out));}
      for (let i = 0; i < out.length; i += 1) {out[i] *= factors.array[i];}
      attrs.color!.array.set(out); attrs.color!.needsUpdate = true;
    };
    mutableMeshes.set(object, watchColor(color, notify));
  };
  const paint = <G extends AGameThree.BufferGeometry>(
    geometry: G,
    color: ColorInput | ((position: P3, normal: P3) => ColorInput),
  ): G => {
    const target = raw(geometry);
    if (!target.attributes.normal) {geometry.computeVertexNormals();}
    const position = target.attributes.position, normal = target.attributes.normal;
    if (!position || !normal) {return geometry;}
    const p = position.array, n = normal.array, out = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
      const value = typeof color === 'function'
        ? color([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]])
        : WHITE;
      const {r, g, b} = readRgb(value);
      out[i * 3] = toLinear(r); out[i * 3 + 1] = toLinear(g); out[i * 3 + 2] = toLinear(b);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
    vertexLightBase.delete(geometry);
    return markColorSource(geometry, typeof color === 'function' ? undefined : color, typeof color === 'function');
  };

  /** Joins parts that share one material into a single geometry. */
  const merge = (geometries: readonly AGameThree.BufferGeometry[], disposeInputs = true): AGameThree.BufferGeometry => {
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [];
    const bases = geometries.map(geometry => materialBase(geometry) ?? [1, 1, 1] as V3);
    const sameBase = new Set(bases.map(base => base.join(','))).size <= 1;
    const materialColors = geometries.every(geometry => colorData(geometry).kitColorMode === 'material' ||
      (colorData(geometry).kitColorMode !== 'vertex' && !hasNonWhiteVertexColor(geometry)));
    const baked = geometries.length > 0 && geometries.every(g => raw(g).attributes.bakedLight);
    const lights: number[] = [];
    let offset = 0;
    for (const [geometryIndex, geometry] of geometries.entries()) {
      const part = raw(geometry);
      if (!part.attributes.normal) {geometry.computeVertexNormals();}
      const position = part.attributes.position, normal = part.attributes.normal;
      if (!position || !normal) {continue;}
      const uv = part.attributes.uv, color = part.attributes.color;
      for (let i = 0; i < position.count; i += 1) {
        positions.push(position.array[i * 3], position.array[i * 3 + 1], position.array[i * 3 + 2]);
        normals.push(normal.array[i * 3], normal.array[i * 3 + 1], normal.array[i * 3 + 2]);
        uvs.push(uv ? uv.array[i * 2] : 0, uv ? uv.array[i * 2 + 1] : 0);
        const base = sameBase ? [1, 1, 1] : bases[geometryIndex];
        colors.push((color ? color.array[i * 3] : 1) * base[0],
          (color ? color.array[i * 3 + 1] : 1) * base[1], (color ? color.array[i * 3 + 2] : 1) * base[2]);
        if (baked) {
          const a = part.attributes.bakedLight!;
          lights.push(a.array[i * 4], a.array[i * 4 + 1], a.array[i * 4 + 2], a.array[i * 4 + 3]);
        }
      }
      if (part.index) {
        for (let i = 0; i < part.index.count; i += 1) {indices.push(part.index.array[i] + offset);}
      } else {
        for (let i = 0; i < position.count; i += 1) {indices.push(i + offset);}
      }
      offset += position.count;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    merged.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    if (baked) {
      merged.setAttribute('bakedLight', new THREE.BufferAttribute(new Float32Array(lights), 4));
    }
    merged.setIndex(indices);
    merged.computeBoundingSphere();
    markColorSource(merged, undefined, !materialColors || !sameBase);
    if (materialColors && sameBase && geometries.length && materialBase(geometries[0])) {colorData(merged).kitBaseColor = bases[0];}
    if (disposeInputs) {geometries.forEach(geometry => geometry.dispose());}
    return merged;
  };

  const hasNonWhiteVertexColor = (geometry: AGameThree.BufferGeometry): boolean => {
    if ((geometry as AGameThree.BufferGeometry & {userData?: {aoOnly?: boolean}}).userData?.aoOnly) {
      return false;
    }
    const colorAttr = raw(geometry).attributes?.color;
    if (!colorAttr?.array || colorAttr.count === 0) {return false;}
    const arr = colorAttr.array;
    const step = Math.max(1, Math.floor(colorAttr.count / 16));
    for (let i = 0; i < colorAttr.count; i += step) {
      if (Math.abs(arr[i * 3] - 1) > 1e-3 || Math.abs(arr[i * 3 + 1] - 1) > 1e-3 || Math.abs(arr[i * 3 + 2] - 1) > 1e-3) {
        return true;
      }
    }
    return false;
  };

  const whiteCloneByMaterial = new WeakMap<object, AGameThree.MeshCompatibleMaterial>();
  const tintedMaterials = new WeakMap<object, Map<string, AGameThree.MeshCompatibleMaterial>>();

  /** Wraps geometry in a mesh. Plain Three.js geometry gets white vertex colour so kit looks work on it. */
  const mesh = <G extends AGameThree.BufferGeometry, M extends AGameThree.MeshCompatibleMaterial>(
    geometry: G,
    material: M,
    options: MeshOptions = {},
  ): AGameThree.Mesh<G, M> => {
    const geoUserData = (geometry as G & {userData?: {doubleSided?: boolean}}).userData;
    const mat = material as unknown as InternalPbrMaterial;
    const isSprite = Boolean((material as {isSpriteMaterial?: boolean})?.isSpriteMaterial);
    if (geoUserData?.doubleSided && mat && typeof mat === 'object' && !isSprite) {
      mat.side = THREE.DoubleSide;
    }
    const sourceVertexColor = colorData(geometry).kitColorMode === 'vertex' ||
      (colorData(geometry).kitColorMode !== 'material' && hasNonWhiteVertexColor(geometry));
    const vertexColor = typeof options.color === 'function' || (options.color === undefined && sourceVertexColor);
    const replaceVertices = typeof options.color === 'function' || (options.color !== undefined && sourceVertexColor);
    const ownedGeo = replaceVertices || (options.mutableColor && vertexColor) ? geometry.clone() as G : geometry;
    const preparedGeo = replaceVertices ? paint(ownedGeo, options.color!) : ensureColor(ownedGeo);
    if (!vertexColor && colorData(preparedGeo).kitColorMode === undefined) {markColorSource(preparedGeo);}
    let effectiveMaterial = material;
    const base = typeof options.color !== 'function' && options.color !== undefined
      ? linearRgb(options.color) : materialBase(preparedGeo);
    if (!vertexColor && base && mat.color && mat.clone &&
      base.some((value, i) => Math.abs(value - [mat.color!.r, mat.color!.g, mat.color!.b][i]) > 1e-7)) {
      let variants = tintedMaterials.get(material as unknown as object);
      if (!variants) {variants = new Map(); tintedMaterials.set(material as unknown as object, variants);}
      const key = base.join(',');
      let variant = options.mutableColor ? undefined : variants.get(key);
      if (!variant) {
        variant = mat.clone();
        const prepared = variant as unknown as InternalPbrMaterial;
        if (prepared.color) {[prepared.color.r, prepared.color.g, prepared.color.b] = base;}
        const binding = mat.userData?.agameColor as {base: ColorInput} | undefined;
        if (binding) {
          const reference = linearRgb(binding.base);
          prepared.userData = {...prepared.userData,
            kitColorScale: base.map((value, i) => reference[i] > 1e-6 ? value / reference[i] : 1)};
        }
        prepared.onBeforeCompile = mat.onBeforeCompile;
        prepared.customProgramCacheKey = mat.customProgramCacheKey;
        if (!options.mutableColor) {variants.set(key, variant);}
      }
      effectiveMaterial = variant as M;
    }
    if (
      vertexColor &&
      mat?.vertexColors &&
      mat.color &&
      (options.mutableColor || Math.abs(mat.color.r - 1) > 1e-3 || Math.abs(mat.color.g - 1) > 1e-3 || Math.abs(mat.color.b - 1) > 1e-3) &&
      (options.mutableColor || hasNonWhiteVertexColor(preparedGeo)) &&
      typeof mat.clone === 'function'
    ) {
      let whiteVariant = whiteCloneByMaterial.get(material as unknown as object);
      if (!whiteVariant) {
        whiteVariant = mat.clone();
        (whiteVariant as unknown as InternalPbrMaterial)?.color?.setHex?.(WHITE);
        whiteCloneByMaterial.set(material as unknown as object, whiteVariant);
      }
      effectiveMaterial = whiteVariant as M;
    }
    const result = new THREE.Mesh(preparedGeo, effectiveMaterial);
    if (options.mutableColor && !vertexColor) {result.userData.kitMutableMaterial = true;}
    if (options.mutableColor && !vertexColor && effectiveMaterial !== material && mat.color) {
      const rendered = effectiveMaterial as unknown as InternalPbrMaterial;
      mutableMeshes.set(result, watchColor(mat.color, () => {
        if (rendered.color) {
          rendered.color.r = mat.color!.r; rendered.color.g = mat.color!.g; rendered.color.b = mat.color!.b;
        }
      }));
    }
    if (options.mutableColor && vertexColor && effectiveMaterial !== material && mat.color) {
      const initial: V3 = [mat.color.r, mat.color.g, mat.color.b];
      preparedGeo.setAttribute('color', new THREE.BufferAttribute(readVertexColors(preparedGeo), 3));
      preparedGeo.setAttribute('kitMutableBase', new THREE.BufferAttribute(readVertexColors(preparedGeo), 3));
      const light = new Float32Array(raw(preparedGeo).attributes.color!.count * 3); light.fill(1);
      preparedGeo.setAttribute('kitMutableLight', new THREE.BufferAttribute(light, 3));
      mutableGeometries.set(preparedGeo, {color: mat.color, initial});
      bindMutableColor(result);
    }
    if (options.mutableColor && !mutableMeshes.has(result)) {mutableMeshes.set(result, () => {});}
    if (!isSprite && !(mat?.transparent && (mat?.opacity ?? 1) < 0.95) && !(mat?.transmission && mat.transmission > 0)) {
      result.castShadow = true;
      result.receiveShadow = true;
    }
    if (isSprite && !(result as {center?: unknown}).center) {
      (result as unknown as {center: AGameThree.Vector2}).center = new THREE.Vector2(0.5, 0.5);
    }
    if (options.name) {result.name = options.name;}
    if (options.at) {result.position.set(options.at[0], options.at[1], options.at[2]);}
    if (options.rotate) {result.rotation.set(options.rotate[0], options.rotate[1], options.rotate[2]);}
    if (options.scale !== undefined) {
      const [x, y, z] = typeof options.scale === 'number' ? [options.scale, options.scale, options.scale] : options.scale;
      result.scale.set(x, y, z);
    }
    return result;
  };

  /** One geometry and draw call for repeated opaque parts; positive scales only. */
  const instances = <G extends AGameThree.BufferGeometry, M extends AGameThree.MeshCompatibleMaterial>(
    geometry: G, material: M, placements: readonly InstancePlacement[],
  ): AGameThree.InstancedMesh<G, M> => {
    const probe = mesh(geometry, material);
    const result = new THREE.InstancedMesh(geometry, probe.material, placements.length);
    const matrixObject = new THREE.Object3D(), tint = new THREE.Color();
    const hasTint = placements.some(p => p.color !== undefined);
    for (let i = 0; i < placements.length; i += 1) {
      const placement = placements[i], scale = typeof placement.scale === 'number'
        ? [placement.scale, placement.scale, placement.scale] : placement.scale ?? [1, 1, 1];
      if (scale.some(v => !Number.isFinite(v) || v <= 0)) {throw new Error('shape-kit: instances require finite positive scales.');}
      matrixObject.position.set(...(placement.at ?? [0, 0, 0]));
      matrixObject.rotation.set(...(placement.rotate ?? [0, 0, 0]));
      matrixObject.scale.set(scale[0], scale[1], scale[2]); matrixObject.updateMatrix();
      result.setMatrixAt(i, matrixObject.matrix);
      if (hasTint) {
        const rgb = readRgb(placement.color ?? WHITE);
        tint.r = toLinear(rgb.r); tint.g = toLinear(rgb.g); tint.b = toLinear(rgb.b);
        result.setColorAt(i, tint);
      }
    }
    result.instanceMatrix.needsUpdate = true;
    const instanceColor = (result as typeof result & {instanceColor?: {needsUpdate: boolean}}).instanceColor;
    if (instanceColor) {instanceColor.needsUpdate = true;}
    result.castShadow = probe.castShadow; result.receiveShadow = probe.receiveShadow;
    result.computeBoundingSphere();
    return result;
  };

  /**
   * Opt-in static approximation of AO, sky fill and one diffuse colour bounce.
   * Accumulates oriented, area-weighted surface patches in a bounded grid.
   * Local diffuse form factors give contact AO and colour transfer without rays.
   * Long receiving edges are optionally split under a global vertex budget.
   * Transparent, skinned and instanced meshes are not vertex-colour receivers;
   * opaque instances still contribute occlusion. Re-run after moving the model.
   */
  const bakeVertexLight = (root: AGameThree.Object3D, options: VertexLightOptions = {}): VertexLightResult => {
    const clock = (): number => (globalThis as unknown as {performance?: {now(): number}}).performance?.now() ?? Date.now();
    const start = clock(), resolution = clamp(Math.round(options.resolution ?? 24), 12, 64);
    const aoStrength = clamp(options.ao ?? 1, 0, 2), bounceStrength = clamp(options.bounce ?? 0.5, 0, 1);
    const skyStrength = clamp(options.sky ?? 0.1, 0, 0.5);
    const entries: {
      object: AGameThree.Mesh; geometry: AGameThree.BufferGeometry; world: Float32Array;
      normal: Float32Array; base: Float32Array; albedo: P3; receiver: boolean; doubleSided: boolean;
    }[] = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let instanceReceiversSkipped = 0;
    root.updateMatrixWorld(true);
    root.traverse(node => {
      const object = node as AGameThree.Mesh & {isMesh?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean};
      if (!object.isMesh || !object.visible || !object.geometry || Array.isArray(object.material) || object.isSkinnedMesh) {return;}
      let parent = object.parent;
      while (parent) {if (!parent.visible) {return;} parent = parent.parent;}
      const interval = drawInterval(object.geometry);
      if (interval.end - interval.start < 3) {return;}
      let material = object.material as InternalPbrMaterial;
      const emissive = material.emissive;
      const emitted = (material.emissiveIntensity ?? 1) * Math.max(emissive?.r ?? 0, emissive?.g ?? 0, emissive?.b ?? 0);
      if (material.transparent || (material.opacity ?? 1) < 0.98 || (material.transmission ?? 0) > 0 || emitted > 0.5) {return;}
      const receiver = !object.isInstancedMesh;
      bindMutableColor(object);
      if (receiver && material.vertexColors !== true && typeof material.clone === 'function') {
        const prepared = material.clone() as InternalPbrMaterial;
        prepared.vertexColors = true; object.material = prepared; material = prepared;
      }
      if (!receiver) {instanceReceiversSkipped += (object as AGameThree.InstancedMesh).count;}
      if (receiver && !vertexLightBase.has(object.geometry)) {
        // Colours are per geometry; do not overwrite another mesh's shared asset.
        const binding = mutableGeometries.get(object.geometry);
        object.geometry = ensureColor(object.geometry.clone());
        object.geometry.setAttribute('color', new THREE.BufferAttribute(readVertexColors(object.geometry), 3));
        if (binding) {mutableGeometries.set(object.geometry, binding);}
        vertexLightBase.set(object.geometry, readVertexColors(object.geometry));
      }
      const geometry = object.geometry, attributes = raw(geometry).attributes;
      if (!attributes.normal) {geometry.computeVertexNormals();}
      const position = attributes.position, normals = attributes.normal;
      if (!position || !normals) {return;}
      const base = vertexLightBase.get(geometry) ?? readVertexColors(geometry);
      const tint = material.color ?? {r: 1, g: 1, b: 1};
      const count = object.isInstancedMesh ? (object as AGameThree.InstancedMesh).count : 1;
      for (let instance = 0; instance < count; instance += 1) {
        const matrix = object.matrixWorld.clone();
        let albedo: P3 = [tint.r, tint.g, tint.b];
        if (object.isInstancedMesh) {
          const local = new THREE.Matrix4(), instanced = object as AGameThree.InstancedMesh;
          instanced.getMatrixAt(instance, local); matrix.multiply(local);
          if ((instanced as unknown as {instanceColor?: unknown}).instanceColor) {
            const color = new THREE.Color(); instanced.getColorAt(instance, color);
            albedo = [albedo[0] * color.r, albedo[1] * color.g, albedo[2] * color.b];
          }
        }
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
        const p = new Float32Array(position.count * 3), n = new Float32Array(position.count * 3);
        const point = new THREE.Vector3(), normal = new THREE.Vector3();
        for (let i = 0; i < position.count; i += 1) {
          point.set(position.array[i * 3], position.array[i * 3 + 1], position.array[i * 3 + 2]).applyMatrix4(matrix);
          normal.set(normals.array[i * 3], normals.array[i * 3 + 1], normals.array[i * 3 + 2]).applyNormalMatrix(normalMatrix);
          p.set([point.x, point.y, point.z], i * 3); n.set([normal.x, normal.y, normal.z], i * 3);
          minX = Math.min(minX, point.x); minY = Math.min(minY, point.y); minZ = Math.min(minZ, point.z);
          maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y); maxZ = Math.max(maxZ, point.z);
        }
        entries.push({object, geometry, world: p, normal: n, base, albedo, receiver, doubleSided: material.side === THREE.DoubleSide});
      }
    });
    const empty = {milliseconds: clock() - start, receiverVertices: 0, shadedSamples: 0, cacheHits: 0,
      occupiedCells: 0, gridCells: 0, voxelSamples: 0, instanceReceiversSkipped,
      addedVertices: 0, refinementMilliseconds: 0, surfacePatches: 0};
    if (!entries.length) {return empty;}
    const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-4);
    const cell = extent / (resolution - 4), radius = Math.max(cell * 2, options.radius ?? extent * 0.16);
    let addedVertices = 0;
    const refineStart = clock(), budget = clamp(Math.round(options.maxExtraVertices ?? 1200), 0, 24000);
    const maxEdge = options.maxEdge === false ? Infinity : Math.max(cell * 0.5, options.maxEdge ?? cell * 2.5);
    const meshAllowance = Math.max(256, Math.floor(budget / Math.max(1, entries.filter(e => e.receiver).length)));
    for (const entry of entries) {
      if (!entry.receiver || vertexLightRefined.has(entry.geometry)) {continue;}
      vertexLightRefined.add(entry.geometry);
      const geometry = raw(entry.geometry), attributes = geometry.attributes;
      const rich = geometry as RawGeometry & {morphAttributes?: Record<string, unknown[]>; drawRange?: {start: number; count: number}};
      if (Object.values(rich.morphAttributes ?? {}).some(a => a.length) ||
        (rich.drawRange && (rich.drawRange.start !== 0 || Number.isFinite(rich.drawRange.count))) ||
        Object.entries(attributes).some(([key, a]) => !['position', 'normal', 'uv', 'color', 'kitMutableBase', 'kitMutableLight'].includes(key) ||
          !a || !(a.array instanceof Float32Array) || a.itemSize !== (key === 'uv' ? 2 : 3)) ||
        addedVertices >= budget || maxEdge === Infinity) {continue;}
      let longEdge = false;
      const initialIndex = geometry.index?.array, initialCount = geometry.index?.count ?? entry.world.length / 3;
      for (let i = 0; i < initialCount && !longEdge; i += 3) {
        for (let j = 0; j < 3; j += 1) {
          const a = (initialIndex ? initialIndex[i + j] : i + j) * 3;
          const b = (initialIndex ? initialIndex[i + (j + 1) % 3] : i + (j + 1) % 3) * 3;
          const dx = entry.world[a] - entry.world[b], dy = entry.world[a + 1] - entry.world[b + 1], dz = entry.world[a + 2] - entry.world[b + 2];
          if (dx * dx + dy * dy + dz * dz > maxEdge * maxEdge) {longEdge = true; break;}
        }
      }
      if (!longEdge) {continue;}
      const meshBudget = Math.min(budget, addedVertices + meshAllowance);
      const arrays: Record<string, number[]> = {};
      const channels = Object.entries(attributes).filter(pair => !!pair[1]) as [string, RawAttribute][];
      for (const [key] of channels) {arrays[key] = [];}
      const world: number[] = [], normals: number[] = [], remap: number[] = [], weld = new Map<string, number>();
      // Share identical cap vertices before refinement and filtering. Keep
      // hard normals, UV seams and authored colour discontinuities independent.
      for (let i = 0; i < entry.world.length / 3; i += 1) {
        const signature = channels.map(([key, a]) => {
          const values = key === 'color' ? entry.base : a.array;
          return Array.from({length: a.itemSize}, (_, c) => Math.round(values[i * a.itemSize + c] * 1e6)).join(',');
        }).join('/');
        let id = weld.get(signature);
        if (id === undefined) {
          id = world.length / 3; weld.set(signature, id);
          for (const [key, a] of channels) {
            const values = key === 'color' ? entry.base : a.array;
            for (let c = 0; c < a.itemSize; c += 1) {arrays[key].push(values[i * a.itemSize + c]);}
          }
          for (let c = 0; c < 3; c += 1) {world.push(entry.world[i * 3 + c]); normals.push(entry.normal[i * 3 + c]);}
        }
        remap.push(id);
      }
      const indices: number[] = [], source = geometry.index?.array;
      const originalCount = world.length / 3, count = geometry.index?.count ?? entry.world.length / 3;
      const positionIds: number[] = [], positions = new Map<string, number>(), epsilon = extent * 1e-7;
      const positionId = (a: number): number => {
        if (positionIds[a] !== undefined) {return positionIds[a];}
        const key = [0, 1, 2].map(c => Math.round(world[a * 3 + c] / epsilon)).join('/');
        if (!positions.has(key)) {positions.set(key, positions.size);}
        return positionIds[a] = positions.get(key)!;
      };
      const edgeKey = (a: number, b: number): string => {
        const p = positionId(a), q = positionId(b); return p < q ? `${p}:${q}` : `${q}:${p}`;
      };
      const vertexEdgeKey = (a: number, b: number): string => a < b ? `${a}:${b}` : `${b}:${a}`;
      const edgeLength2 = (a: number, b: number): number => {
        const x = world[a * 3] - world[b * 3], y = world[a * 3 + 1] - world[b * 3 + 1], z = world[a * 3 + 2] - world[b * 3 + 2];
        return x * x + y * y + z * z;
      };
      type Face = {a: number; b: number; c: number; length2: number; depth: number; active: boolean};
      const heap: Face[] = [], active = new Set<Face>(), incident = new Map<string, Set<Face>>();
      const enqueue = (a: number, b: number, c: number, depth: number): void => {
        if (positionId(a) === positionId(b) || positionId(b) === positionId(c) || positionId(c) === positionId(a)) {return;}
        const face = {a, b, c, depth, active: true, length2: Math.max(edgeLength2(a, b), edgeLength2(b, c), edgeLength2(c, a))};
        active.add(face);
        for (const [p, q] of [[a, b], [b, c], [c, a]]) {
          const key = edgeKey(p, q);
          if (!incident.has(key)) {incident.set(key, new Set());}
          incident.get(key)!.add(face);
        }
        let index = heap.length; heap.push(face);
        while (index > 0) {
          const parent = (index - 1) >> 1;
          if (heap[parent].length2 >= face.length2) {break;}
          heap[index] = heap[parent]; index = parent;
        }
        heap[index] = face;
      };
      const dequeue = (): Face => {
        const first = heap[0], last = heap.pop()!;
        if (heap.length) {
          let index = 0;
          while (index * 2 + 1 < heap.length) {
            let child = index * 2 + 1;
            if (child + 1 < heap.length && heap[child + 1].length2 > heap[child].length2) {child += 1;}
            if (heap[child].length2 <= last.length2) {break;}
            heap[index] = heap[child]; index = child;
          }
          heap[index] = last;
        }
        return first;
      };
      for (let i = 0; i < count; i += 3) {enqueue(remap[source ? source[i] : i], remap[source ? source[i + 1] : i + 1], remap[source ? source[i + 2] : i + 2], 0);}
      while (heap.length && heap[0].length2 > maxEdge * maxEdge && addedVertices < meshBudget) {
        const face = dequeue();
        if (!face.active || face.depth >= 12) {continue;}
        let {a, b, c} = face;
        const ab = edgeLength2(a, b), bc = edgeLength2(b, c), ca = edgeLength2(c, a);
        if (bc >= ab && bc >= ca) {[a, b, c] = [b, c, a];} else if (ca >= ab && ca >= bc) {[a, b, c] = [c, a, b];}
        const key = edgeKey(a, b), adjoining = Array.from(incident.get(key) ?? []);
        const splits = adjoining.map(f => {
          let {a, b, c} = f;
          if (edgeKey(b, c) === key) {[a, b, c] = [b, c, a];}
          else if (edgeKey(c, a) === key) {[a, b, c] = [c, a, b];}
          return {f, a, b, c, variant: vertexEdgeKey(a, b)};
        });
        const variants = new Map<string, number>();
        // Reserve the complete seam cost before splitting. The global budget
        // never leaves one incident triangle with an unsplit shared edge.
        if (addedVertices + new Set(splits.map(s => s.variant)).size > meshBudget) {continue;}
        for (const split of splits) {
          const {f, a, b, c, variant} = split;
          let m = variants.get(variant);
          if (m === undefined) {
            m = world.length / 3; variants.set(variant, m); addedVertices += 1;
            for (const [name, values] of Object.entries(arrays)) {
              const size = attributes[name]!.itemSize;
              for (let j = 0; j < size; j += 1) {values.push((values[a * size + j] + values[b * size + j]) * 0.5);}
              if (name === 'normal') {
                const offset = m * 3, size = Math.hypot(values[offset], values[offset + 1], values[offset + 2]) || 1;
                for (let j = 0; j < 3; j += 1) {values[offset + j] /= size;}
              }
            }
            for (let j = 0; j < 3; j += 1) {world.push((world[a * 3 + j] + world[b * 3 + j]) * 0.5);}
            const nx = normals[a * 3] + normals[b * 3], ny = normals[a * 3 + 1] + normals[b * 3 + 1], nz = normals[a * 3 + 2] + normals[b * 3 + 2];
            const size = Math.hypot(nx, ny, nz) || 1; normals.push(nx / size, ny / size, nz / size);
          }
          f.active = false; active.delete(f);
          for (const [p, q] of [[f.a, f.b], [f.b, f.c], [f.c, f.a]]) {incident.get(edgeKey(p, q))!.delete(f);}
          enqueue(a, m, c, f.depth + 1); enqueue(m, b, c, f.depth + 1);
        }
      }
      for (const face of active) {indices.push(face.a, face.b, face.c);}
      if (world.length / 3 === originalCount) {continue;}
      for (const [name, values] of Object.entries(arrays)) {entry.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(values), attributes[name]!.itemSize));}
      entry.geometry.setIndex(indices);
      entry.world = new Float32Array(world); entry.normal = new Float32Array(normals); entry.base = new Float32Array(arrays.color);
      // Bake the exact Float32 geometry that will be exported. Averaging
      // transformed normals differs from transforming the interpolated local
      // normal under nonuniform scale, and caused a second bake to drift.
      const refined = raw(entry.geometry).attributes, point = new THREE.Vector3(), normal = new THREE.Vector3();
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(entry.object.matrixWorld);
      for (let i = 0; i < refined.position!.count; i += 1) {
        point.set(refined.position!.array[i * 3], refined.position!.array[i * 3 + 1], refined.position!.array[i * 3 + 2])
          .applyMatrix4(entry.object.matrixWorld);
        normal.set(refined.normal!.array[i * 3], refined.normal!.array[i * 3 + 1], refined.normal!.array[i * 3 + 2])
          .applyNormalMatrix(normalMatrix);
        entry.world.set([point.x, point.y, point.z], i * 3);
        entry.normal.set([normal.x, normal.y, normal.z], i * 3);
      }
      vertexLightBase.set(entry.geometry, entry.base);
    }
    const refinementMilliseconds = clock() - refineStart;
    if (aoStrength === 0 && bounceStrength === 0 && skyStrength === 0) {
      for (const entry of entries) {
        if (entry.receiver) {
          entry.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(entry.base), 3));
          if (raw(entry.geometry).attributes.kitMutableLight) {
            const factors = new Float32Array(entry.base.length); factors.fill(1);
            entry.geometry.setAttribute('kitMutableLight', new THREE.BufferAttribute(factors, 3));
          }
        }
      }
      return {...empty, milliseconds: clock() - start, addedVertices, refinementMilliseconds,
        receiverVertices: entries.reduce((sum, e) => sum + (e.receiver ? e.world.length / 3 : 0), 0)};
    }
    const x0 = minX - cell * 2, y0 = minY - cell * 2, z0 = minZ - cell * 2;
    const nx = Math.min(resolution, Math.ceil((maxX - minX) / cell) + 5);
    const ny = Math.min(resolution, Math.ceil((maxY - minY) / cell) + 5);
    const nz = Math.min(resolution, Math.ceil((maxZ - minZ) / cell) + 5), gridCells = nx * ny * nz;
    // Six signed orientation bins keep opposite sides of thin sheets independent.
    const cx = Math.ceil(nx / 4), cy = Math.ceil(ny / 4), cz = Math.ceil(nz / 4), coarseCells = cx * cy * cz;
    const fineSlots = gridCells * 6, slots = fineSlots + coarseCells * 6;
    const areas = new Float32Array(slots), positions = new Float32Array(slots * 3);
    const directions = new Float32Array(slots * 3), colours = new Float32Array(slots * 3), twoSided = new Uint8Array(slots);
    const owners = new Int32Array(slots); owners.fill(-1);
    const head = new Int32Array(gridCells + coarseCells); head.fill(-1);
    const next = new Int32Array(slots); next.fill(-1);
    const indexAt = (x: number, y: number, z: number): number => {
      const ix = Math.floor((x - x0) / cell), iy = Math.floor((y - y0) / cell), iz = Math.floor((z - z0) / cell);
      return ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz ? -1 : (iz * ny + iy) * nx + ix;
    };
    let voxelSamples = 0, occupiedCells = 0;
    for (const [owner, entry] of entries.entries()) {
      const p = entry.world, base = entry.base, index = raw(entry.geometry).index;
      const interval = drawInterval(entry.geometry);
      for (let i = interval.start; i + 2 < interval.end; i += 3) {
        const a = (index ? index.array[i] : i) * 3, b = (index ? index.array[i + 1] : i + 1) * 3, c = (index ? index.array[i + 2] : i + 2) * 3;
        const abx = p[b] - p[a], aby = p[b + 1] - p[a + 1], abz = p[b + 2] - p[a + 2];
        const acx = p[c] - p[a], acy = p[c + 1] - p[a + 1], acz = p[c + 2] - p[a + 2];
        const cx = aby * acz - abz * acy, cy = abz * acx - abx * acz, cz = abx * acy - aby * acx;
        const twiceArea = Math.hypot(cx, cy, cz);
        if (twiceArea < 1e-20) {continue;}
        const normalX = cx / twiceArea, normalY = cy / twiceArea, normalZ = cz / twiceArea;
        const axis = Math.abs(normalX) >= Math.abs(normalY) && Math.abs(normalX) >= Math.abs(normalZ) ? 0 : Math.abs(normalY) >= Math.abs(normalZ) ? 1 : 2;
        const bin = axis * 2 + ([normalX, normalY, normalZ][axis] < 0 ? 1 : 0);
        const subdivisions = clamp(Math.ceil(Math.max(Math.hypot(abx, aby, abz), Math.hypot(acx, acy, acz),
          Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2])) / cell), 1, 48);
        const weight = twiceArea * 0.5 / (subdivisions * subdivisions);
        // Centroids of the N² sub-triangles integrate area without edge duplication.
        for (let u = 0; u < subdivisions; u += 1) {
          for (let v = 0; v < subdivisions - u; v += 1) {
            for (let triangle = 0; triangle < (u + v < subdivisions - 1 ? 2 : 1); triangle += 1) {
            const offset = triangle ? 2 / 3 : 1 / 3;
            const s = (u + offset) / subdivisions, t = (v + offset) / subdivisions, q = 1 - s - t;
            const x = p[a] + abx * s + acx * t, y = p[a + 1] + aby * s + acy * t, z = p[a + 2] + abz * s + acz * t;
            const id = indexAt(x, y, z);
            if (id < 0) {continue;}
            const slot = id * 6 + bin, j = slot * 3;
            if (!areas[slot]) {next[slot] = head[id]; head[id] = slot; owners[slot] = owner;}
            else if (owners[slot] !== owner) {owners[slot] = -2;}
            areas[slot] += weight; voxelSamples += 1;
            positions[j] += x * weight; positions[j + 1] += y * weight; positions[j + 2] += z * weight;
            directions[j] += normalX * weight; directions[j + 1] += normalY * weight; directions[j + 2] += normalZ * weight;
            colours[j] += (base[a] * q + base[b] * s + base[c] * t) * entry.albedo[0] * weight;
            colours[j + 1] += (base[a + 1] * q + base[b + 1] * s + base[c + 1] * t) * entry.albedo[1] * weight;
            colours[j + 2] += (base[a + 2] * q + base[b + 2] * s + base[c + 2] * t) * entry.albedo[2] * weight;
            if (entry.doubleSided) {twoSided[slot] = 1;}
            }
          }
        }
      }
    }
    let surfacePatches = 0;
    for (let i = 0; i < fineSlots; i += 1) {
      if (!areas[i]) {continue;}
      surfacePatches += 1;
      const j = i * 3, size = Math.hypot(directions[j], directions[j + 1], directions[j + 2]) || 1;
      for (let c = 0; c < 3; c += 1) {positions[j + c] /= areas[i]; colours[j + c] /= areas[i]; directions[j + c] /= size;}
      areas[i] = Math.min(areas[i], cell * cell * 3);
      const id = Math.floor(i / 6), x = id % nx, y = Math.floor(id / nx) % ny, z = Math.floor(id / (nx * ny));
      const coarse = (Math.floor(z / 4) * cy + Math.floor(y / 4)) * cx + Math.floor(x / 4);
      const slot = fineSlots + coarse * 6 + i % 6, offset = slot * 3;
      if (!areas[slot]) {next[slot] = head[gridCells + coarse]; head[gridCells + coarse] = slot;}
      areas[slot] += areas[i];
      for (let c = 0; c < 3; c += 1) {
        positions[offset + c] += positions[j + c] * areas[i];
        colours[offset + c] += colours[j + c] * areas[i];
        directions[offset + c] += directions[j + c] * areas[i];
      }
      if (twoSided[i]) {twoSided[slot] = 1;}
    }
    for (let i = fineSlots; i < slots; i += 1) {
      if (!areas[i]) {continue;}
      const j = i * 3, size = Math.hypot(directions[j], directions[j + 1], directions[j + 2]) || 1;
      for (let c = 0; c < 3; c += 1) {positions[j + c] /= areas[i]; colours[j + c] /= areas[i]; directions[j + c] /= size;}
      areas[i] = Math.min(areas[i], cell * cell * 48);
    }
    for (let i = 0; i < gridCells; i += 1) {if (head[i] >= 0) {occupiedCells += 1;}}
    const cache = new Map<number, V3>();
    const sky = readRgb(options.skyColor ?? 0xc1dae9), ground = readRgb(options.groundColor ?? 0xc7ac82);
    const skyRgb: V3 = [toLinear(sky.r), toLinear(sky.g), toLinear(sky.b)];
    const groundRgb: V3 = [toLinear(ground.r), toLinear(ground.g), toLinear(ground.b)];
    const groundY = options.groundY;
    let receiverVertices = 0, shadedSamples = 0, cacheHits = 0;
    const queryScale = entries.reduce((sum, e) => sum + (e.receiver ? e.world.length / 3 : 0), 0) > 20000 ? 1 : 2;
    const normalScale = queryScale === 1 ? 2 : 4, normalSide = normalScale * 2 + 1, normalKeys = normalSide * normalSide * normalSide;
    const neighbours = new Map<number, number[]>(), nearRadius2 = cell * cell * 4;
    const reach = Math.ceil(radius / (cell * 4)) + 1;
    const nearby = (id: number): number[] => {
      let list = neighbours.get(id);
      if (list) {return list;}
      list = [];
      const x = id % nx, y = Math.floor(id / nx) % ny, z = Math.floor(id / (nx * ny));
      const px = x0 + (x + 0.5) * cell, py = y0 + (y + 0.5) * cell, pz = z0 + (z + 0.5) * cell;
      const nearMargin2 = Math.pow(cell * (2 + 0.87), 2), farMargin2 = Math.pow(radius + cell * 0.87, 2);
      const outsideNear2 = Math.pow(cell * (1 - 0.87), 2);
      const collect = (slot: number, fine: boolean): void => {
        const j = slot * 3, dx = positions[j] - px, dy = positions[j + 1] - py, dz = positions[j + 2] - pz;
        const distance2 = dx * dx + dy * dy + dz * dz;
        if (fine ? distance2 <= nearMargin2 : distance2 <= farMargin2 && distance2 > outsideNear2) {list!.push(slot);}
      };
      for (let iz = Math.max(0, z - 2); iz <= Math.min(nz - 1, z + 2); iz += 1) {
        for (let iy = Math.max(0, y - 2); iy <= Math.min(ny - 1, y + 2); iy += 1) {
          for (let ix = Math.max(0, x - 2); ix <= Math.min(nx - 1, x + 2); ix += 1) {
            for (let slot = head[(iz * ny + iy) * nx + ix]; slot >= 0; slot = next[slot]) {collect(slot, true);}
          }
        }
      }
      const qx = Math.floor(x / 4), qy = Math.floor(y / 4), qz = Math.floor(z / 4);
      for (let iz = Math.max(0, qz - reach); iz <= Math.min(cz - 1, qz + reach); iz += 1) {
        for (let iy = Math.max(0, qy - reach); iy <= Math.min(cy - 1, qy + reach); iy += 1) {
          for (let ix = Math.max(0, qx - reach); ix <= Math.min(cx - 1, qx + reach); ix += 1) {
            for (let slot = head[gridCells + (iz * cy + iy) * cx + ix]; slot >= 0; slot = next[slot]) {collect(slot, false);}
          }
        }
      }
      neighbours.set(id, list); return list;
    };
    for (const [owner, entry] of entries.entries()) {
      if (!entry.receiver) {continue;}
      const p = entry.world, n = entry.normal, out = new Float32Array(entry.base.length);
      receiverVertices += p.length / 3;
      for (let i = 0; i < p.length; i += 3) {
        const qx = Math.round(n[i] * normalScale), qy = Math.round(n[i + 1] * normalScale), qz = Math.round(n[i + 2] * normalScale);
        const normalId = ((qx + normalScale) * normalSide + qy + normalScale) * normalSide + qz + normalScale;
        const fx = Math.round((p[i] - x0) / cell * queryScale), fy = Math.round((p[i + 1] - y0) / cell * queryScale), fz = Math.round((p[i + 2] - z0) / cell * queryScale);
        const key = (((fz * ny * queryScale + fy) * nx * queryScale + fx) * normalKeys + normalId) * entries.length + owner;
        let factor = cache.get(key);
        if (factor) {cacheHits += 1;} else {
          shadedSamples += 1;
          const normal: V3 = [n[i], n[i + 1], n[i + 2]];
          let occ = 0, red = 0, green = 0, blue = 0;
          for (const slot of nearby(indexAt(p[i], p[i + 1], p[i + 2]))) {
            const j = slot * 3, dx = positions[j] - p[i], dy = positions[j + 1] - p[i + 1], dz = positions[j + 2] - p[i + 2];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= radius * radius || (slot < fineSlots ? d2 > nearRadius2 : d2 <= cell * cell)) {continue;}
            const receive = dx * normal[0] + dy * normal[1] + dz * normal[2];
            const alignment = normal[0] * directions[j] + normal[1] * directions[j + 1] + normal[2] * directions[j + 2];
            // Flush contact belongs to another surface, never to the back
            // of this same thin solid. Keep real object-to-object contact AO.
            if (slot < fineSlots && owners[slot] >= 0 && owners[slot] !== owner && alignment < -0.75 &&
              Math.abs(receive) < cell * 0.10 && d2 < areas[slot] * 1.3) {
              const form = areas[slot] / (Math.PI * d2 + areas[slot]);
              occ += form;
              red += form * colours[j] * 0.55; green += form * colours[j + 1] * 0.55; blue += form * colours[j + 2] * 0.55;
              continue;
            }
            // A patch behind the receiving tangent plane cannot block its
            // outward hemisphere, including the back of a thin closed solid.
            if (receive <= cell * 0.015 || d2 < cell * cell * 0.0025) {continue;}
            // Shallow, same-facing thin patches must not stain their own sheet.
            if (twoSided[slot] && alignment > 0.85 && receive * receive < d2 * 0.09) {continue;}
            let emit = -(dx * directions[j] + dy * directions[j + 1] + dz * directions[j + 2]);
            if (twoSided[slot]) {emit = Math.abs(emit);}
            if (emit <= 0) {continue;}
            const falloff = 1 - d2 / (radius * radius);
            const blend = smoothstep(cell * cell, nearRadius2, d2);
            const form = receive * emit / d2 * areas[slot] / (Math.PI * d2 + areas[slot]) * falloff * falloff * (slot < fineSlots ? 1 - blend : blend);
            occ += form;
            // Hemisphere-lit diffuse patches: surface colour, orientation and energy.
            const energy = 0.55 + 0.45 * Math.max(0, directions[j + 1]);
            red += form * colours[j] * energy; green += form * colours[j + 1] * energy; blue += form * colours[j + 2] * energy;
          }
          if (groundY !== undefined && p[i + 1] >= groundY) {
            const d = p[i + 1] - groundY;
            const form = Math.max(0, -normal[1]) * Math.pow(Math.max(0, 1 - d / radius), 2);
            occ += form; red += form * groundRgb[0]; green += form * groundRgb[1]; blue += form * groundRgb[2];
          }
          const visibility = Math.exp(-2.5 * occ), shade = Math.max(0, 1 - aoStrength * (1 - visibility));
          const normalization = occ > 1e-6 ? (1 - visibility) / occ : 2.5;
          red *= normalization * 3; green *= normalization * 3; blue *= normalization * 3;
          const hemi = clamp((normal[1] + 1) * 0.5, 0, 1);
          factor = [
            shade * (1 + skyStrength * (lerp(groundRgb[0], skyRgb[0], hemi) - 1)) + bounceStrength * red,
            shade * (1 + skyStrength * (lerp(groundRgb[1], skyRgb[1], hemi) - 1)) + bounceStrength * green,
            shade * (1 + skyStrength * (lerp(groundRgb[2], skyRgb[2], hemi) - 1)) + bounceStrength * blue,
          ];
          cache.set(key, factor);
        }
        out[i] = entry.base[i] * factor[0]; out[i + 1] = entry.base[i + 1] * factor[1]; out[i + 2] = entry.base[i + 2] * factor[2];
      }
      // Two local passes remove grid noise without mixing across sharp normals,
      // seams with different base colour, or unrelated nearby meshes.
      const indices = raw(entry.geometry).index?.array, count = indices?.length ?? out.length / 3;
      let factors = new Float32Array(out.length);
      for (let i = 0; i < out.length; i += 1) {factors[i] = entry.base[i] > 1e-6 ? out[i] / entry.base[i] : 1;}
      for (let pass = 0; pass < 2; pass += 1) {
        const sums = new Float32Array(factors.length), weights = new Float32Array(factors.length / 3);
        for (let i = 0; i < count; i += 3) {
          for (let edge = 0; edge < 3; edge += 1) {
            const a = indices ? indices[i + edge] : i + edge, b = indices ? indices[i + (edge + 1) % 3] : i + (edge + 1) % 3;
            const ai = a * 3, bi = b * 3;
            if (n[ai] * n[bi] + n[ai + 1] * n[bi + 1] + n[ai + 2] * n[bi + 2] < 0.85) {continue;}
            const dx = p[ai] - p[bi], dy = p[ai + 1] - p[bi + 1], dz = p[ai + 2] - p[bi + 2];
            if (dx * dx + dy * dy + dz * dz > cell * cell * 6.25) {continue;}
            weights[a] += 1; weights[b] += 1;
            for (let c = 0; c < 3; c += 1) {sums[ai + c] += factors[bi + c]; sums[bi + c] += factors[ai + c];}
          }
        }
        for (let i = 0; i < factors.length; i += 1) {
          const w = weights[Math.floor(i / 3)];
          if (w) {factors[i] = factors[i] * 0.6 + sums[i] / w * 0.4;}
        }
      }
      for (let i = 0; i < out.length; i += 1) {out[i] = entry.base[i] * factors[i];}
      entry.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
      if (raw(entry.geometry).attributes.kitMutableLight) {
        entry.geometry.setAttribute('kitMutableLight', new THREE.BufferAttribute(new Float32Array(factors), 3));
      }
    }
    return {milliseconds: clock() - start, receiverVertices, shadedSamples, cacheHits, occupiedCells, gridCells, voxelSamples,
      instanceReceiversSkipped, addedVertices, refinementMilliseconds, surfacePatches};
  };

  const attachBakedLight = createBakedLightRestorer(THREE);

  /**
   * Static diffuse path bake. No Three import, runtime rays, render targets or lightmap textures.
   * Bake BEFORE merging; move/rotate the whole asset only with the same lighting frame.
   * Animated/deforming parts should keep the ordinary vertex-light or real-time path.
   */
  const bakeOfflineLight = (root: AGameThree.Object3D, options: OfflineLightOptions = {}): OfflineLightResult => {
    const clock = (): number => (globalThis as unknown as {performance?: {now(): number}}).performance?.now() ?? Date.now();
    const start = clock(), samples = clamp(Math.round(options.samples ?? 128), 8, 512);
    const bounces = clamp(Math.round(options.bounces ?? 2), 0, 3);
    const refined = bakeVertexLight(root, {ao: 0, bounce: 0, sky: 0, resolution: 64,
      maxEdge: options.maxEdge, maxExtraVertices: options.maxExtraVertices ?? 6000});
    type Entry = {object: AGameThree.Mesh; p: Float32Array; n: Float32Array; color: Float32Array;
      tint: V3; metalness: number; double: boolean; receiver: boolean};
    const entries: Entry[] = [];
    let skippedMeshes = 0, instanceReceiversSkipped = 0, extent = 0;
    const low: V3 = [Infinity, Infinity, Infinity], high: V3 = [-Infinity, -Infinity, -Infinity];
    root.updateMatrixWorld(true);
    root.traverse(node => {
      const o = node as AGameThree.Mesh & {isMesh?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean};
      if (!o.isMesh) {return;}
      const m = o.material as InternalPbrMaterial;
      let attrs = o.geometry && raw(o.geometry).attributes;
      let visible = o.visible, parent = o.parent;
      while (parent) {visible = visible && parent.visible; parent = parent.parent;}
      const interval = o.geometry ? drawInterval(o.geometry) : {start: 0, end: 0};
      if (!visible || interval.end - interval.start < 3 || !attrs?.position || !attrs.normal || Array.isArray(o.material) ||
        !m.isMeshStandardMaterial || m.transparent || (m.opacity ?? 1) < 0.98 || (m.transmission ?? 0) > 0 || o.isSkinnedMesh ||
        Object.values((o.geometry as RawGeometry & {morphAttributes?: Record<string, unknown[]>}).morphAttributes ?? {}).some(a => a.length)) {
        skippedMeshes += 1; return;
      }
      if (!o.isInstancedMesh && (o.geometry as AGameThree.BufferGeometry & {parameters?: unknown}).parameters) {
        // Parametric geometries serialize their constructor parameters, losing
        // edits and custom attributes. A plain copy serializes the actual buffers.
        const source = o.geometry;
        o.geometry = (new THREE.BufferGeometry() as AGameThree.BufferGeometry & {
          copy(source: AGameThree.BufferGeometry): AGameThree.BufferGeometry;
        }).copy(source);
        const base = vertexLightBase.get(source);
        if (base) {vertexLightBase.set(o.geometry, base);}
        const binding = mutableGeometries.get(source);
        if (binding) {mutableGeometries.set(o.geometry, binding);}
        if (vertexLightRefined.has(source)) {vertexLightRefined.add(o.geometry);}
        attrs = raw(o.geometry).attributes;
      }
      const instances = o.isInstancedMesh ? (o as AGameThree.InstancedMesh).count : 1;
      if (o.isInstancedMesh) {instanceReceiversSkipped += instances;}
      for (let instance = 0; instance < instances; instance += 1) {
        const matrix = o.matrixWorld.clone(), tint: V3 = [m.color?.r ?? 1, m.color?.g ?? 1, m.color?.b ?? 1];
        if (o.isInstancedMesh) {
          const local = new THREE.Matrix4(); (o as AGameThree.InstancedMesh).getMatrixAt(instance, local); matrix.multiply(local);
          if ((o as unknown as {instanceColor?: unknown}).instanceColor) {
            const c = new THREE.Color(); (o as AGameThree.InstancedMesh).getColorAt(instance, c);
            tint[0] *= c.r; tint[1] *= c.g; tint[2] *= c.b;
          }
        }
        const p = new Float32Array(attrs.position.count * 3), n = new Float32Array(p.length);
        const nm = new THREE.Matrix3().getNormalMatrix(matrix), v = new THREE.Vector3();
        for (let i = 0; i < p.length; i += 3) {
          v.set(attrs.position.array[i], attrs.position.array[i + 1], attrs.position.array[i + 2]).applyMatrix4(matrix);
          p.set([v.x, v.y, v.z], i);
          for (let j = 0; j < 3; j += 1) {low[j] = Math.min(low[j], p[i + j]); high[j] = Math.max(high[j], p[i + j]);}
          v.set(attrs.normal.array[i], attrs.normal.array[i + 1], attrs.normal.array[i + 2]).applyNormalMatrix(nm);
          n.set([v.x, v.y, v.z], i);
        }
        const color = vertexLightBase.get(o.geometry) ?? readVertexColors(o.geometry);
        const receiver = !o.isInstancedMesh && m.side !== THREE.DoubleSide && !dynamicBoundary(o);
        if (!o.isInstancedMesh && !receiver) {skippedMeshes += 1;}
        entries.push({object: o, p, n, color, tint, metalness: m.metalness ?? 0, double: m.side === THREE.DoubleSide, receiver});
      }
    });
    extent = Math.max(...high.map((v, i) => v - low[i]), 1e-3);
    const epsilon = Math.max(1e-6, extent * 1e-5);
    type Triangle = {entry: Entry; a: number; b: number; c: number; min: V3; max: V3; centre: V3; normal: V3};
    const triangles: Triangle[] = [];
    for (const entry of entries) {
      const p = entry.p, index = raw(entry.object.geometry).index, interval = drawInterval(entry.object.geometry);
      for (let i = interval.start; i + 2 < interval.end; i += 3) {
        const a = (index ? index.array[i] : i) * 3, b = (index ? index.array[i + 1] : i + 1) * 3, c = (index ? index.array[i + 2] : i + 2) * 3;
        const ab: V3 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
        const ac: V3 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], normal = cross(ab, ac);
        if (length(normal) < 1e-16) {continue;}
        const min: V3 = [0, 0, 0], max: V3 = [0, 0, 0], centre: V3 = [0, 0, 0];
        for (let j = 0; j < 3; j += 1) {
          min[j] = Math.min(p[a + j], p[b + j], p[c + j]); max[j] = Math.max(p[a + j], p[b + j], p[c + j]);
          centre[j] = (p[a + j] + p[b + j] + p[c + j]) / 3;
        }
        triangles.push({entry, a, b, c, min, max, centre, normal: normalize(normal)});
      }
    }
    type Node = {min: V3; max: V3; start: number; end: number; left: number; right: number};
    const nodes: Node[] = [];
    const build = (start: number, end: number): number => {
      const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
      for (let i = start; i < end; i += 1) {
        for (let j = 0; j < 3; j += 1) {min[j] = Math.min(min[j], triangles[i].min[j]); max[j] = Math.max(max[j], triangles[i].max[j]);}
      }
      const id = nodes.length, node: Node = {min, max, start, end, left: -1, right: -1}; nodes.push(node);
      if (end - start > 8) {
        const span = max.map((v, j) => v - min[j]), axis = span.indexOf(Math.max(...span));
        const sorted = triangles.slice(start, end).sort((a, b) => a.centre[axis] - b.centre[axis]);
        for (let i = start; i < end; i += 1) {triangles[i] = sorted[i - start];}
        const mid = (start + end) >> 1; node.left = build(start, mid); node.right = build(mid, end);
      }
      return id;
    };
    if (triangles.length) {build(0, triangles.length);}
    type Hit = {distance: number; triangle: Triangle | null; u: number; v: number};
    let rays = 0;
    const trace = (origin: P3, direction: P3, limit = Infinity): Hit | null => {
      rays += 1;
      let nearest = limit, result: Hit | null = null;
      if (options.groundY !== undefined && direction[1] < -1e-9) {
        const d = (options.groundY - origin[1]) / direction[1];
        if (d > epsilon && d < nearest) {nearest = d; result = {distance: d, triangle: null, u: 0, v: 0};}
      }
      const inverse: V3 = [1 / direction[0], 1 / direction[1], 1 / direction[2]], stack = nodes.length ? [0] : [];
      while (stack.length) {
        const node = nodes[stack.pop()!]; let near = 0, far = nearest;
        for (let j = 0; j < 3; j += 1) {
          if (Math.abs(direction[j]) < 1e-12) {
            if (origin[j] < node.min[j] - epsilon || origin[j] > node.max[j] + epsilon) {far = -1; break;}
          } else {
            const a = (node.min[j] - origin[j]) * inverse[j], b = (node.max[j] - origin[j]) * inverse[j];
            near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
          }
        }
        if (far < near) {continue;}
        if (node.left >= 0) {stack.push(node.right, node.left); continue;}
        for (let i = node.start; i < node.end; i += 1) {
          const t = triangles[i], p = t.entry.p;
          const ab: V3 = [p[t.b] - p[t.a], p[t.b + 1] - p[t.a + 1], p[t.b + 2] - p[t.a + 2]];
          const ac: V3 = [p[t.c] - p[t.a], p[t.c + 1] - p[t.a + 1], p[t.c + 2] - p[t.a + 2]];
          const h = cross(direction, ac), determinant = dot(ab, h);
          if (Math.abs(determinant) < 1e-12) {continue;}
          // Block both sides; use the face orientation for reflected radiance below.
          const q: V3 = [origin[0] - p[t.a], origin[1] - p[t.a + 1], origin[2] - p[t.a + 2]];
          const u = dot(q, h) / determinant;
          if (u < -1e-7 || u > 1.0000001) {continue;}
          const r = cross(q, ab), v = dot(direction, r) / determinant;
          if (v < -1e-7 || u + v > 1.0000001) {continue;}
          const d = dot(ac, r) / determinant;
          if (d > epsilon && d < nearest) {nearest = d; result = {distance: d, triangle: t, u, v};}
        }
      }
      return result;
    };
    const linearColor = (c: ColorInput): V3 => {const v = readRgb(c); return [toLinear(v.r), toLinear(v.g), toLinear(v.b)];};
    const sky = linearColor(options.skyColor ?? 0xe5f1ff), ground = linearColor(options.groundColor ?? 0x9c8266);
    const groundAlbedo = linearColor(options.groundAlbedo ?? 0xe6e3dc);
    const skyIntensity = options.skyIntensity ?? 1.3, ambient = options.ambient ?? 0.18;
    const environment = (direction: P3): V3 => {
      const f = 0.5 + direction[1] * 0.5;
      return sky.map((v, j) => (lerp(ground[j], v, f) * skyIntensity + ambient) / Math.PI) as V3;
    };
    const lights = (options.lights ?? [
      {direction: [-3.5, 7, 5.5], color: 0xfff2db, intensity: 3.8, angularRadius: 0.10},
      {direction: [4, 4, -3], color: 0xc9e6ff, intensity: 2, angularRadius: 0.06},
    ]).map(l => ({...l, direction: normalize(l.direction), rgb: linearColor(l.color ?? WHITE)}));
    const random = seeded(options.seed ?? 1927), lightSamples = clamp(Math.round(options.lightSamples ?? 24), 1, 64);
    const basis = (n: P3): [V3, V3] => {
      const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)); return [u, cross(n, u)];
    };
    const hemisphere = (n: P3, u: number, v: number): V3 => {
      const [t, b] = basis(n), r = Math.sqrt(u), a = TAU * v, z = Math.sqrt(1 - u);
      return [t[0] * r * Math.cos(a) + b[0] * r * Math.sin(a) + n[0] * z,
        t[1] * r * Math.cos(a) + b[1] * r * Math.sin(a) + n[1] * z,
        t[2] * r * Math.cos(a) + b[2] * r * Math.sin(a) + n[2] * z];
    };
    const direct = (p: P3, n: P3, count: number): V3 => {
      const rgb: V3 = [0, 0, 0];
      for (let l = 0; l < lights.length; l += 1) {
        const light = lights[l], [u, v] = basis(light.direction);
        for (let i = 0; i < count; i += 1) {
          const r = Math.sqrt((i + 0.5) / count) * (light.angularRadius ?? 0), a = i * 2.3999632297;
          const d = normalize(light.direction.map((x, j) => x + r * (Math.cos(a) * u[j] + Math.sin(a) * v[j])) as V3);
          const cosine = Math.max(0, dot(n, d));
          if (!cosine) {continue;}
          if (!trace(p, d)) {
            for (let j = 0; j < 3; j += 1) {rgb[j] += cosine * light.intensity * light.rgb[j] / (Math.PI * count);}
          }
        }
      }
      return rgb;
    };
    const atHit = (hit: Hit, origin: P3, direction: P3): {p: V3; n: V3; albedo: V3} => {
      let n: V3 = [0, 1, 0], albedo: V3 = [...groundAlbedo];
      if (hit.triangle) {
        const t = hit.triangle, e = t.entry, w = 1 - hit.u - hit.v;
        n = normalize([0, 1, 2].map(j => e.n[t.a + j] * w + e.n[t.b + j] * hit.u + e.n[t.c + j] * hit.v) as V3, t.normal);
        if (dot(n, direction) > 0) {n = [-n[0], -n[1], -n[2]];}
        albedo = [0, 1, 2].map(j => clamp((e.color[t.a + j] * w + e.color[t.b + j] * hit.u + e.color[t.c + j] * hit.v) *
          e.tint[j] * (1 - e.metalness) * 0.92, 0, 0.95)) as V3;
      }
      return {p: addScaled(addScaled(origin, direction, hit.distance), n, epsilon * 2), n, albedo};
    };
    const cache = new Map<string, number[]>(); let receiverVertices = 0, cacheHits = 0;
    for (const e of entries) {
      if (!e.receiver) {continue;}
      const count = e.p.length / 3, out = new Float32Array(count * 4);
      receiverVertices += count;
      for (let i = 0; i < count; i += 1) {
        const p: V3 = [e.p[i * 3], e.p[i * 3 + 1], e.p[i * 3 + 2]], n: V3 = [e.n[i * 3], e.n[i * 3 + 1], e.n[i * 3 + 2]];
        const key = [...p.map(x => Math.round(x / epsilon)), ...n.map(x => Math.round(x * 10000))].join(':');
        let value = cache.get(key);
        if (value) {cacheHits += 1;} else {
          const origin = addScaled(p, n, epsilon * 2), rgb = direct(origin, n, lightSamples); let open = 0;
          const rotation = random();
          for (let s = 0; s < samples; s += 1) {
            let d = hemisphere(n, (s + 0.5) / samples, (s * 0.61803398875 + rotation) % 1);
            let o: V3 = origin, throughput: V3 = [1, 1, 1], hit = trace(o, d);
            if (!hit) {open += 1;}
            for (let bounce = 0; ; bounce += 1) {
              if (!hit) {
                const env = environment(d);
                for (let j = 0; j < 3; j += 1) {rgb[j] += throughput[j] * env[j] / samples;}
                break;
              }
              if (bounce >= bounces) {break;}
              const surface = atHit(hit, o, d);
              for (let j = 0; j < 3; j += 1) {throughput[j] *= surface.albedo[j];}
              if (Math.max(...throughput) < 0.005) {break;}
              const incoming = direct(surface.p, surface.n, 1);
              for (let j = 0; j < 3; j += 1) {rgb[j] += throughput[j] * incoming[j] / samples;}
              o = surface.p; d = hemisphere(surface.n, random(), random()); hit = trace(o, d);
            }
          }
          value = [...rgb, open / samples]; cache.set(key, value);
        }
        out.set(value, i * 4);
      }
      e.object.geometry.setAttribute('bakedLight', new THREE.BufferAttribute(out, 4));
    }
    attachBakedLight(root);
    return {milliseconds: clock() - start, rays, triangles: triangles.length, bvhNodes: nodes.length,
      receiverVertices, uniqueVertices: cache.size, cacheHits, addedVertices: refined.addedVertices,
      skippedMeshes, instanceReceiversSkipped, samples, bounces};
  };

  type RenderHooks = {onBeforeRender?: unknown; onAfterRender?: unknown; onBeforeShadow?: unknown; onAfterShadow?: unknown};
  const defaultHooks = THREE.Object3D.prototype as unknown as RenderHooks;
  const hasRenderHooks = (object: AGameThree.Object3D): boolean =>
    (['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'] as const).some(key => {
      const hook = (object as AGameThree.Object3D & RenderHooks)[key];
      return typeof hook === 'function' && hook !== defaultHooks[key];
    });
  const hierarchyBarrier = (object: AGameThree.Object3D): boolean => {
    const o = object as AGameThree.Object3D & {userData?: Record<string, unknown>; layers?: {mask: number}; renderOrder?: number; matrixAutoUpdate?: boolean};
    return Boolean(mutableMeshes.has(object) || o.name || !o.visible || o.renderOrder || (o.layers && o.layers.mask !== 1) ||
      Object.keys(o.userData ?? {}).length || o.matrixAutoUpdate === false || hasRenderHooks(o));
  };
  const hasShear = (matrix: AGameThree.Matrix4): boolean => {
    const e = matrix.elements;
    const xx = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    const yy = e[4] * e[4] + e[5] * e[5] + e[6] * e[6];
    const zz = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
    return Math.abs(e[0] * e[4] + e[1] * e[5] + e[2] * e[6]) > Math.sqrt(xx * yy) * 1e-10 ||
      Math.abs(e[0] * e[8] + e[1] * e[9] + e[2] * e[10]) > Math.sqrt(xx * zz) * 1e-10 ||
      Math.abs(e[4] * e[8] + e[5] * e[9] + e[6] * e[10]) > Math.sqrt(yy * zz) * 1e-10;
  };

  const finishKey = (material: InternalPbrMaterial): string | undefined => {
    const m = material as InternalPbrMaterial & Record<string, unknown>;
    const defaults = THREE.MeshStandardMaterial.prototype as unknown as InternalPbrMaterial;
    if (!m.isMeshStandardMaterial || !m.clone || Object.keys(m.userData ?? {}).length ||
      m.onBeforeCompile !== defaults.onBeforeCompile || m.customProgramCacheKey !== defaults.customProgramCacheKey ||
      Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ||
      m._listeners) {return undefined;}
    const valueKey = (value: unknown): unknown => {
      if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'string') {return value ?? null;}
      if (typeof value === 'number' && Number.isFinite(value)) {return value;}
      if (value === Infinity || value === -Infinity) {return ['number', String(value)];}
      if (value && typeof value === 'object') {
        const v = value as Record<string, unknown>;
        if (v.isTexture) {throw new Error('texture');}
        if (v.isColor) {return ['color', ...[v.r, v.g, v.b].map(valueKey)];}
        if (v.isVector2) {return ['vec2', ...[v.x, v.y].map(valueKey)];}
        if (v.isVector3) {return ['vec3', ...[v.x, v.y, v.z].map(valueKey)];}
        if (v.isEuler) {return ['euler', ...[v.x, v.y, v.z, v.order].map(valueKey)];}
        if (Array.isArray(value)) {return value.map(valueKey);}
        if (Object.getPrototypeOf(value) === Object.prototype) {
          return Object.keys(v).sort().map(key => [key, valueKey(v[key])]);
        }
      }
      throw new Error('unsupported finish');
    };
    try {
      return JSON.stringify(Object.keys(m).sort().filter(key => !['id', 'uuid', 'name', 'color', 'version'].includes(key))
        .map(key => [key, valueKey(m[key])]));
    } catch {return undefined;}
  };

  /** Merge compatible static meshes; byFinish explicitly freezes tint into vertex colour. */
  const mergeStatic = (group: AGameThree.Object3D, options: StaticOptions = {}): void => {
    if (dynamicBoundary(group)) {return;}
    const buckets = new Map<unknown, {
      material: AGameThree.MeshCompatibleMaterial;
      meshes: AGameThree.Mesh[];
      castShadow: boolean;
      receiveShadow: boolean;
      tint: boolean;
    }>();
    for (const child of [...group.children]) {
      const candidate = child as AGameThree.Mesh & {
        isMesh?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean;
        userData?: Record<string, unknown>; renderOrder?: number; layers?: {mask: number};
      };
      const rawMat = candidate.material as unknown as InternalPbrMaterial;
      if (
        !candidate.isMesh ||
        candidate.isSprite ||
        candidate.isInstancedMesh ||
        candidate.isSkinnedMesh ||
        hierarchyBarrier(candidate) ||
        candidate.children.length > 0 ||
        !candidate.geometry ||
        Array.isArray(candidate.material) ||
        (candidate.material as {isSpriteMaterial?: boolean})?.isSpriteMaterial
      ) {
        continue;
      }
      const geometry = raw(candidate.geometry);
      const morph = (geometry as RawGeometry & {morphAttributes?: Record<string, unknown[]>}).morphAttributes;
      const drawRange = (geometry as RawGeometry & {drawRange?: {start: number; count: number}}).drawRange;
      // The low-level merger handles only these float attributes. Leave richer geometry intact.
      if (
        rawMat.transparent || (rawMat.transmission ?? 0) > 0 ||
        (drawRange && (drawRange.start !== 0 || Number.isFinite(drawRange.count))) ||
        Object.values(morph ?? {}).some(attributes => attributes.length > 0) ||
        Object.entries(geometry.attributes).some(([key, attribute]) =>
          !['position', 'normal', 'uv', 'color', 'bakedLight'].includes(key) ||
          !(attribute?.array instanceof Float32Array) ||
          attribute.itemSize !== (key === 'uv' ? 2 : key === 'bakedLight' ? 4 : 3))
      ) {continue;}
      candidate.updateMatrix();
      if (candidate.matrix.determinant() <= 0) {continue;}
      const finish = options.byFinish ? finishKey(rawMat) : undefined;
      const bucketKey = finish === undefined ? candidate.material : `${finish}:${Boolean(candidate.castShadow)}:${Boolean(candidate.receiveShadow)}:${Boolean(geometry.attributes.bakedLight)}`;
      let bucket = buckets.get(bucketKey);
      if (!bucket) {
        bucket = {
          material: candidate.material as AGameThree.MeshCompatibleMaterial,
          meshes: [],
          castShadow: Boolean(candidate.castShadow),
          receiveShadow: Boolean(candidate.receiveShadow),
          tint: finish !== undefined,
        };
        buckets.set(bucketKey, bucket);
      }
      if (bucket.castShadow !== Boolean(candidate.castShadow) || bucket.receiveShadow !== Boolean(candidate.receiveShadow)) {continue;}
      if (bucket.meshes.length && Boolean(raw(bucket.meshes[0].geometry).attributes.bakedLight) !== Boolean(geometry.attributes.bakedLight)) {continue;}
      bucket.meshes.push(candidate);
    }
    for (const [, bucket] of buckets) {
      if (bucket.meshes.length < 2) {continue;}
      const geos = bucket.meshes.map(item => {
        item.updateMatrix();
        const cloned = ensureColor(item.geometry.clone());
        if (bucket.tint) {
          const attrs = raw(cloned).attributes, color = attrs.color!, tint = (item.material as InternalPbrMaterial).color;
          if ((item.material as InternalPbrMaterial).vertexColors !== true) {(color.array as Float32Array).fill(1);}
          for (let i = 0; i < color.array.length; i += 3) {
            color.array[i] *= tint?.r ?? 1; color.array[i + 1] *= tint?.g ?? 1; color.array[i + 2] *= tint?.b ?? 1;
          }
          markColorSource(cloned, undefined, true);
        }
        // The bucket's material already carries the base colour.
        cloned.userData = {...colorData(cloned)};
        delete colorData(cloned).kitBaseColor;
        cloned.applyMatrix4(item.matrix);
        return cloned;
      });
      let material = bucket.material;
      if (bucket.tint) {
        material = (bucket.material as InternalPbrMaterial).clone!();
        const prepared = material as InternalPbrMaterial;
        prepared.color?.setHex?.(WHITE); prepared.vertexColors = true;
      }
      const combined = new THREE.Mesh(merge(geos, true), material);
      combined.castShadow = bucket.castShadow;
      combined.receiveShadow = bucket.receiveShadow;
      for (const item of bucket.meshes) {
        group.remove(item);
      }
      group.add(combined);
    }
  };

  /** Opt-in static preparation; named pivots, instances, transparency and custom data are barriers. */
  const optimizeStatic = (root: AGameThree.Object3D, options: StaticOptions = {}): {meshesBefore: number; meshesAfter: number; bytesSaved: number} => {
    root.traverse(node => {if ((node as AGameThree.Mesh).isMesh) {bindMutableColor(node as AGameThree.Mesh);}});
    const meshesBefore = stats(root).meshes; let bytesSaved = 0;
    const flatten = (group: AGameThree.Object3D): void => {
      if (dynamicBoundary(group)) {return;}
      for (const child of [...group.children]) {
        const g = child as AGameThree.Object3D & {isGroup?: boolean; userData?: Record<string, unknown>; layers?: {mask: number}; renderOrder?: number};
        if (!g.isGroup || hierarchyBarrier(g)) {continue;}
        flatten(g); g.updateMatrix();
        if (g.matrix.determinant() <= 0 || g.children.some(c => {
          if (hierarchyBarrier(c)) {return true;}
          c.updateMatrix();
          const local = g.matrix.clone().multiply(c.matrix);
          // Object3D.applyMatrix4 decomposes into TRS. Shear cannot survive
          // that decomposition, so keep the group that expresses it exactly.
          return local.determinant() <= 0 || hasShear(local);
        })) {continue;}
        for (const item of [...g.children]) {
          item.updateMatrix();
          const local = g.matrix.clone().multiply(item.matrix);
          (item as AGameThree.Object3D & {applyMatrix4(matrix: AGameThree.Matrix4): unknown}).applyMatrix4(g.matrix);
          // applyMatrix4 composes local transforms; matrix is recomputed by Three.
          item.matrix.copy(local); group.add(item);
        }
        group.remove(g);
      }
      mergeStatic(group, options);
    };
    flatten(root);
    const compact = new Map<AGameThree.BufferGeometry, AGameThree.BufferGeometry>();
    root.traverse(node => {
      const o = node as AGameThree.Mesh & {isMesh?: boolean; isSkinnedMesh?: boolean};
      if (o.isMesh) {bindMutableColor(o);}
      if (!o.isMesh || !o.geometry || o.isSkinnedMesh || mutableMeshes.has(o) || dynamicBoundary(o)) {return;}
      const source = o.geometry, cached = compact.get(source);
      if (cached) {o.geometry = cached; return;}
      const g = raw(source), attrs = Object.entries(g.attributes);
      const rich = g as RawGeometry & {morphAttributes?: Record<string, unknown[]>; drawRange?: {start: number; count: number}};
      if (!g.attributes.position || Object.values(rich.morphAttributes ?? {}).some(a => a.length) ||
        (rich.drawRange && (rich.drawRange.start !== 0 || Number.isFinite(rich.drawRange.count))) ||
        attrs.some(([, a]) => !a || a.count !== g.attributes.position!.count ||
          !(a.array instanceof Float32Array) || (a as RawAttribute & {normalized?: boolean}).normalized)) {return;}
      const count = g.attributes.position.count, mapping = new Uint32Array(count);
      const representatives = new Uint32Array(count), next = new Int32Array(count);
      const buckets = new Map<number, number>(); let unique = 0;
      // Hash full float bit patterns without per-vertex strings. Every hash
      // collision is checked against all attributes, so seams remain exact.
      const bits = attrs.map(([, a]) => new Uint32Array(a!.array.buffer, a!.array.byteOffset, a!.array.length));
      for (let i = 0; i < count; i += 1) {
        let hash = 2166136261;
        for (let j = 0; j < attrs.length; j += 1) {
          const size = attrs[j][1]!.itemSize;
          for (let c = 0; c < size; c += 1) {hash = Math.imul(hash ^ bits[j][i * size + c], 16777619);}
        }
        let id = buckets.get(hash);
        while (id !== undefined && id >= 0) {
          const reference = representatives[id]; let equal = true;
          for (let j = 0; j < attrs.length && equal; j += 1) {
            const size = attrs[j][1]!.itemSize;
            for (let c = 0; c < size; c += 1) {
              if (bits[j][i * size + c] !== bits[j][reference * size + c]) {equal = false; break;}
            }
          }
          if (equal) {break;}
          id = next[id];
        }
        if (id === undefined || id < 0) {
          id = unique++; representatives[id] = i;
          next[id] = buckets.get(hash) ?? -1; buckets.set(hash, id);
        }
        mapping[i] = id;
      }
      const indexCount = g.index?.count ?? count;
      const before = attrs.reduce((sum, [, a]) => sum + a!.array.byteLength, g.index?.array.byteLength ?? 0);
      const after = attrs.reduce((sum, [, a]) => sum + unique * a!.itemSize * 4, indexCount * (unique > 65535 ? 4 : 2));
      const parametric = Boolean((source as AGameThree.BufferGeometry & {parameters?: unknown}).parameters);
      if (after >= before && !parametric) {compact.set(source, source); return;}
      const result = (new THREE.BufferGeometry() as AGameThree.BufferGeometry & {
        copy(source: AGameThree.BufferGeometry): AGameThree.BufferGeometry;
      }).copy(source);
      if (after >= before) {compact.set(source, result); o.geometry = result; return;}
      attrs.forEach(([key, a], j) => {
        const values = new Float32Array(unique * a!.itemSize), targetBits = new Uint32Array(values.buffer);
        for (let i = 0; i < unique; i += 1) for (let c = 0; c < a!.itemSize; c += 1) {
          targetBits[i * a!.itemSize + c] = bits[j][representatives[i] * a!.itemSize + c];
        }
        result.setAttribute(key, new THREE.BufferAttribute(values, a!.itemSize));
      });
      const index = new Array<number>(indexCount);
      for (let i = 0; i < indexCount; i += 1) {index[i] = mapping[g.index ? g.index.array[i] : i];}
      result.setIndex(index); result.computeBoundingSphere();
      compact.set(source, result); o.geometry = result; bytesSaved += before - after;
    });
    return {meshesBefore, meshesAfter: stats(root).meshes, bytesSaved};
  };

  /** A unit-height tapered cylinder along Y, centred on the origin. Drive it with `alignBetween`. */
  const segment = (radiusBottom: number, radiusTop = radiusBottom, sides = 10): AGameThree.BufferGeometry =>
    revolve([[radiusBottom, -0.5], [radiusTop, 0.5]], {smooth: false, sides});

  /**
   * Stretches a `segment` mesh (or anything built along unit Y) from one point to another. Call it
   * every frame for limbs, spokes, cables and struts whose ends move.
   */
  const alignBetween = (object: AGameThree.Object3D, from: P3, to: P3): void => {
    if (!Number.isFinite(from[0]) || !Number.isFinite(from[1]) || !Number.isFinite(from[2]) ||
      !Number.isFinite(to[0]) || !Number.isFinite(to[1]) || !Number.isFinite(to[2])) {
      throw new Error('shape-kit: alignBetween requires finite endpoints.');
    }
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const span = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(span)) {throw new Error('shape-kit: alignBetween requires a finite span.');}
    // Keep ordinary midpoint rounding unchanged; use halves only when adding
    // finite, same-sign coordinates would overflow.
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

  /**
   * An arm or leg: two tapered segments with a ball at the joint so the bend never shows a gap.
   * Add `group` once, then call `pose` every frame with world-space points in the parent's space.
   */
  const limb = (
    material: Disposable,
    options: {upper: number; lower: number; radii: readonly [number, number, number]; sides?: number},
  ) => {
    const [rootRadius, jointRadius, endRadius] = options.radii;
    const sides = options.sides ?? 12;
    const upper = mesh(segment(rootRadius, jointRadius, sides), material);
    const lower = mesh(segment(jointRadius, endRadius, sides), material);
    const joint = mesh(blob({size: [jointRadius * 2, jointRadius * 2, jointRadius * 2], segments: 10, sides}), material);
    const group = new THREE.Group();
    group.add(upper, lower, joint);
    // A limb owns live pose references. Preserve them even when the caller
    // optimizes this group directly or uses a different kit for preparation.
    for (const node of [group, upper, lower, joint]) {
      (node as AGameThree.Object3D & {userData: Record<string, unknown>}).userData.shapeKitDynamic = true;
    }
    return {
      group,
      pose: (root: P3, target: P3, bendToward: P3): {joint: P3; end: P3} => {
        const solved = solveTwoBone(root, target, options.upper, options.lower, bendToward);
        alignBetween(upper, root, solved.joint);
        alignBetween(lower, solved.joint, solved.end);
        joint.position.set(solved.joint[0], solved.joint[1], solved.joint[2]);
        return solved;
      },
    };
  };

  const looks = {
    matte: (color: ColorInput, options: LookOptions = {}): AGameThree.MeshStandardMaterial =>
      new THREE.MeshPhysicalMaterial(materialParameters(color, options, {
        roughness: 0.82, metalness: 0, clearcoat: 0, clearcoatRoughness: 0.85, specularIntensity: 0.10, envMapIntensity: 0.15,
      })),
    soft: (color: ColorInput, options: LookOptions = {}): AGameThree.MeshStandardMaterial =>
      new THREE.MeshPhysicalMaterial(materialParameters(color, options, {
        roughness: 0.50, metalness: 0, sheen: 0.18, sheenRoughness: 0.62, sheenColor: toHex(shadeColor(color, 0.12)), clearcoat: 0.08, clearcoatRoughness: 0.45, specularIntensity: 0.32, envMapIntensity: 0.40,
      })),
    glossy: (color: ColorInput, options: LookOptions = {}): AGameThree.MeshStandardMaterial =>
      new THREE.MeshPhysicalMaterial(materialParameters(color, options, {
        roughness: 0.18, metalness: 0.02, clearcoat: (options.metalness ?? 0.02) >= 0.5 ? 0 : 0.88, clearcoatRoughness: 0.12, specularIntensity: 0.88, envMapIntensity: 0.85,
      })),
    toon: (color: ColorInput, options: LookOptions = {}): AGameThree.MeshStandardMaterial =>
      new THREE.MeshToonMaterial(materialParameters(color, options, {})),
  };

  function materialParameters(color: ColorInput, options: LookOptions, base: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {...base, color: toHex(color), vertexColors: true};
    for (const k of ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness'] as const) {
      if (options[k] !== undefined && k in base) {out[k] = options[k];}
    }
    if (options.sheenColor !== undefined && 'sheenColor' in base) {out.sheenColor = toHex(options.sheenColor);}
    if ('roughness' in base) {
      for (const k of ['transmission', 'ior', 'thickness', 'attenuationDistance', 'specularIntensity', 'envMapIntensity'] as const) {
        if (options[k] !== undefined) {out[k] = options[k];}
      }
      for (const k of ['attenuationColor', 'specularColor'] as const) {
        if (options[k] !== undefined) {out[k] = toHex(options[k]);}
      }
    }
    if (options.transparent !== undefined) {out.transparent = options.transparent;}
    if (options.opacity !== undefined) {out.opacity = options.opacity;}
    if (options.map) {out.map = options.map;}
    for (const key of ['normalMap', 'roughnessMap', 'metalnessMap'] as const) {
      if (options[key]) {out[key] = options[key];}
    }
    if (options.bump) {out.bumpMap = options.bump; out.bumpScale = options.bumpScale ?? 0.4;}
    if (options.emissive !== undefined) {out.emissive = toHex(options.emissive); out.emissiveIntensity = options.emissiveIntensity ?? 1;}
    if (options.doubleSided) {out.side = THREE.DoubleSide;}
    return out;
  }

  /** Seamless grey value noise texture for subtle surface bump or paint variation. */
  const noiseTexture = (options: NoiseTextureOptions = {}): AGameThree.CanvasTexture => {
    const size = Math.max(8, Math.round(options.size ?? 64));
    const cells = Math.max(1, Math.round(options.cells ?? 8));
    const random = seeded(options.seed ?? 1);
    const lattice = Array.from({length: cells * cells}, () => random());
    const valueAt = (x: number, y: number): number =>
      lattice[((y % cells) + cells) % cells * cells + ((x % cells) + cells) % cells];
    const canvas = createCanvas(size);
    const context = canvas.getContext('2d');
    if (context) {
      const low = options.low ?? 0.72, high = options.high ?? 1;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const fx = x / size * cells, fy = y / size * cells;
          const ix = Math.floor(fx), iy = Math.floor(fy);
          const u = smoothstep(0, 1, fx - ix), v = smoothstep(0, 1, fy - iy);
          const value = lerp(lerp(valueAt(ix, iy), valueAt(ix + 1, iy), u), lerp(valueAt(ix, iy + 1), valueAt(ix + 1, iy + 1), u), v);
          const grey = Math.round(lerp(low, high, value) * 255);
          context.fillStyle = `rgb(${grey},${grey},${grey})`;
          context.fillRect(x, y, 1, 1);
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    setRepeat(texture, options.repeat);
    return texture;
  };

  /** Colour bands for jerseys, candy, awnings, road markings, barriers, tails. */
  const stripeTexture = (options: StripeTextureOptions): AGameThree.CanvasTexture => {
    const size = Math.max(8, Math.round(options.size ?? (options.angle ? 128 : 64)));
    const count = Math.max(1, Math.round(options.count ?? options.colors.length * 2));
    const canvas = createCanvas(size);
    const context = canvas.getContext('2d');
    if (context && options.colors.length) {
      if (options.angle !== undefined && Math.abs(options.angle) > 1e-4) {
        const rad = Math.abs(options.angle) > TAU ? (options.angle * Math.PI) / 180 : options.angle;
        const span = size * 1.6, totalBands = count * 2, band = (span * 2) / totalBands;
        context.save();
        context.translate(size / 2, size / 2);
        context.rotate(rad);
        for (let i = 0; i < totalBands; i += 1) {
          context.fillStyle = toCss(options.colors[i % options.colors.length]);
          context.fillRect(-span + i * band - 0.5, -span, band + 1, span * 2);
        }
        context.restore();
      } else {
        const band = size / count;
        for (let i = 0; i < count; i += 1) {
          context.fillStyle = toCss(options.colors[i % options.colors.length]);
          if (options.vertical) {
            context.fillRect(Math.floor(i * band), 0, Math.ceil(band), size);
          } else {
            context.fillRect(0, Math.floor(i * band), size, Math.ceil(band));
          }
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    setRepeat(texture, options.repeat);
    return texture;
  };

  /** Triangles and meshes under a node. */
  const stats = (root: AGameThree.Object3D): {meshes: number; triangles: number} => {
    let meshes = 0, triangles = 0;
    root.traverse(object => {
      const geometry = object.geometry as RawGeometry | undefined;
      const position = geometry?.attributes?.position;
      if (!geometry || !position) {return;}
      meshes += 1;
      const instances = (object as {count?: number}).count ?? 1;
      triangles += Math.floor((geometry.index ? geometry.index.count : position.count) / 3) * instances;
    });
    return {meshes, triangles};
  };

  /** Disposes every geometry, material and material texture under a node. */
  const disposeTree = (root: AGameThree.Object3D): void => {
    const seen = new Set<unknown>();
    const release = (item: Disposable | undefined): void => {
      if (item && !seen.has(item)) {
        seen.add(item);
        item.dispose();
      }
    };
    root.traverse(object => {
      mutableMeshes.get(object)?.(); mutableMeshes.delete(object);
      if ((object as {isInstancedMesh?: boolean}).isInstancedMesh) {release(object as unknown as Disposable);}
      release(object.geometry);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        const textured = material as (Disposable & Record<string, unknown>) | undefined;
        for (const value of Object.values(textured ?? {})) {
          if ((value as {isTexture?: boolean} | null)?.isTexture) {release(value as Disposable);}
        }
        release(material);
      }
    });
  };

  /** Named joint pivot Group placed at `at`. */
  const pivot = (name: string, at: P3, ...children: AGameThree.Object3D[]): AGameThree.Group => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(at[0], at[1], at[2]);
    for (const child of children) {group.add(child);}
    return group;
  };

  return {
    loft,
    blob,
    tube,
    revolve,
    extrude,
    bevelBox,
    roundedBox,
    sheet,
    surface,
    instances,
    bakeVertexLight,
    bakeOfflineLight,
    attachBakedLight,
    segment,
    transform,
    paint,
    merge,
    mergeStatic,
    optimizeStatic,
    mesh,
    pivot,
    alignBetween,
    limb,
    looks,
    noiseTexture,
    stripeTexture,
    stats,
    disposeTree,
  };
};

export type ShapeKit = ReturnType<typeof createShapeKit>;
