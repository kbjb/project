'use strict';

// Thin, renderer-independent adapter over the AMG face APIs exposed by agame-core.
// Face points use normalized UV coordinates with Y pointing up, like amg-input.js.
// Stabilisation is timed in seconds, so it behaves the same at any frame rate.

const FACE_POINT_COUNT = 106;

// Index order of FaceBaseInfo.action (tt.FaceAction).
const FACE_ACTION_NAMES = Object.freeze([
  'BROW_JUMP',
  'EYE_BLINK',
  'EYE_BLINK_LEFT',
  'EYE_BLINK_RIGHT',
  'HEAD_PITCH',
  'HEAD_YAW',
  'MOUTH_AH',
  'MOUTH_POUT',
  'SIDE_NOD',
]);

// Index order of FaceBaseInfo.expression_scores (tt.FaceExpression).
const FACE_EXPRESSION_NAMES = Object.freeze([
  'ANGRY',
  'DISGUST',
  'FEAR',
  'HAPPY',
  'SAD',
  'SURPRISE',
  'NEUTRAL',
]);

const TRANSIENT_FACE_ACTIONS = Object.freeze({
  BROW_JUMP: true,
  EYE_BLINK: true,
  EYE_BLINK_LEFT: true,
  EYE_BLINK_RIGHT: true,
});

function finiteNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function clampRange(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeUvPoint(point) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    return null;
  }
  return {x: clamp01(point.x), y: clamp01(point.y)};
}

function computePointsBounds(pointsUv) {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  let count = 0;
  for (let i = 0; i < pointsUv.length; i += 1) {
    const p = pointsUv[i];
    if (p) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      count += 1;
    }
  }
  if (count === 0) {
    return null;
  }
  const width = Math.min(1, Math.max(0.01, maxX - minX));
  const height = Math.min(1, Math.max(0.01, maxY - minY));
  return {
    x: clamp01(minX),
    y: clamp01(minY),
    width: width,
    height: height,
    center: {
      x: clamp01(minX + width * 0.5),
      y: clamp01(minY + height * 0.5),
    },
  };
}

function normalizeRect(rect, pointsUv) {
  if (rect) {
    const x = finiteNumber(rect.x, 0);
    const y = finiteNumber(rect.y, 0);
    const width = Math.max(0, finiteNumber(rect.width, 0));
    const height = Math.max(0, finiteNumber(rect.height, 0));
    if (width > 0 && height > 0) {
      return {
        x: clamp01(x),
        y: clamp01(y),
        width: Math.min(width, 1),
        height: Math.min(height, 1),
        center: {
          x: clamp01(x + width * 0.5),
          y: clamp01(y + height * 0.5),
        },
      };
    }
  }
  return pointsUv ? computePointsBounds(pointsUv) : null;
}

function defaultScreenSize() {
  if (typeof tt !== 'undefined' && typeof tt.getSystemInfoSync === 'function') {
    try {
      const info = tt.getSystemInfoSync();
      if (info && info.screenWidth > 0 && info.screenHeight > 0) {
        return {width: info.screenWidth, height: info.screenHeight};
      }
    } catch (error) {
      // Fall back to standard portrait dimensions.
    }
  }
  return {width: 360, height: 640};
}

function toScreenPoint(pointUv, width, height) {
  const point = normalizeUvPoint(pointUv);
  if (!point) {
    return null;
  }
  const fallback = width > 0 && height > 0 ? null : defaultScreenSize();
  const w = Math.max(1, finiteNumber(width, fallback ? fallback.width : 360));
  const h = Math.max(1, finiteNumber(height, fallback ? fallback.height : 640));
  return {
    x: point.x * w,
    y: (1 - point.y) * h,
  };
}

function toNdc(pointUv) {
  const point = normalizeUvPoint(pointUv);
  if (!point) {
    return null;
  }
  return {
    x: point.x * 2 - 1,
    y: point.y * 2 - 1,
  };
}

function createSwitch() {
  return {on: false, timer: 0};
}

// Flips after the raw value has disagreed with the stable one for the hold time.
// Decays the timer on single-frame jitter instead of zeroing immediately.
function settle(state, raw, dt, enterSeconds, releaseSeconds) {
  const step = dt > 0 ? dt : 1 / 60;
  if (raw === state.on) {
    state.timer = Math.max(0, state.timer - step * 2);
    return state.on;
  }
  state.timer += step;
  if (state.timer >= (state.on ? releaseSeconds : enterSeconds)) {
    state.on = raw;
    state.timer = 0;
  }
  return state.on;
}

