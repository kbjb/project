'use strict';

const AGAME_EVIDENCE_EVENT = 0x10003;

function hashSeed(value) {
  const text = String(value == null ? 'agame' : value);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 0x6d2b79f5;
}

function readGameConfig() {
  try {
    const fs = typeof tt !== 'undefined' && tt.getFileSystemManager ? tt.getFileSystemManager() : null;
    const parsed = fs && fs.readFileSync ? JSON.parse(fs.readFileSync('game.config.json', 'utf8')) : null;
    return parsed || {};
  } catch (error) {
    return {};
  }
}

function createExperienceRuntime(options) {
  const config = options || {};
  const seed = hashSeed(config.seed);
  const maxEvents = Math.max(16, Math.round(Number(config.maxEvents) || 160));
  const onEvent = typeof config.onEvent === 'function' ? config.onEvent : null;
  const gameConfig = readGameConfig();
  const configuredContract = gameConfig.experienceContract && typeof gameConfig.experienceContract === 'object'
    ? gameConfig.experienceContract
    : {};
  const contract = Object.assign({}, config.contract || configuredContract);
  const buildId = gameConfig._agameBuildId;
  let randomState = seed;
  let runSequence = 0;
  let eventSequence = 0;
  let runId = '';
  let currentState = 'IDLE';
  let lastInputSequence = null;
  let cycleCount = 0;
  let events = [];

  function random() {
    randomState += 0x6d2b79f5;
    let value = randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function emit(type, details) {
    eventSequence += 1;
    const event = {
      sequence: eventSequence,
      runId: runId,
      type: type,
      state: currentState,
      details: details || {},
    };
    events.push(event);
    if (events.length > maxEvents) {
      events.shift();
    }
    // The sandbox console is not part of the APJS script context, so logging here can
    // never reach the editor console. emitEventToEffect is the only way out of the sandbox.
    // Skip on real mobile / agame-core runtime: 0x10003 has no listener there, and each
    // emitEventToEffect goes through a synchronous invokeSync bridge that stalls the JS thread
    // when called from touchmove or every-frame game logic.
    const isRealHostRuntime =
      typeof globalThis !== 'undefined' &&
      Boolean(globalThis.TTMinis || globalThis.krypton || globalThis.kryptonGlobal || typeof napi !== 'undefined');
    if (
      !isRealHostRuntime &&
      typeof tt !== 'undefined' &&
      typeof tt.emitEventToEffect === 'function'
    ) {
      try {
        tt.emitEventToEffect(AGAME_EVIDENCE_EVENT, JSON.stringify(event));
      } catch (_error) {
        // Hosts without the relay simply drop the event; the gate does not depend on it.
      }
    }
    if (onEvent) {
      onEvent(event);
    }
    return event;
  }

  function startRun(reason) {
    runSequence += 1;
    eventSequence = 0;
    randomState = seed;
    runId = seed.toString(16) + '-' + runSequence;
    currentState = 'BOOT';
    lastInputSequence = null;
    cycleCount = 0;
    events = [];
    return emit('BOOT', {reason: reason || 'start', contract: contract, buildId: buildId});
  }

  function ready(details) {
    currentState = 'READY';
    return emit('READY', details);
  }

  function state(name, details) {
    currentState = String(name || 'UNKNOWN');
    return emit('STATE', details);
  }

  function input(kind, details) {
    const actionId = runId + ':' + (eventSequence + 1);
    const event = emit('INPUT', {kind: kind, value: details || {}, actionId: actionId});
    lastInputSequence = event.sequence;
    return event;
  }

  function effect(kind, details) {
    const inputEvent = events.find(function (event) {
      return event.sequence === lastInputSequence && event.type === 'INPUT';
    });
    return emit('EFFECT', {
      kind: kind,
      value: details || {},
      causedBy: lastInputSequence,
      actionId: inputEvent && inputEvent.details.actionId,
    });
  }

  function recover(kind, details) {
    lastInputSequence = null;
    return emit('RECOVERY', {
      kind: kind,
      policy: contract.recoveryPolicy,
      value: details || {},
    });
  }

  function cycle(kind, details) {
    cycleCount += 1;
    return emit('CYCLE', {kind: kind, count: cycleCount, value: details || {}});
  }

  function complete(outcome, details) {
    currentState = 'COMPLETE';
    return emit('COMPLETE', {outcome: outcome, value: details || {}});
  }

  function progress(value, details) {
    return emit('PROGRESS', {value: value, details: details || {}});
  }

  function escalate(level, details) {
    return emit('ESCALATION', {level: level, details: details || {}});
  }

  function sample(metrics) {
    return emit('HEALTH', metrics);
  }

  function renderReady(details) {
    return emit('RENDER_READY', details);
  }

  function gesturePhase(phase, details) {
    return emit('GESTURE_PHASE', {
      phase: phase,
      value: details || {},
    });
  }

  function hitAttempt(hit, details) {
    return emit('HIT_ATTEMPT', {
      hit: Boolean(hit),
      value: details || {},
    });
  }

  function boundsSample(details) {
    return emit('BOUNDS_SAMPLE', details);
  }

  function snapshot() {
    return {
      runId: runId,
      state: currentState,
      contract: Object.assign({}, contract),
      cycleCount: cycleCount,
      events: events.slice(),
    };
  }

  return {
    startRun: startRun,
    ready: ready,
    state: state,
    input: input,
    effect: effect,
    recover: recover,
    cycle: cycle,
    progress: progress,
    escalate: escalate,
    complete: complete,
    sample: sample,
    renderReady: renderReady,
    gesturePhase: gesturePhase,
    hitAttempt: hitAttempt,
    boundsSample: boundsSample,
    random: random,
    snapshot: snapshot,
  };
}

module.exports = {
  createExperienceRuntime: createExperienceRuntime,
};
