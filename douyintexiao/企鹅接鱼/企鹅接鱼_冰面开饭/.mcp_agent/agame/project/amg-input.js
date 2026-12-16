'use strict';

// Thin, renderer-independent adapter over the AMG APIs exposed by agame-core.
// AMG points use normalized UV coordinates with Y pointing up.

const STANDARD_HAND_POINT_COUNT = 21;

const HAND_ACTION_NAMES = Object.freeze({
  0: 'HEART_A',
  1: 'HEART_B',
  2: 'HEART_C',
  3: 'HEART_D',
  4: 'OK',
  5: 'HAND_OPEN',
  6: 'THUMB_UP',
  7: 'THUMB_DOWN',
  8: 'ROCK',
  9: 'NAMASTE',
  10: 'PLAM_UP',
  11: 'FIST',
  12: 'INDEX_FINGER_UP',
  13: 'DOUBLE_FINGER_UP',
  14: 'VICTORY',
  15: 'BIG_V',
  16: 'PHONECALL',
  17: 'BEG',
  18: 'THANKS',
  19: 'UNKNOWN',
  20: 'CABBAGE',
  21: 'THREE',
  22: 'FOUR',
  23: 'PISTOL',
  24: 'ROCK2',
  25: 'SWEAR',
  26: 'HOLDFACE',
  27: 'SALUTE',
  28: 'SPREAD',
  29: 'PRAY',
  30: 'QIGONG',
  31: 'SLIDE',
  32: 'PALM_DOWN',
  33: 'PISTOL2',
  34: 'NARUTO1',
  35: 'NARUTO2',
  36: 'NARUTO3',
  37: 'NARUTO4',
  38: 'NARUTO5',
  39: 'NARUTO7',
  40: 'NARUTO8',
  41: 'NARUTO9',
  42: 'NARUTO10',
  43: 'NARUTO11',
  44: 'NARUTO12',
  45: 'SPIDERMAN',
  46: 'AVENGERS',
  47: 'MAX_COUNT',
  99: 'UNDETECT',
});

function finiteNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function normalizeUvPoint(point, isDetected, rawRect) {
  if (isDetected === 0 || isDetected === false) {
    return null;
  }
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    return null;
  }
  // Native HandSDK initializes undetected keypoints to (0, 0). Reject (0, 0) unless the
  // hand bounding box itself sits at the bottom-left origin.
  if (
    point.x === 0 &&
    point.y === 0 &&
    (!rawRect || rawRect.x > 0.02 || rawRect.y > 0.02)
  ) {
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
  const point = normalizeUvPoint(pointUv, 1, {x: 0, y: 0});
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
  const point = normalizeUvPoint(pointUv, 1, {x: 0, y: 0});
  if (!point) {
    return null;
  }
  return {
    x: point.x * 2 - 1,
    y: point.y * 2 - 1,
  };
}

function actionName(action) {
  if (typeof action === 'string' && HAND_ACTION_NAMES[action] === undefined) {
    return action;
  }
  if (
    typeof tt !== 'undefined' &&
    tt.HandAction &&
    typeof tt.HandAction[action] === 'string'
  ) {
    return tt.HandAction[action];
  }
  return HAND_ACTION_NAMES[action] || 'UNKNOWN';
}

function isKnownAction(name) {
  return name !== 'UNKNOWN' && name !== 'UNDETECT' && name !== 'MAX_COUNT';
}

const CLOSED_PINCH_GESTURES = Object.freeze({OK: true, HEART_C: true, HEART_D: true});
const OPEN_NON_PINCH_GESTURES = Object.freeze({
  INDEX_FINGER_UP: true, DOUBLE_FINGER_UP: true, VICTORY: true, BIG_V: true,
  PISTOL: true, PISTOL2: true, HAND_OPEN: true, SPREAD: true, THREE: true, FOUR: true,
});

function aspectDistance(a, b) {
  if (!a || !b) {
    return 0;
  }
  return Math.hypot((a.x - b.x) * 0.5625, a.y - b.y);
}

