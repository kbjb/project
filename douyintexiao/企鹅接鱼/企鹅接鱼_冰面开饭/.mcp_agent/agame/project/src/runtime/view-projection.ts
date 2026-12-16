// Owned by `setupAGame init` and overwritten on every init. Put game-specific helpers in another
// file under src/runtime/ instead of editing this one.
//
// Every size or position that reaches the scene from a tracker, a touch or a texture has to come
// from one of two measured sources: the camera frustum at a known depth, or the asset's own
// dimensions. This file is the only place those conversions happen, so a face point, a hand point
// and a body point all land with the same scale — and if the mapping is ever wrong, it is wrong in
// one place instead of once per effect.

/**
 * [0, 1] across the viewport, origin bottom-left, Y up. Face `points_array`, hand and body
 * `key_points_xy`, every tracker `rect`, and `amg-input.js` `pointsUv` all report in this space.
 */
export type ViewUv = Readonly<{x: number; y: number}>;

/** The visible rectangle of a perspective camera at one depth, in camera-local units. */
export type ViewPlane = Readonly<{
  depth: number;
  halfWidth: number;
  halfHeight: number;
}>;

export type CameraLocalPoint = Readonly<{x: number; y: number; z: number}>;
export type WorldPoint = Readonly<{x: number; y: number; z: number}>;
/** An infinite plane in world space: any point on it and its normal. */
export type WorldPlane = Readonly<{point: WorldPoint; normal: WorldPoint}>;
export type PlaneSize = Readonly<{width: number; height: number}>;
export type GroundDirection = Readonly<{x: number; z: number}>;
/** Normalized screen rectangle, top-left origin (unlike tracker ViewUv). */
export type ScreenRect = Readonly<{left: number; top: number; right: number; bottom: number}>;

/** Where "screen right" and "screen up" point on the ground plane (y = 0) for this camera. */
export type ScreenAxesOnGround = Readonly<{right: GroundDirection; up: GroundDirection}>;

/**
 * Reads fov and aspect off the camera itself so the plane cannot disagree with what is rendered.
 * Rebuild it whenever the camera's fov or aspect changes.
 */
export const createViewPlane = (
  camera: Readonly<{fov: number; aspect: number}>,
  depth: number,
): ViewPlane => {
  const safeDepth = Math.max(0.01, depth);
  const halfHeight = Math.tan(Math.max(1, camera.fov) * Math.PI / 360) * safeDepth;
  return {
    depth: safeDepth,
    halfWidth: halfHeight * Math.max(0.01, camera.aspect),
    halfHeight,
  };
};

/**
 * The camera distance at which a rectangle of the given half extents just fits the view. Frame a
 * board, track or arena with this instead of clamping the objects on it: a clamp moves the drawn
 * object away from its logical cell, which is how a player ends up drawn inside a crate.
 */
export const distanceToFit = (
  camera: Readonly<{fov: number; aspect: number}>,
  halfWidth: number,
  halfHeight: number,
): number => {
  const tangent = Math.tan(Math.max(1, camera.fov) * Math.PI / 360);
  return Math.max(
    Math.max(0, halfHeight) / tangent,
    Math.max(0, halfWidth) / (tangent * Math.max(0.01, camera.aspect)),
  );
};

/**
 * Fit world bounds into a screen safety rectangle while keeping the camera rotation.
 * Use a camera in an untransformed scene with filmOffset = 0. For a tower, include only the
 * visible layer window and the ball's entire bounce/trail range. Refit when bounds/view change.
 */
export const fitCameraToBounds = (
  camera: AGameThree.PerspectiveCamera,
  bounds: AGameThree.Box3,
  viewport: Readonly<{width: number; height: number}>,
  rect: ScreenRect = {left: 0.15, top: 0.56, right: 0.85, bottom: 0.83},
): number => {
  if (bounds.isEmpty()) {return 0;}
  camera.updateMatrixWorld(true);
  const center = bounds.getCenter(camera.position.clone());
  const localCenter = center.clone().applyMatrix4(camera.matrixWorldInverse), corner = center.clone();
  const aspect = viewport.width / viewport.height, tangent = Math.tan(camera.fov * Math.PI / 360) / camera.zoom;
  const tx = tangent * aspect * (rect.right - rect.left), ty = tangent * (rect.bottom - rect.top);
  let distance = camera.near;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).sub(localCenter);
        distance = Math.max(distance, corner.z + Math.abs(corner.x) / tx, corner.z + Math.abs(corner.y) / ty, corner.z + camera.near * 1.01);
      }
    }
  }
  distance += 1e-4;
  const e = camera.matrixWorld.elements;
  camera.position.set(center.x + e[8] * distance, center.y + e[9] * distance, center.z + e[10] * distance);
  camera.aspect = aspect;
  camera.setViewOffset(viewport.width, viewport.height,
    (0.5 - (rect.left + rect.right) / 2) * viewport.width,
    (0.5 - (rect.top + rect.bottom) / 2) * viewport.height, viewport.width, viewport.height);
  camera.updateMatrixWorld(true);
  return distance;
};

/**
 * Screen right and screen up expressed as ground directions. World +X is screen right only while
 * the camera looks down -Z; after the camera reverses its horizontal view direction, a rightward
 * swipe on world +X moves the subject left on screen.
 *
 * Pass `camera.getWorldDirection(new THREE.Vector3())`. A camera looking straight down has no
 * horizontal heading, so it falls back to the default orientation (right = +X, up = -Z).
 */
