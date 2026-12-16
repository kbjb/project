export type RawScreenPoint = Readonly<{x: number; y: number; readonly __space: 'raw-screen'}>;
export type SmoothedVisualPoint = Readonly<{
  x: number;
  y: number;
  readonly __space: 'smoothed-visual';
}>;
export type ScreenCircle = Readonly<{x: number; y: number; radius: number}>;
export type RendererPlan = {
  width: number;
  height: number;
  pixelRatio: number;
};
export type GesturePhase = 'inactive' | 'entered' | 'held' | 'released';
export type VisibleWorldBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export const createRendererPlan = (
  logicalWidth: number,
  logicalHeight: number,
  devicePixelRatio: number,
  maxPixelRatio = 1.5,
): RendererPlan => {
  const width = Math.max(1, Math.round(logicalWidth));
  const height = Math.max(1, Math.round(logicalHeight));
  // Ensure crisp edges (~1080p short-edge cap) without overwhelming the host frame transfer budget.
  const minPhysicalShortEdge = 960;
  const shortEdge = Math.max(1, Math.min(width, height));
  const neededRatio = minPhysicalShortEdge / shortEdge;
  const rawRatio = Math.max(devicePixelRatio || 1, neededRatio, 1.5);
  return {
    width,
    height,
    pixelRatio: Math.max(1, Math.min(rawRatio, maxPixelRatio)),
  };
};

export const rawScreenPoint = (x: number, y: number): RawScreenPoint =>
  ({x, y, __space: 'raw-screen'});

export const smoothVisualPoint = (
  previous: SmoothedVisualPoint | undefined,
  next: RawScreenPoint,
  alpha: number,
): SmoothedVisualPoint => {
  const amount = Math.max(0, Math.min(1, alpha));
  return {
    x: previous ? previous.x + (next.x - previous.x) * amount : next.x,
    y: previous ? previous.y + (next.y - previous.y) * amount : next.y,
    __space: 'smoothed-visual',
  };
};

export const hitTestScreenPoint = (
  point: RawScreenPoint,
  target: ScreenCircle,
): boolean => {
  const dx = point.x - target.x;
  const dy = point.y - target.y;
  return dx * dx + dy * dy <= target.radius * target.radius;
};

export const createGestureLatch = () => {
  let active = false;
  let consumed = false;
  return {
    update(nextActive: boolean): GesturePhase {
      if (nextActive) {
        const phase: GesturePhase = active ? 'held' : 'entered';
        active = true;
        return phase;
      }
      const phase: GesturePhase = active ? 'released' : 'inactive';
      active = false;
      consumed = false;
      return phase;
    },
    canAttempt(): boolean {
      return active && !consumed;
    },
    consume(): boolean {
      if (!active || consumed) {
        return false;
      }
      consumed = true;
      return true;
    },
    reset(): void {
      active = false;
      consumed = false;
    },
  };
};

export const visibleBoundsAtPlane = (
  verticalFovDegrees: number,
  aspect: number,
  cameraDistance: number,
): VisibleWorldBounds => {
  const halfHeight =
    Math.tan(Math.max(1, verticalFovDegrees) * Math.PI / 360) *
    Math.max(0, cameraDistance);
  const halfWidth = halfHeight * Math.max(0.01, aspect);
  return {
    minX: -halfWidth,
    maxX: halfWidth,
    minY: -halfHeight,
    maxY: halfHeight,
  };
};

export const clampToVisibleBounds = (
  value: number,
  minimum: number,
  maximum: number,
  radius = 0,
): number => Math.max(minimum + radius, Math.min(maximum - radius, value));

export const setMaterialOpacity = (
  material: {opacity: number; transparent: boolean; needsUpdate?: boolean},
  opacity: number,
): void => {
  material.transparent = true;
  material.opacity = Math.max(0, Math.min(1, opacity));
  material.needsUpdate = true;
};

/**
 * Deterministic pairwise separation on a 2D plane so wandering/spawned entities
 * never overlap while keeping positions reproducible for smokeHint sampling.
 */
export const separateCircles2D = <T extends {x: number; y: number}>(
  points: readonly T[],
  minDistance: number,
  bounds?: VisibleWorldBounds,
  radius = 0,
  iterations = 3,
): T[] => {
  const out = points.map(p => ({...p}));
  const dMin = Math.max(0, minDistance);
  if (dMin <= 0 || out.length < 2) {
    return out;
  }
  const passes = Math.max(1, Math.min(8, Math.floor(iterations)));
  for (let pass = 0; pass < passes; pass += 1) {
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        const a = out[i]!, b = out[j]!;
        let dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= dMin) {continue;}
        if (dist < 1e-6) {
          const angle = ((i * 7 + j * 13 + 1) % 12) * (Math.PI / 6);
          dx = Math.cos(angle); dy = Math.sin(angle);
        } else {
          dx /= dist; dy /= dist;
        }
        const push = (dMin - dist) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
      }
    }
    if (bounds) {
      for (const p of out) {
        p.x = clampToVisibleBounds(p.x, bounds.minX, bounds.maxX, radius);
        p.y = clampToVisibleBounds(p.y, bounds.minY, bounds.maxY, radius);
      }
    }
  }
  return out;
};
