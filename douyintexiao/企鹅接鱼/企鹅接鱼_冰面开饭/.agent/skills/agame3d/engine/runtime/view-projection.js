"use strict";
// Owned by `setupAGame init` and overwritten on every init. Put game-specific helpers in another
// file under src/runtime/ instead of editing this one.
//
// Every size or position that reaches the scene from a tracker, a touch or a texture has to come
// from one of two measured sources: the camera frustum at a known depth, or the asset's own
// dimensions. This file is the only place those conversions happen, so a face point, a hand point
// and a body point all land with the same scale — and if the mapping is ever wrong, it is wrong in
// one place instead of once per effect.
Object.defineProperty(exports, "__esModule", { value: true });
exports.fitTextureToPlane = exports.viewDistanceOnPlane = exports.viewSpanToPlane = exports.viewUvToWorldPlane = exports.viewUvToPlane = exports.screenToViewUv = exports.snapToGridStep = exports.screenDeltaToGround = exports.screenAxesOnGround = exports.fitCameraToBounds = exports.distanceToFit = exports.createViewPlane = void 0;
/**
 * Reads fov and aspect off the camera itself so the plane cannot disagree with what is rendered.
 * Rebuild it whenever the camera's fov or aspect changes.
 */
const createViewPlane = (camera, depth) => {
    const safeDepth = Math.max(0.01, depth);
    const halfHeight = Math.tan(Math.max(1, camera.fov) * Math.PI / 360) * safeDepth;
    return {
        depth: safeDepth,
        halfWidth: halfHeight * Math.max(0.01, camera.aspect),
        halfHeight,
    };
};
exports.createViewPlane = createViewPlane;
/**
 * The camera distance at which a rectangle of the given half extents just fits the view. Frame a
 * board, track or arena with this instead of clamping the objects on it: a clamp moves the drawn
 * object away from its logical cell, which is how a player ends up drawn inside a crate.
 */
const distanceToFit = (camera, halfWidth, halfHeight) => {
    const tangent = Math.tan(Math.max(1, camera.fov) * Math.PI / 360);
    return Math.max(Math.max(0, halfHeight) / tangent, Math.max(0, halfWidth) / (tangent * Math.max(0.01, camera.aspect)));
};
exports.distanceToFit = distanceToFit;
/**
 * Fit world bounds into a screen safety rectangle while keeping the camera rotation.
 * Use a camera in an untransformed scene with filmOffset = 0. For a tower, include only the
 * visible layer window and the ball's entire bounce/trail range. Refit when bounds/view change.
 */
const fitCameraToBounds = (camera, bounds, viewport, rect = { left: 0.15, top: 0.56, right: 0.85, bottom: 0.83 }) => {
    if (bounds.isEmpty()) {
        return 0;
    }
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
    camera.setViewOffset(viewport.width, viewport.height, (0.5 - (rect.left + rect.right) / 2) * viewport.width, (0.5 - (rect.top + rect.bottom) / 2) * viewport.height, viewport.width, viewport.height);
    camera.updateMatrixWorld(true);
    return distance;
};
exports.fitCameraToBounds = fitCameraToBounds;
/**
 * Screen right and screen up expressed as ground directions. World +X is screen right only while
 * the camera looks down -Z; after the camera reverses its horizontal view direction, a rightward
 * swipe on world +X moves the subject left on screen.
 *
 * Pass `camera.getWorldDirection(new THREE.Vector3())`. A camera looking straight down has no
 * horizontal heading, so it falls back to the default orientation (right = +X, up = -Z).
 */
const screenAxesOnGround = (forward) => {
    const length = Math.hypot(forward.x, forward.z);
    if (length < 1e-4) {
        return { right: { x: 1, z: 0 }, up: { x: 0, z: -1 } };
    }
    const x = forward.x / length;
    const z = forward.z / length;
    return { right: { x: -z, z: x }, up: { x, z } };
};
exports.screenAxesOnGround = screenAxesOnGround;
/**
 * A swipe in top-left pixels (`dy` grows downward) as a ground direction for this camera. For
 * continuous movement scale the result; for grid movement pass it to `snapToGridStep`.
 */