export const screenAxesOnGround = (forward: Readonly<{x: number; z: number}>): ScreenAxesOnGround => {
  const length = Math.hypot(forward.x, forward.z);
  if (length < 1e-4) {
    return {right: {x: 1, z: 0}, up: {x: 0, z: -1}};
  }
  const x = forward.x / length;
  const z = forward.z / length;
  return {right: {x: -z, z: x}, up: {x, z}};
};

/**
 * A swipe in top-left pixels (`dy` grows downward) as a ground direction for this camera. For
 * continuous movement scale the result; for grid movement pass it to `snapToGridStep`.
 */
export const screenDeltaToGround = (
  axes: ScreenAxesOnGround,
  dx: number,
  dy: number,
): GroundDirection => ({
  x: axes.right.x * dx - axes.up.x * dy,
  z: axes.right.z * dx - axes.up.z * dy,
});

/** The grid step (one of ±X, ±Z) closest to a ground direction, or null when it is ambiguous. */
export const snapToGridStep = (direction: GroundDirection): GroundDirection | null => {
  const ax = Math.abs(direction.x);
  const az = Math.abs(direction.z);
  if (Math.max(ax, az) < 1e-6 || Math.abs(ax - az) < 1e-6) {
    return null;
  }
  return ax > az ? {x: Math.sign(direction.x), z: 0} : {x: 0, z: Math.sign(direction.z)};
};

/** Touch and pointer events arrive in top-left pixels; this brings them into the tracker space. */
export const screenToViewUv = (
  x: number,
  y: number,
  viewWidth: number,
  viewHeight: number,
): ViewUv => ({
  x: x / Math.max(1, viewWidth),
  y: 1 - y / Math.max(1, viewHeight),
});

/**
 * A point on the plane in camera-local coordinates. Add the object to the camera
 * (`camera.add(object)`) and assign this as its position; for a point among world objects use
 * `viewUvToWorldPlane` instead.
 */
export const viewUvToPlane = (plane: ViewPlane, uv: ViewUv): CameraLocalPoint => ({
  x: (uv.x * 2 - 1) * plane.halfWidth,
  y: (uv.y * 2 - 1) * plane.halfHeight,
  z: -plane.depth,
});

/**
 * Where the camera ray through a ViewUv point meets a world plane — the spot that is drawn exactly
 * over the tracked feature, at the depth of the objects it has to touch. Returns null when the ray
 * runs parallel to the plane or the plane is behind the camera.
 *
 * Reads `camera.matrixWorld`, so call `camera.updateMatrixWorld()` after moving or aiming the
 * camera and before the first render.
 */
export const viewUvToWorldPlane = (
  camera: Readonly<{fov: number; aspect: number; matrixWorld: Readonly<{elements: ArrayLike<number>}>; projectionMatrix?: Readonly<{elements: ArrayLike<number>}>}>,
  uv: ViewUv,
  plane: WorldPlane,
): WorldPoint | null => {
  const e = camera.matrixWorld.elements;
  const tangent = Math.tan(Math.max(1, camera.fov) * Math.PI / 360);
  const p = camera.projectionMatrix?.elements;
  const lx = p ? (uv.x * 2 - 1 + p[8]) / p[0] : (uv.x * 2 - 1) * tangent * Math.max(0.01, camera.aspect);
  const ly = p ? (uv.y * 2 - 1 + p[9]) / p[5] : (uv.y * 2 - 1) * tangent;
  const dx = e[0] * lx + e[4] * ly - e[8];
  const dy = e[1] * lx + e[5] * ly - e[9];
  const dz = e[2] * lx + e[6] * ly - e[10];
  const n = plane.normal;
  const facing = n.x * dx + n.y * dy + n.z * dz;
  if (Math.abs(facing) < 1e-9) {
    return null;
  }
  const t = (n.x * (plane.point.x - e[12]) + n.y * (plane.point.y - e[13]) + n.z * (plane.point.z - e[14])) / facing;
  return t > 0 ? {x: e[12] + dx * t, y: e[13] + dy * t, z: e[14] + dz * t} : null;
};

/**
 * A tracker extent — `rect.width`, the span between two keypoints — as a size on the plane.
 * The axes scale differently whenever the viewport is not square, so convert each on its own.
 */
export const viewSpanToPlane = (plane: ViewPlane, spanX: number, spanY: number): PlaneSize => ({
  width: Math.abs(spanX) * 2 * plane.halfWidth,
  height: Math.abs(spanY) * 2 * plane.halfHeight,
});

/**
 * Distance between two tracker points as it appears on screen. Measuring in ViewUv instead
 * compresses one axis by the aspect ratio, so the same pinch reads as a different distance
 * depending on whether the fingers are side by side or stacked.
 */
export const viewDistanceOnPlane = (plane: ViewPlane, a: ViewUv, b: ViewUv): number =>
  Math.hypot((b.x - a.x) * 2 * plane.halfWidth, (b.y - a.y) * 2 * plane.halfHeight);

/**
 * The largest size that fits the image inside the given share of the plane without distorting it.
 * Pass the decoded image (or anything with its pixel width and height), never the canvas: the
 * image's own aspect is what keeps a square burst square.
 */
export const fitTextureToPlane = (
  plane: ViewPlane,
  texture: Readonly<{width: number; height: number}>,
  maxWidthRatio = 0.86,
  maxHeightRatio = 0.55,
): PlaneSize => {
  const aspect = Math.max(0.01, texture.width) / Math.max(0.01, texture.height);
  const maxWidth = 2 * plane.halfWidth * Math.max(0.01, Math.min(1, maxWidthRatio));
  const maxHeight = 2 * plane.halfHeight * Math.max(0.01, Math.min(1, maxHeightRatio));
  const width = Math.min(maxWidth, maxHeight * aspect);
  return {width, height: width / aspect};
};
