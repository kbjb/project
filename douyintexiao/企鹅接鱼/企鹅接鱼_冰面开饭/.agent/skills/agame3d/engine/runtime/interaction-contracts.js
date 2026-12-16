"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.separateCircles2D = exports.setMaterialOpacity = exports.clampToVisibleBounds = exports.visibleBoundsAtPlane = exports.createGestureLatch = exports.hitTestScreenPoint = exports.smoothVisualPoint = exports.rawScreenPoint = exports.createRendererPlan = void 0;
const createRendererPlan = (logicalWidth, logicalHeight, devicePixelRatio, maxPixelRatio = 1.5) => {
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
exports.createRendererPlan = createRendererPlan;
const rawScreenPoint = (x, y) => ({ x, y, __space: 'raw-screen' });
exports.rawScreenPoint = rawScreenPoint;
const smoothVisualPoint = (previous, next, alpha) => {
    const amount = Math.max(0, Math.min(1, alpha));
    return {
        x: previous ? previous.x + (next.x - previous.x) * amount : next.x,
        y: previous ? previous.y + (next.y - previous.y) * amount : next.y,
        __space: 'smoothed-visual',
    };
};
exports.smoothVisualPoint = smoothVisualPoint;
const hitTestScreenPoint = (point, target) => {
    const dx = point.x - target.x;
    const dy = point.y - target.y;
    return dx * dx + dy * dy <= target.radius * target.radius;
};
exports.hitTestScreenPoint = hitTestScreenPoint;
const createGestureLatch = () => {
    let active = false;
    let consumed = false;
    return {
        update(nextActive) {
            if (nextActive) {
                const phase = active ? 'held' : 'entered';
                active = true;
                return phase;
            }
            const phase = active ? 'released' : 'inactive';
            active = false;
            consumed = false;
            return phase;
        },
        canAttempt() {
            return active && !consumed;
        },
        consume() {
            if (!active || consumed) {
                return false;
            }
            consumed = true;
            return true;
        },
        reset() {
            active = false;
            consumed = false;
        },
    };
};
exports.createGestureLatch = createGestureLatch;
const visibleBoundsAtPlane = (verticalFovDegrees, aspect, cameraDistance) => {
    const halfHeight = Math.tan(Math.max(1, verticalFovDegrees) * Math.PI / 360) *
        Math.max(0, cameraDistance);
    const halfWidth = halfHeight * Math.max(0.01, aspect);
    return {
        minX: -halfWidth,
        maxX: halfWidth,
        minY: -halfHeight,
        maxY: halfHeight,
    };
};
exports.visibleBoundsAtPlane = visibleBoundsAtPlane;
const clampToVisibleBounds = (value, minimum, maximum, radius = 0) => Math.max(minimum + radius, Math.min(maximum - radius, value));
exports.clampToVisibleBounds = clampToVisibleBounds;
const setMaterialOpacity = (material, opacity) => {
    material.transparent = true;
    material.opacity = Math.max(0, Math.min(1, opacity));
    material.needsUpdate = true;
};
exports.setMaterialOpacity = setMaterialOpacity;
/**
 * Deterministic pairwise separation on a 2D plane so wandering/spawned entities
 * never overlap while keeping positions reproducible for smokeHint sampling.
 */
const separateCircles2D = (points, minDistance, bounds, radius = 0, iterations = 3) => {
    const out = points.map(p => ({ ...p }));
    const dMin = Math.max(0, minDistance);
    if (dMin <= 0 || out.length < 2) {
        return out;
    }
    const passes = Math.max(1, Math.min(8, Math.floor(iterations)));
    for (let pass = 0; pass < passes; pass += 1) {
        for (let i = 0; i < out.length; i += 1) {
            for (let j = i + 1; j < out.length; j += 1) {
                const a = out[i], b = out[j];
                let dx = b.x - a.x, dy = b.y - a.y;
                const dist = Math.hypot(dx, dy);
                if (dist >= dMin) {
                    continue;
                }
                if (dist < 1e-6) {
                    const angle = ((i * 7 + j * 13 + 1) % 12) * (Math.PI / 6);
                    dx = Math.cos(angle);
                    dy = Math.sin(angle);
                }
                else {
                    dx /= dist;
                    dy /= dist;
                }
                const push = (dMin - dist) * 0.5;
                a.x -= dx * push;
                a.y -= dy * push;
                b.x += dx * push;
                b.y += dy * push;
            }
        }
        if (bounds) {
            for (const p of out) {
                p.x = (0, exports.clampToVisibleBounds)(p.x, bounds.minX, bounds.maxX, radius);
                p.y = (0, exports.clampToVisibleBounds)(p.y, bounds.minY, bounds.maxY, radius);
            }
        }
    }
    return out;
};
exports.separateCircles2D = separateCircles2D;