const screenDeltaToGround = (axes, dx, dy) => ({
    x: axes.right.x * dx - axes.up.x * dy,
    z: axes.right.z * dx - axes.up.z * dy,
});
exports.screenDeltaToGround = screenDeltaToGround;
/** The grid step (one of ±X, ±Z) closest to a ground direction, or null when it is ambiguous. */
const snapToGridStep = (direction) => {
    const ax = Math.abs(direction.x);
    const az = Math.abs(direction.z);
    if (Math.max(ax, az) < 1e-6 || Math.abs(ax - az) < 1e-6) {
        return null;
    }
    return ax > az ? { x: Math.sign(direction.x), z: 0 } : { x: 0, z: Math.sign(direction.z) };
};
exports.snapToGridStep = snapToGridStep;
/** Touch and pointer events arrive in top-left pixels; this brings them into the tracker space. */
const screenToViewUv = (x, y, viewWidth, viewHeight) => ({
    x: x / Math.max(1, viewWidth),
    y: 1 - y / Math.max(1, viewHeight),
});
exports.screenToViewUv = screenToViewUv;
/**
 * A point on the plane in camera-local coordinates. Add the object to the camera
 * (`camera.add(object)`) and assign this as its position; for a point among world objects use
 * `viewUvToWorldPlane` instead.
 */
const viewUvToPlane = (plane, uv) => ({
    x: (uv.x * 2 - 1) * plane.halfWidth,
    y: (uv.y * 2 - 1) * plane.halfHeight,
    z: -plane.depth,
});
exports.viewUvToPlane = viewUvToPlane;
/**
 * Where the camera ray through a ViewUv point meets a world plane — the spot that is drawn exactly
 * over the tracked feature, at the depth of the objects it has to touch. Returns null when the ray
 * runs parallel to the plane or the plane is behind the camera.
 *
 * Reads `camera.matrixWorld`, so call `camera.updateMatrixWorld()` after moving or aiming the
 * camera and before the first render.
 */
const viewUvToWorldPlane = (camera, uv, plane) => {
    var _a;
    const e = camera.matrixWorld.elements;
    const tangent = Math.tan(Math.max(1, camera.fov) * Math.PI / 360);
    const p = (_a = camera.projectionMatrix) === null || _a === void 0 ? void 0 : _a.elements;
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
    return t > 0 ? { x: e[12] + dx * t, y: e[13] + dy * t, z: e[14] + dz * t } : null;
};
exports.viewUvToWorldPlane = viewUvToWorldPlane;
/**
 * A tracker extent — `rect.width`, the span between two keypoints — as a size on the plane.
 * The axes scale differently whenever the viewport is not square, so convert each on its own.
 */
const viewSpanToPlane = (plane, spanX, spanY) => ({
    width: Math.abs(spanX) * 2 * plane.halfWidth,
    height: Math.abs(spanY) * 2 * plane.halfHeight,
});
exports.viewSpanToPlane = viewSpanToPlane;
/**
 * Distance between two tracker points as it appears on screen. Measuring in ViewUv instead
 * compresses one axis by the aspect ratio, so the same pinch reads as a different distance
 * depending on whether the fingers are side by side or stacked.
 */
const viewDistanceOnPlane = (plane, a, b) => Math.hypot((b.x - a.x) * 2 * plane.halfWidth, (b.y - a.y) * 2 * plane.halfHeight);
exports.viewDistanceOnPlane = viewDistanceOnPlane;
/**
 * The largest size that fits the image inside the given share of the plane without distorting it.
 * Pass the decoded image (or anything with its pixel width and height), never the canvas: the
 * image's own aspect is what keeps a square burst square.
 */
const fitTextureToPlane = (plane, texture, maxWidthRatio = 0.86, maxHeightRatio = 0.55) => {
    const aspect = Math.max(0.01, texture.width) / Math.max(0.01, texture.height);
    const maxWidth = 2 * plane.halfWidth * Math.max(0.01, Math.min(1, maxWidthRatio));
    const maxHeight = 2 * plane.halfHeight * Math.max(0.01, Math.min(1, maxHeightRatio));
    const width = Math.min(maxWidth, maxHeight * aspect);
    return { width, height: width / aspect };
};
exports.fitTextureToPlane = fitTextureToPlane;