function createSwitches(names) {
  const switches = {};
  for (const name of names) {
    switches[name] = createSwitch();
  }
  return switches;
}

function createFaceInput(options) {
  const config = options || {};
  const enterSeconds = Math.max(0, finiteNumber(config.enterSeconds, 0.06));
  const releaseSeconds = Math.max(0, finiteNumber(config.releaseSeconds, 0.08));
  const lostGraceSeconds = Math.max(0.05, finiteNumber(config.lostGraceSeconds, 0.16));
  const calibrateSeconds = Math.max(0, finiteNumber(config.calibrateSeconds, 0.3));
  const expressionThreshold = clamp01(finiteNumber(config.expressionThreshold, 0.5));
  const minScore = clamp01(finiteNumber(config.minScore, 0.5));

  let lockedId = null;
  let missingSeconds = 0;
  let actionSwitches = createSwitches(FACE_ACTION_NAMES);
  let expressionSwitches = createSwitches(FACE_EXPRESSION_NAMES);
  let rest = {yaw: 0, pitch: 0, roll: 0};
  let restSeconds = 0;
  let lastPointsUv = null;
  let lastCenterUv = null;
  let lastFace = null;

  function forgetFace() {
    lockedId = null;
    missingSeconds = 0;
    actionSwitches = createSwitches(FACE_ACTION_NAMES);
    expressionSwitches = createSwitches(FACE_EXPRESSION_NAMES);
    rest = {yaw: 0, pitch: 0, roll: 0};
    restSeconds = 0;
    lastPointsUv = null;
    lastCenterUv = null;
    lastFace = null;
  }

  function readFaces() {
    const faces = [];
    if (
      typeof tt === 'undefined' ||
      typeof tt.getFaceCount !== 'function' ||
      typeof tt.getFaceBaseInfo !== 'function'
    ) {
      return faces;
    }
    let count = 0;
    try {
      count = Math.max(0, tt.getFaceCount());
    } catch (error) {
      count = 0;
    }
    for (let index = 0; index < count; index += 1) {
      try {
        const raw = tt.getFaceBaseInfo(index);
        if (
          raw &&
          ((Array.isArray(raw.points_array) && raw.points_array.length > 0) ||
            (raw.rect && (raw.rect.width > 0 || raw.rect.height > 0)) ||
            finiteNumber(raw.score, 0) >= minScore)
        ) {
          faces.push(raw);
        }
      } catch (error) {
        // A malformed face must not abort the render loop.
      }
    }
    return faces;
  }

  // Keeps following the same person while they stay in view; otherwise takes the most confident face.
  function pickFace(faces) {
    let best = null;
    for (const face of faces) {
      if (lockedId !== null && face.ID === lockedId) {
        return face;
      }
      if (!best || finiteNumber(face.score, 0) > finiteNumber(best.score, 0)) {
        best = face;
      }
    }
    return best;
  }

  function readHead(raw) {
    return {
      yaw: finiteNumber(raw.yaw, 0),
      pitch: finiteNumber(raw.pitch, 0),
      roll: finiteNumber(raw.roll, 0),
    };
  }

  function calibrate(head, dt) {
    if (restSeconds >= calibrateSeconds) {
      return;
    }
    const step = dt > 0 ? dt : 1 / 60;
    const weight = restSeconds + step > 0 ? step / (restSeconds + step) : 1;
    rest = {
      yaw: clampRange(rest.yaw + (head.yaw - rest.yaw) * weight, -0.35, 0.35),
      pitch: clampRange(rest.pitch + (head.pitch - rest.pitch) * weight, -0.35, 0.35),
      roll: clampRange(rest.roll + (head.roll - rest.roll) * weight, -0.35, 0.35),
    };
    restSeconds += step;
  }

  function normalizeFace(raw, dt) {
    const actionValues = Array.isArray(raw.action) ? raw.action : [];
    const scoreValues = Array.isArray(raw.expression_scores) ? raw.expression_scores : [];
    const actions = {};
    FACE_ACTION_NAMES.forEach(function (name, index) {
      const actionEnter = TRANSIENT_FACE_ACTIONS[name]
        ? Math.min(enterSeconds, 0.03)
        : enterSeconds;
      const actionRelease = TRANSIENT_FACE_ACTIONS[name]
        ? Math.max(releaseSeconds, 0.08)
        : releaseSeconds;
      actions[name] = settle(
        actionSwitches[name],
        actionValues[index] === 1,
        dt,
        actionEnter,
        actionRelease,
      );
    });
    const expressionScores = {};
    const expressions = {};
    FACE_EXPRESSION_NAMES.forEach(function (name, index) {
      const score = clamp01(finiteNumber(scoreValues[index], 0));
      expressionScores[name] = score;
      expressions[name] = settle(
        expressionSwitches[name],
        score >= expressionThreshold,
        dt,
        enterSeconds,
        releaseSeconds,
      );
    });
    const head = readHead(raw);
    calibrate(head, dt);
    const sourcePoints = Array.isArray(raw.points_array) ? raw.points_array : [];
    const pointsUv = [];
    for (let pointIndex = 0; pointIndex < FACE_POINT_COUNT; pointIndex += 1) {
      pointsUv.push(normalizeUvPoint(sourcePoints[pointIndex]));
    }
    const prelimRectUv = normalizeRect(raw.rect, pointsUv);
    const prelimCenterUv = (pointsUv[46] || (prelimRectUv && prelimRectUv.center)) || null;
    if (lastPointsUv) {
      const dx = prelimCenterUv && lastCenterUv ? prelimCenterUv.x - lastCenterUv.x : 0;
      const dy = prelimCenterUv && lastCenterUv ? prelimCenterUv.y - lastCenterUv.y : 0;
      for (let i = 0; i < FACE_POINT_COUNT; i += 1) {
        if (!pointsUv[i] && lastPointsUv[i]) {
          pointsUv[i] = {
            x: clamp01(lastPointsUv[i].x + dx),
            y: clamp01(lastPointsUv[i].y + dy),
          };
        }
      }
    }
    const rectUv = normalizeRect(raw.rect, pointsUv);
    lastPointsUv = pointsUv.slice();
    lastCenterUv = (pointsUv[46] || (rectUv && rectUv.center)) || null;

    const rawScore = finiteNumber(raw.score, 0);
    const snapshot = {
      id: 1,
      rawId: finiteNumber(raw.ID, 0),
      score: rawScore > 0 ? clamp01(rawScore) : 1,
      rectUv: rectUv,
      pointsUv: pointsUv,
      noseUv: pointsUv[46] || (rectUv ? rectUv.center : null),
      mouthUv: pointsUv[98] || pointsUv[46] || null,
      head: {
        yaw: head.yaw - rest.yaw,
        pitch: head.pitch - rest.pitch,
        roll: head.roll - rest.roll,
      },
      actions: actions,
      expressions: expressions,
      expressionScores: expressionScores,
      raw: raw,
    };
    lastFace = snapshot;
    return snapshot;
  }

  function update(deltaSeconds) {
    const dt = Math.min(0.1, Math.max(0, finiteNumber(deltaSeconds, 0)));
    const step = dt > 0 ? dt : 1 / 60;
    const faces = readFaces();
    const picked = pickFace(faces);
    if (picked && lockedId !== null && picked.ID !== lockedId) {
      // Check if the new face ID is at the same screen location (re-detection of the same player).
      // Only wipe calibration if the new face is far away.
      const newPoints = Array.isArray(picked.points_array) ? picked.points_array : [];
      const newNose = normalizeUvPoint(newPoints[46]);
      const newRect = normalizeRect(picked.rect, null);
      const newCenter = newNose || (newRect ? newRect.center : null);
      const samePlace =
        lastCenterUv &&
        newCenter &&
        Math.hypot((newCenter.x - lastCenterUv.x) * 0.5625, newCenter.y - lastCenterUv.y) < 0.22;
      if (!samePlace) {
        forgetFace();
      }
    }
    let face = null;
    if (picked) {
      lockedId = picked.ID;
      missingSeconds = 0;
      face = normalizeFace(picked, dt);
    } else if (lockedId !== null) {
      missingSeconds += step;
      if (missingSeconds <= lostGraceSeconds && lastFace) {
        face = lastFace;
      } else if (missingSeconds > lostGraceSeconds) {
        forgetFace();
      }
    }
    return {
      face: face,
      faceCount: faces.length,
      tracking: face ? 'TRACKING' : 'LOST',
      calibrated: restSeconds >= calibrateSeconds,
    };
  }

  function recalibrate() {
    rest = {yaw: 0, pitch: 0, roll: 0};
    restSeconds = 0;
  }

  return {
    update: update,
    reset: forgetFace,
    recalibrate: recalibrate,
    toScreenPoint: toScreenPoint,
    toNdc: toNdc,
  };
}

module.exports = {
  FACE_ACTION_NAMES: FACE_ACTION_NAMES,
  FACE_EXPRESSION_NAMES: FACE_EXPRESSION_NAMES,
  FACE_POINT_COUNT: FACE_POINT_COUNT,
  createFaceInput: createFaceInput,
  toNdc: toNdc,
  toScreenPoint: toScreenPoint,
};