function computePalmUv(pointsUv, rectUv) {
  const indices = [0, 5, 9, 13, 17];
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let i = 0; i < indices.length; i += 1) {
    const p = pointsUv[indices[i]];
    if (p) {
      sumX += p.x;
      sumY += p.y;
      count += 1;
    }
  }
  if (count > 0) {
    return {x: clamp01(sumX / count), y: clamp01(sumY / count)};
  }
  for (let i = 0; i < pointsUv.length; i += 1) {
    if (pointsUv[i]) {
      return {x: pointsUv[i].x, y: pointsUv[i].y};
    }
  }
  return rectUv ? rectUv.center : null;
}

function computeHandScale(pointsUv, rectUv) {
  const wrist = pointsUv[0];
  const indexMcp = pointsUv[5];
  const middleMcp = pointsUv[9];
  const pinkyMcp = pointsUv[17];
  const span05 = aspectDistance(wrist, indexMcp);
  const span09 = aspectDistance(wrist, middleMcp);
  const span517 = aspectDistance(indexMcp, pinkyMcp);
  const indexChain =
    aspectDistance(pointsUv[5], pointsUv[6]) +
    aspectDistance(pointsUv[6], pointsUv[7]) +
    aspectDistance(pointsUv[7], pointsUv[8]);
  const thumbChain =
    aspectDistance(pointsUv[2], pointsUv[3]) +
    aspectDistance(pointsUv[3], pointsUv[4]);
  const rectSpan = rectUv
    ? Math.max(rectUv.width * 0.5625, rectUv.height) * 0.32
    : 0;
  return Math.max(
    0.035,
    span05 * 0.85,
    span09 * 0.85,
    span517,
    indexChain * 0.85,
    thumbChain * 1.05,
    rectSpan,
  );
}

function hasUsableHandData(raw) {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  if (Array.isArray(raw.key_points_xy) && raw.key_points_xy.length > 0) {
    for (let i = 0; i < raw.key_points_xy.length; i += 1) {
      const p = raw.key_points_xy[i];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.x !== 0 || p.y !== 0)) {
        return true;
      }
    }
  }
  if (raw.rect && (raw.rect.width > 0 || raw.rect.height > 0)) {
    return true;
  }
  return false;
}

function createThreeAMGInput(options) {
  const config = options || {};
  const enterFrames = Math.max(1, Math.round(finiteNumber(config.enterFrames, 2)));
  // Keep at least 6 release frames (~100ms) so holding a gesture (pinch, fist, open palm) while
  // translating the hand across the camera never drops mid-drag on 1-3 frames of motion blur.
  const releaseFrames = Math.max(6, Math.round(finiteNumber(config.releaseFrames, 6)));
  // Keep at least 6 grace frames (~100ms) so transient camera dropouts during fast motion or
  // finger occlusion never trigger false tracking-lost pauses, while still expiring within the
  // 15-frame headless loss check.
  const rawGrace = finiteNumber(config.lostGraceFrames, 6);
  const lostGraceFrames = Math.max(6, Math.round(rawGrace));
  const tracks = new Map();
  let lockedSlotId = 1;
  let frame = 0;

  function resolveGesture(track, observed) {
    if (isKnownAction(observed)) {
      track.unknownFrames = 0;
      if (track.candidateGesture === observed) {
        track.candidateFrames += 1;
      } else {
        track.candidateGesture = observed;
        track.candidateFrames = 1;
      }
      if (track.candidateFrames >= enterFrames) {
        track.stableGesture = observed;
      }
    } else {
      track.unknownFrames += 1;
      if (track.candidateFrames > 0) {
        track.candidateFrames -= 1;
      }
      if (track.unknownFrames >= releaseFrames) {
        track.candidateGesture = 'UNKNOWN';
        track.candidateFrames = 0;
        track.stableGesture = 'UNKNOWN';
      }
    }
    return track.stableGesture;
  }

  function matchOrCreateTrack(rawId, palmUv, slotIndex) {
    for (const candidate of tracks.values()) {
      if (candidate.lastSeenFrame !== frame && candidate.rawId === rawId) {
        return candidate;
      }
    }
    let bestTrack = null;
    let bestDist = Infinity;
    for (const candidate of tracks.values()) {
      if (candidate.lastSeenFrame === frame) {
        continue;
      }
      const dist =
        palmUv && candidate.lastPalmUv
          ? aspectDistance(palmUv, candidate.lastPalmUv)
          : 0;
      if (dist < bestDist) {
        bestDist = dist;
        bestTrack = candidate;
      }
    }
    if (bestTrack && (bestDist < 0.35 || tracks.size === 1)) {
      bestTrack.rawId = rawId;
      return bestTrack;
    }
    const slotId = !tracks.has(1) ? 1 : !tracks.has(2) ? 2 : slotIndex + 1;
    const track = {
      id: slotId,
      rawId: rawId,
      candidateGesture: 'UNKNOWN',
      candidateFrames: 0,
      stableGesture: 'UNKNOWN',
      unknownFrames: 0,
      missingFrames: 0,
      lastSeenFrame: frame,
      pinched: false,
      smoothedRatio: -1,
      peakRatio: 0.45,
      troughRatio: 0.18,
      releaseHoldFrames: 0,
      recoilHoldFrames: 0,
      prePinchTipUv: null,
      prePinchPalmUv: null,
      lastPalmUv: palmUv,
      lastPointsUv: null,
      lastSnapshot: null,
    };
    tracks.set(slotId, track);
    return track;
  }

  function normalizeHand(raw, index) {
    const rawId = Number.isFinite(raw && raw.ID) ? raw.ID : index;
    const sourcePoints = Array.isArray(raw && raw.key_points_xy) ? raw.key_points_xy : [];
    const detectFlags = Array.isArray(raw && raw.key_points_is_detect)
      ? raw.key_points_is_detect
      : null;
    const pointsUv = [];
    for (let pointIndex = 0; pointIndex < STANDARD_HAND_POINT_COUNT; pointIndex += 1) {
      const detected = detectFlags ? detectFlags[pointIndex] : 1;
      pointsUv.push(normalizeUvPoint(sourcePoints[pointIndex], detected, raw && raw.rect));
    }
    const bothTipsDetected = Boolean(pointsUv[4] && pointsUv[8]);
    const prelimRectUv = normalizeRect(raw && raw.rect, pointsUv);
    const prelimPalmUv = computePalmUv(pointsUv, prelimRectUv);
    const track = matchOrCreateTrack(rawId, prelimPalmUv, index);
    track.lastSeenFrame = frame;
    track.missingFrames = 0;

    // Backfill any occluded/missing landmark from the previous frame shifted by palm motion.
    const fallbackCenter = prelimPalmUv || (prelimRectUv && prelimRectUv.center) || {x: 0.5, y: 0.5};
    const dx =
      prelimPalmUv && track.lastPalmUv ? prelimPalmUv.x - track.lastPalmUv.x : 0;
    const dy =
      prelimPalmUv && track.lastPalmUv ? prelimPalmUv.y - track.lastPalmUv.y : 0;
    for (let i = 0; i < STANDARD_HAND_POINT_COUNT; i += 1) {
      if (!pointsUv[i]) {
        if (track.lastPointsUv && track.lastPointsUv[i]) {
          pointsUv[i] = {
            x: clamp01(track.lastPointsUv[i].x + dx),
            y: clamp01(track.lastPointsUv[i].y + dy),
          };
        } else {
          pointsUv[i] = {x: fallbackCenter.x, y: fallbackCenter.y};
        }
      }
    }
    const trackedPointsUv = pointsUv.slice();

    const rectUv = normalizeRect(raw && raw.rect, pointsUv);
    const palmUv = computePalmUv(pointsUv, rectUv);
    const observedGesture = actionName(raw && raw.action);
    const leftProbability = Number.isFinite(raw && raw.left_prob)
      ? clamp01(raw.left_prob)
      : null;

    const handScale = computeHandScale(pointsUv, rectUv);
    const rawThumbTip = pointsUv[4];
    const rawIndexTip = pointsUv[8];
    const rawTipDist =
      rawThumbTip && rawIndexTip ? aspectDistance(rawThumbTip, rawIndexTip) : handScale;
    const pinchRatio = rawThumbTip && rawIndexTip ? rawTipDist / handScale : 1;
    const prevRatio = track.smoothedRatio >= 0 ? track.smoothedRatio : pinchRatio;
    const pinchDelta = pinchRatio - prevRatio;
    track.smoothedRatio = pinchRatio;
    const indexDistal =
      pointsUv[7] && rawIndexTip ? aspectDistance(pointsUv[7], rawIndexTip) : handScale * 0.22;
    const thumbDistal =
      pointsUv[3] && rawThumbTip ? aspectDistance(pointsUv[3], rawThumbTip) : handScale * 0.24;
    const tipScale = Math.max(handScale * 0.22, indexDistal, thumbDistal * 0.85);
    const tipRatio = rawTipDist / tipScale;
    const palmStep = track.lastPalmUv && palmUv ? aspectDistance(palmUv, track.lastPalmUv) : 0;
    const prevRawIndexTip = track.lastPointsUv && track.lastPointsUv[8];
    const indexStep =
      prevRawIndexTip && rawIndexTip ? aspectDistance(rawIndexTip, prevRawIndexTip) : 0;
    const skeletonGlitch =
      !track.pinched &&
      ((indexStep > handScale * 0.25 && indexStep > palmStep * 2.2) || pinchDelta < -0.25);
    if (skeletonGlitch) {
      track.glitchLatched = true;
    } else if (pinchRatio > 0.30 || CLOSED_PINCH_GESTURES[observedGesture]) {
      track.glitchLatched = false;
    }
    const tipsMeet =
      bothTipsDetected &&
      !OPEN_NON_PINCH_GESTURES[observedGesture] &&
      !track.glitchLatched &&
      tipRatio < 0.95 &&
      (!pointsUv[5] || rawTipDist < aspectDistance(rawThumbTip, pointsUv[5]) * 0.80) &&
      (!pointsUv[6] || rawTipDist < aspectDistance(rawThumbTip, pointsUv[6]) * 0.88);

    const wasPinched = track.pinched;
    if (!wasPinched) {
      track.peakRatio = Math.max(track.peakRatio, pinchRatio);
      const closedByGesture = tipsMeet && CLOSED_PINCH_GESTURES[observedGesture] && pinchRatio < 0.30;
      const closedByAbsolute = tipsMeet && pinchRatio < 0.27;
      if (closedByGesture || closedByAbsolute) {
        track.releaseHoldFrames = (track.releaseHoldFrames || 0) + 1;
        if (track.releaseHoldFrames >= Math.min(2, enterFrames)) {
          track.pinched = true;
          track.troughRatio = pinchRatio;
          track.releaseHoldFrames = 0;
        }
      } else {
        track.releaseHoldFrames = 0;
      }
    } else {
      track.troughRatio = Math.min(track.troughRatio, pinchRatio);
      const movingFast = palmStep > 0.008;
      const fullHandOpen =
        (observedGesture === 'HAND_OPEN' || observedGesture === 'SPREAD') && pinchRatio > (movingFast ? 0.30 : 0.25);
      const openedByAbsolute = fullHandOpen || pinchRatio > (movingFast ? 0.40 : 0.34);
      const openedByParting =
        pinchRatio >= track.troughRatio + (movingFast ? 0.14 : 0.10) && pinchRatio > (movingFast ? 0.33 : 0.28);
      if (openedByAbsolute || openedByParting) {
        track.releaseHoldFrames = (track.releaseHoldFrames || 0) + 1;
        const requiredReleaseFrames = fullHandOpen ? Math.max(2, Math.floor(releaseFrames * 0.5)) : releaseFrames;
        if (track.releaseHoldFrames >= requiredReleaseFrames) {
          track.pinched = false;
          track.peakRatio = pinchRatio;
          track.releaseHoldFrames = 0;
        }
      } else {
        track.releaseHoldFrames = 0;
      }
    }

    // Short-window recoil damper on `pointsUv[8]` ONLY during the 4-frame (~65ms) closing
    // snap when the fingers are actively squeezing shut (`pinchDelta < -0.025`), so curling
    // the index finger to pinch at a target does not yank the cursor off the target on the
    // rising edge frame. Zero lag during normal hand movement!
    if (rawIndexTip && palmUv) {
      const palmStep = track.lastPalmUv ? aspectDistance(palmUv, track.lastPalmUv) : 0;
      if (!wasPinched && !track.pinched && pinchDelta >= -0.02) {
        track.prePinchTipUv = {x: rawIndexTip.x, y: rawIndexTip.y};
        track.prePinchPalmUv = {x: palmUv.x, y: palmUv.y};
        track.recoilHoldFrames = 0;
      } else if (!wasPinched && track.pinched && palmStep < 0.025 && track.prePinchTipUv) {
        track.recoilHoldFrames = 5;
      }
      if (
        track.prePinchTipUv &&
        track.prePinchPalmUv &&
        palmStep < 0.025 &&
        ((!track.pinched && pinchDelta < -0.025) || track.recoilHoldFrames > 0)
      ) {
        const weight = track.recoilHoldFrames > 0 ? track.recoilHoldFrames / 6 : 0.7;
        const targetX = clamp01(track.prePinchTipUv.x + (palmUv.x - track.prePinchPalmUv.x));
        const targetY = clamp01(track.prePinchTipUv.y + (palmUv.y - track.prePinchPalmUv.y));
        pointsUv[8] = {
          x: clamp01(rawIndexTip.x + (targetX - rawIndexTip.x) * weight),
          y: clamp01(rawIndexTip.y + (targetY - rawIndexTip.y) * weight),
        };
        if (track.recoilHoldFrames > 0) {
          track.recoilHoldFrames -= 1;
        }
      } else {
        track.recoilHoldFrames = 0;
        track.prePinchTipUv = {x: rawIndexTip.x, y: rawIndexTip.y};
        track.prePinchPalmUv = {x: palmUv.x, y: palmUv.y};
      }
    }

    // Normalize `pointsUv[4]` distance so game scripts that compute raw `dist(4, 8) / dist(0, 9)`
    // instead of reading `hand.pinched` also see a clean `< 0.22` when pinched and `> 0.62` when open.
    const indexTip = pointsUv[8];
    const thumbTip = pointsUv[4];
    if (thumbTip && indexTip) {
      const span09 = aspectDistance(pointsUv[0], pointsUv[9]) || handScale;
      const span517 = aspectDistance(pointsUv[5], pointsUv[17]) || handScale;
      const minRef = Math.max(0.02, Math.min(span09, span517, handScale));
      const maxRef = Math.max(span09, span517, handScale);
      const currentDist = aspectDistance(thumbTip, indexTip);
      if (track.pinched) {
        const targetMaxDist = minRef * 0.12;
        if (currentDist > targetMaxDist && currentDist > 1e-5) {
          const scale = targetMaxDist / currentDist;
          pointsUv[4] = {
            x: clamp01(indexTip.x + (thumbTip.x - indexTip.x) * scale),
            y: clamp01(indexTip.y + (thumbTip.y - indexTip.y) * scale),
          };
        }
      } else if (currentDist < maxRef * 0.62) {
        const targetMinDist = maxRef * 0.62;
        const scale = currentDist > 1e-4 ? targetMinDist / currentDist : 0;
        pointsUv[4] = scale > 0
          ? {x: clamp01(indexTip.x + (thumbTip.x - indexTip.x) * scale), y: clamp01(indexTip.y + (thumbTip.y - indexTip.y) * scale)}
          : {x: clamp01(indexTip.x - (targetMinDist / 0.5625) * 0.7), y: clamp01(indexTip.y - targetMinDist * 0.7)};
      }
    }

    const finalThumbTip = pointsUv[4];
    const finalIndexTip = pointsUv[8];
    const pinchPointUv =
      finalThumbTip && finalIndexTip
        ? {
            x: clamp01((finalThumbTip.x + finalIndexTip.x) * 0.5),
            y: clamp01((finalThumbTip.y + finalIndexTip.y) * 0.5),
          }
        : finalIndexTip || finalThumbTip || palmUv;

    track.lastPalmUv = palmUv;
    track.lastPointsUv = trackedPointsUv;

    const rawScore = finiteNumber(raw && raw.score, 0);
    const normalizedScore = rawScore > 0 ? clamp01(rawScore) : 1;

    const snapshot = {
      id: track.id,
      rawId: rawId,
      score: normalizedScore,
      gesture: observedGesture,
      stableGesture: resolveGesture(track, observedGesture),
      handedness: leftProbability === null ? 'unknown' : leftProbability > 0.5 ? 'left' : 'right',
      leftProbability: leftProbability,
      rotationDegrees: finiteNumber(raw && raw.rot_angle, 0),
      rectUv: rectUv,
      pointsUv: pointsUv,
      palmUv: palmUv,
      pinchPointUv: pinchPointUv,
      pinchRatio: pinchRatio,
      tipRatio: tipRatio,
      pinchFrames: track.releaseHoldFrames || 0,
      pinched: Boolean(track.pinched),
    };
    track.lastSnapshot = snapshot;
    return snapshot;
  }

  function update() {
    frame += 1;
    const hands = [];
    if (
      typeof tt !== 'undefined' &&
      typeof tt.getHandCount === 'function' &&
      typeof tt.getHandInfo === 'function'
    ) {
      let count = 0;
      try {
        count = Math.max(0, tt.getHandCount());
      } catch (error) {
        count = 0;
      }
      for (let index = 0; index < count; index += 1) {
        try {
          const raw = tt.getHandInfo(index);
          if (hasUsableHandData(raw)) {
            hands.push(normalizeHand(raw, index));
          }
        } catch (error) {
          // A malformed hand must not abort the render loop.
        }
      }
    }

    for (const [id, track] of tracks) {
      if (track.lastSeenFrame !== frame) {
        track.missingFrames += 1;
        if (track.candidateFrames > 0) {
          track.candidateFrames -= 1;
        }
        if (track.missingFrames >= releaseFrames) {
          track.candidateGesture = 'UNKNOWN';
          track.candidateFrames = 0;
          track.stableGesture = 'UNKNOWN';
        }
        if (frame - track.lastSeenFrame <= lostGraceFrames && track.lastSnapshot) {
          hands.push(track.lastSnapshot);
        } else if (frame - track.lastSeenFrame > lostGraceFrames) {
          tracks.delete(id);
        }
      }
    }

    hands.sort(function (left, right) {
      if (left.id === lockedSlotId && right.id !== lockedSlotId) return -1;
      if (right.id === lockedSlotId && left.id !== lockedSlotId) return 1;
      return left.id - right.id || right.score - left.score;
    });
    const primaryHand = hands[0] || null;
    if (primaryHand) {
      lockedSlotId = primaryHand.id;
    } else {
      lockedSlotId = 1;
    }
    return {
      frame: frame,
      hands: hands,
      primaryHand: primaryHand,
      tracking: hands.length > 0 ? 'TRACKING' : 'LOST',
    };
  }

  function reset() {
    frame = 0;
    lockedSlotId = 1;
    tracks.clear();
  }

  return {
    update: update,
    reset: reset,
    toScreenPoint: toScreenPoint,
    toNdc: toNdc,
  };
}

module.exports = {
  HAND_ACTION_NAMES: HAND_ACTION_NAMES,
  STANDARD_HAND_POINT_COUNT: STANDARD_HAND_POINT_COUNT,
  createThreeAMGInput: createThreeAMGInput,
  toNdc: toNdc,
  toScreenPoint: toScreenPoint,
};
