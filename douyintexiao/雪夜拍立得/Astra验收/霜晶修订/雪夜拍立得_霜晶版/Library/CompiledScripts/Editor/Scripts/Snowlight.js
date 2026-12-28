const APJS = globalThis.orion['@orion/orion-sdk/EditorFramework'].APJS;

const {BasicScriptNode} = require('../BasicScriptNode');
const {
  customNode,
  component,
  input,
  output,
  serializeSceneObjectFlag,
  serializeProperty,
  label, readOnly, slider, spinBox, dropDown,
  textArea, header, showIf, tooltip, separator,
  space, groupBegin, groupEnd, disablePin,
} = require('../OrionDecorators');

"use strict";
// Snowlight V8 · Christmas for two. Native APJS; input, wardrobe selector, then scene component.
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Snowlight = void 0;
const AV_WIDTH = 720, AV_HEIGHT = 1280, AV_DWELL = .450, AV_PALM = .220, AV_RELEASE = .180;
const AV_GAP = .074, AV_FRAME = .115;
function avRoot(x, y) { return Math.sqrt(x * x + y * y); }
function avDist(a, b) { return avRoot(a.x - b.x, a.y - b.y); }
function avCos(x, y, u, v) {
    return Math.max(-1, Math.min(1, (x * u + y * v) / Math.max(.0001, avRoot(x, y) * avRoot(u, v))));
}
function avPoints(h) {
    const src = h.landmarks;
    if (!src || src.length < 21)
        return null;
    const p = [];
    for (let i = 0; i < 21; ++i) {
        const q = src[i];
        if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y) || q.x < -.33 || q.x > 1.33 || q.y < -.33 || q.y > 1.33)
            return null;
        p.push({ x: (q.x - .5) * AV_WIDTH, y: (q.y - .5) * AV_HEIGHT });
    }
    return p;
}
function avFinger(p, i, ax, ay) {
    const x = p[i + 1].x - p[i].x, y = p[i + 1].y - p[i].y, u = p[i + 2].x - p[i + 1].x, v = p[i + 2].y - p[i + 1].y;
    const r = p[i + 3].x - p[i + 2].x, s = p[i + 3].y - p[i + 2].y, dx = x + u + r, dy = y + v + s;
    const len = avRoot(x, y) + avRoot(u, v) + avRoot(r, s), reach = avRoot(dx, dy);
    return { dx, dy, reach, straight: reach / Math.max(.01, len), kink: Math.min(avCos(x, y, u, v), avCos(u, v, r, s)),
        forward: dx * ax + dy * ay };
}
// Never gate on getHandType, palm orientation or the sign of a screen delta.
// A native Victory relaxes foreshortening limits, but is not a shortcut for
// folded fingers, the thumb, non-crossing, or a real V aperture.
function avInspect(h, p) {
    if (!Number.isFinite(h.ID) || h.ID === -1)
        return null;
    const nativeV = h.action === APJS.HandAction.Victory;
    const height = avDist(p[9], p[0]), size = Math.max(avDist(p[5], p[17]), .74 * height);
    if (height < 18 || height > 510 || size < 15 || size > height * 2.15)
        return null;
    const ax = (p[9].x - p[0].x) / height, ay = (p[9].y - p[0].y) / height;
    const index = avFinger(p, 5, ax, ay), middle = avFinger(p, 9, ax, ay);
    const long = (f) => f.reach > size * (nativeV ? .46 : .55) && f.reach < 2.55 * size &&
        f.straight > (nativeV ? .83 : .91) && f.kink > (nativeV ? .25 : .57) && f.forward > f.reach * (nativeV ? .39 : .53);
    const ratio = index.reach / Math.max(.1, middle.reach);
    if (!long(index) || !long(middle) || ratio < .58 || ratio > 1.41)
        return null;
    const length = .5 * (index.reach + middle.reach);
    const folded = (i) => {
        const f = avFinger(p, i, ax, ay);
        return f.forward < length * (nativeV ? .46 : .35) && f.reach < Math.max(length * .72, size * .57) &&
            (f.straight < (nativeV ? .89 : .83) || f.kink < .31 || avDist(p[i + 3], p[0]) < height * 1.10);
    };
    if (!folded(13) || !folded(17))
        return null;
    const spread = avDist(p[8], p[12]), base = avDist(p[5], p[9]);
    const angle = Math.acos(avCos(index.dx, index.dy, middle.dx, middle.dy)) * 180 / Math.PI;
    if (angle < (nativeV ? 6 : 10) || angle > (nativeV ? 72 : 64) || spread < Math.max(size * (nativeV ? .195 : .28), base * .93) || spread > size * 1.52)
        return null;
    // A crossed pair also has an angle. Compare aperture and knuckle order
    // on the transverse palm axis, which flips twice when the image mirrors.
    const tips = (p[8].x - p[12].x) * ay - (p[8].y - p[12].y) * ax;
    const roots = (p[5].x - p[9].x) * ay - (p[5].y - p[9].y) * ax;
    if (tips * roots < -.009 * size * size || Math.abs(tips) < size * (nativeV ? .135 : .21))
        return null;
    const thumb = (p[4].x - p[9].x) * ax + (p[4].y - p[9].y) * ay;
    const cx = .5 * (p[0].x + p[9].x), cy = .5 * (p[0].y + p[9].y);
    if (thumb > height * .24 || avRoot(p[4].x - cx, p[4].y - cy) > size * (nativeV ? .98 : .86) ||
        (avDist(p[4], p[2]) > size * .59 && avDist(p[4], p[9]) > size * .78))
        return null;
    const x = .5 * (p[8].x + p[12].x), y = .5 * (p[8].y + p[12].y);
    if (Math.abs(x) > AV_WIDTH * .5 || Math.abs(y) > AV_HEIGHT * .5)
        return null;
    return { id: h.ID, x, y, wx: p[0].x, wy: p[0].y, size, angle, nativeV,
        score: (nativeV ? .35 : 0) + .5 * (index.straight + middle.straight) + .19 * Math.min(1, size / 92) };
}
function inspectVictoryV7(h) {
    const p = avPoints(h);
    return p ? avInspect(h, p) : null;
}
function avPalm(h, p) {
    if (h.action !== APJS.HandAction.HandOpen && h.action !== APJS.HandAction.Spread)
        return null;
    if (!p) {
        // Some devices supply a palm classification before 2-D landmarks.
        // Keep the native fallback but never transfer its elapsed time to a V.
        return { id: h.ID, wx: 0, wy: 0, size: 0 };
    }
    const height = avDist(p[9], p[0]), size = Math.max(.74 * height, avDist(p[5], p[17]));
    if (height < 18 || size < 15 || height > 510)
        return null;
    const ax = (p[9].x - p[0].x) / height, ay = (p[9].y - p[0].y) / height;
    const ring = avFinger(p, 13, ax, ay), little = avFinger(p, 17, ax, ay);
    // Even a stale "HandOpen" cannot steal a developing V or a fist.
    if (ring.forward < .26 * size || little.forward < .14 * size || ring.straight < .69 || little.straight < .58)
        return null;
    return { id: h.ID, wx: p[0].x, wy: p[0].y, size };
}
function avSame(a, b, dt) {
    if (a.id !== b.id)
        return false;
    if (a.size === 0 || b.size === 0)
        return true;
    const small = Math.min(a.size, b.size), large = Math.max(a.size, b.size);
    return large <= small * 1.95 && avRoot(a.wx - b.wx, a.wy - b.wy) <= Math.max(34, small * .77) + 480 * dt;
}
function handEllipseV7(r, i) {
    const h = r && i >= 0 && i < r.getHand2DCount() ? r.getHand2DInfo(i) : null;
    if (!h)
        return [0, 0, 0, 0];
    const p = avPoints(h);
    if (p) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const q of p) {
            x0 = Math.min(x0, q.x);
            x1 = Math.max(x1, q.x);
            y0 = Math.min(y0, q.y);
            y1 = Math.max(y1, q.y);
        }
        if (x1 - x0 > 5 && y1 - y0 > 5)
            return [AV_WIDTH * .5 + .5 * (x0 + x1), AV_HEIGHT * .5 - .5 * (y0 + y1), .64 * (x1 - x0) + 8, .64 * (y1 - y0) + 8];
    }
    const a = h.rect;
    if (!a || ![a.x, a.y, a.width, a.height].every(Number.isFinite) || a.width < .008 || a.height < .008)
        return [0, 0, 0, 0];
    return [AV_WIDTH * (a.x + a.width * .5), AV_HEIGHT * (1 - a.y - a.height * .5), AV_WIDTH * a.width * .63 + 4, AV_HEIGHT * a.height * .63 + 4];
}
class VictoryV7 {
    constructor() {
        this.hand = null;
        this.x = 0;
        this.y = 0;
        this.held = 0;
        this.missing = 0;
        this.palm = null;
        this.open = 0;
        this.latch = false;
        this.released = 0;
        this.guard = 0;
        this.pitchWait = -1;
    }
    clearV() { this.hand = null; this.held = 0; this.missing = 0; }
    clearPalm() { this.palm = null; this.open = 0; }
    reset() {
        this.clearV();
        this.clearPalm();
        this.x = 0;
        this.y = 0;
        this.latch = false;
        this.released = 0;
        this.guard = 0;
        this.pitchWait = -1;
    }
    sample(r, dt, eligible, victoryOn = true, palmOn = false, pitchReady = false) {
        const safeDelta = Number.isFinite(dt) && dt >= 0 && dt <= AV_FRAME;
        const step = safeDelta ? dt : 0;
        if (!safeDelta || !eligible) {
            this.clearV();
            this.clearPalm();
            this.pitchWait = -1;
            this.guard = 0;
        }
        if (!victoryOn)
            this.clearV();
        if (!palmOn)
            this.clearPalm();
        this.guard = Math.max(0, this.guard - step);
        let best = null, owned = null, open = null;
        let explicitRelease = false, possibleV = false, uncertain = false;
        const count = r ? Math.min(8, r.getHand2DCount()) : 0;
        for (let i = 0; i < count; i++) {
            const h = r.getHand2DInfo(i);
            if (!h || !Number.isFinite(h.ID) || h.ID === -1) {
                uncertain = true;
                continue;
            }
            const p = avPoints(h), v = p && (victoryOn || palmOn) ? avInspect(h, p) : null;
            if (this.hand && h.ID === this.hand.id) {
                if (v)
                    owned = v;
                else if (p)
                    explicitRelease = true;
            }
            if (v) {
                if (victoryOn && (!best || v.score > best.score))
                    best = v;
                continue;
            }
            if (victoryOn && h.action === APJS.HandAction.Victory)
                possibleV = true;
            if (!p && h.action === APJS.HandAction.Victory)
                uncertain = true;
            const a = palmOn ? avPalm(h, p) : null;
            if (a && (!open || (this.palm && a.id === this.palm.id)))
                open = a;
        }
        let trigger = "";
        const wasLatched = this.latch;
        if (this.latch) {
            // Observe releases even during a print. Ineligibility, a delayed frame
            // and a null result are not evidence that the subject lowered a hand.
            if (!r || uncertain || best || open || possibleV || !safeDelta)
                this.released = 0;
            else
                this.released += step;
            if (this.released + 1e-8 >= AV_RELEASE) {
                this.latch = false;
                this.released = 0;
            }
            this.clearV();
            this.clearPalm();
            this.pitchWait = -1;
        }
        if (eligible && !wasLatched) {
            if (this.hand && !owned) {
                // A missing frame may hold the ring, but missing time is never added.
                this.missing += step;
                if (explicitRelease || this.missing > AV_GAP || best) {
                    this.clearV();
                    this.guard = .12;
                }
            }
            const pick = this.hand ? owned : best;
            if (pick) {
                const same = !!this.hand && avSame(this.hand, pick, step + this.missing);
                if (!same)
                    this.held = 0;
                else if (this.missing === 0)
                    this.held += step;
                const k = same ? 1 - Math.exp(-step * 31) : 1;
                this.x += (pick.x - this.x) * k;
                this.y += (pick.y - this.y) * k;
                this.hand = pick;
                this.missing = 0;
                if (this.held + 1e-8 >= AV_DWELL) {
                    this.held = AV_DWELL;
                    trigger = "victory";
                }
            }
            if (this.hand || possibleV || this.guard > 0) {
                this.clearPalm();
                this.pitchWait = -1;
            }
            else {
                if (open) {
                    this.open = this.palm && avSame(this.palm, open, step) ? this.open + step : 0;
                    this.palm = open;
                    if (this.open + 1e-8 >= AV_PALM)
                        trigger = "palm";
                }
                else
                    this.clearPalm();
                // A tilt already passed its 18° / 200ms gate. With no moving hand
                // preserve the original immediate path; otherwise give V priority.
                if (pitchReady && safeDelta)
                    this.pitchWait = count > 0 ? .105 : 0;
                else if (this.pitchWait >= 0)
                    this.pitchWait = Math.max(0, this.pitchWait - step);
                if (this.pitchWait >= 0 && this.pitchWait < 1e-8 && !open && trigger === "")
                    trigger = "pitch";
            }
            if (trigger !== "") {
                this.latch = trigger !== "pitch";
                this.released = 0;
                this.pitchWait = -1;
                this.clearPalm();
            }
        }
        const a = this.hand, fire = trigger === "victory";
        return { owner: a ? a.id : -1, x: this.x, y: this.y, hasCandidate: !!best, valid: !!a && this.missing === 0,
            charged: fire, fired: fire, latched: this.latch, progress: this.held / AV_DWELL, angle: a ? a.angle : 0,
            held: this.held, nativeV: !!a && a.nativeV, trigger };
    }
}
/** Native 720x1280 overlay; APJS TouchData positions are normalized Y down. */
const NOEL_UI = {
    barX: -14, barY: -442, barW: 480, barH: 64, slotW: 120,
    chipW: 110, chipH: 48, cameraX: 265, cameraY: -442, cameraSize: 64
};
const AS_HALF = .09, AS_FULL = .18;
function asSquare(x) { return x * x; }
function asEase(x) { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }
class NoelV7Selector {
    constructor() {
        this.preset = 0;
        this.selected = 0;
        this.flash = 0;
        this.idle = 0;
        this.locked = false;
        this.changes = [];
    }
    wake() { this.idle = 0; }
    resetVisuals() {
        for (const c of this.changes)
            if (c.actor.id === c.id)
                c.actor.mode = c.mode;
        this.changes = [];
        this.flash = 0;
        this.locked = false;
        this.wake();
    }
    change(a) {
        return this.changes.find(c => c.actor === a && c.id === a.id);
    }
    visible(a, mode) {
        if (mode !== 0)
            return mode;
        return a.route !== undefined ? a.route : a.style();
    }
    target(a) {
        const c = this.change(a);
        return this.visible(a, c ? c.mode : a.mode);
    }
    put(a, mode) {
        const c = this.change(a);
        if (c ? c.mode === mode : a.mode === mode)
            return;
        const same = this.visible(a, mode) === a.style();
        if (!a.active || same) {
            // A second tap may undo the first before the 90ms midpoint. Reverse
            // the envelope at the same opacity, never briefly show a third look.
            a.mode = mode;
            if (c) {
                c.mode = mode;
                c.applied = true;
                c.t = Math.max(c.t, AS_FULL - c.t);
            }
        }
        else if (c) {
            c.t = Math.min(c.t, AS_FULL - c.t);
            c.mode = mode;
            c.applied = false;
        }
        else
            this.changes.push({ actor: a, id: a.id, mode, t: 0, applied: false });
    }
    tick(dt, tracks) {
        const d = Number.isFinite(dt) ? Math.max(0, dt) : 0;
        this.idle += d;
        this.flash = Math.max(0, this.flash - d);
        for (let i = this.changes.length - 1; i >= 0; --i) {
            const c = this.changes[i];
            if (c.actor.id !== c.id || tracks.indexOf(c.actor) < 0) {
                this.changes.splice(i, 1);
                continue;
            }
            c.t += d;
            if (!c.applied && c.t + 1e-8 >= AS_HALF) {
                c.actor.mode = c.mode;
                c.applied = true;
            }
            if (c.t + 1e-8 >= AS_FULL)
                this.changes.splice(i, 1);
        }
    }
    effect(a) {
        const c = this.locked ? undefined : this.change(a);
        if (!c)
            return { fade: 1, star: 0 };
        const z = asEase(Math.min(c.t, AS_FULL - c.t) / AS_HALF);
        return { fade: 1 - .83 * z, star: Math.sin(Math.PI * c.t / AS_FULL) };
    }
    hud(hidden, dual) {
        if (this.locked && !hidden)
            this.wake();
        this.locked = hidden;
        if (hidden)
            return { alpha: 0, selected: -1, swapDisabled: true };
        return { alpha: .57 + .43 * (1 - asEase((this.idle - 4) / .30)), selected: this.flash > 0 && dual ? 3 : this.selected, swapDisabled: !dual };
    }
    // Actual shoulder centre instead of a half-screen partition. A nearby
    // shoulder can never steal a face tap, even when the two actors cross.
    hit(a, x, y) {
        const w = Math.max(28, a.fw);
        const face = asSquare((x - a.cx) / (.66 * w)) + asSquare((y - a.cy) / (.80 * w));
        if (face <= 1)
            return face - 2;
        const down = (a.neckY - y) / w;
        if (down < -.35 || down > 2.22)
            return Infinity;
        const shoulder = a.shoulderX !== undefined && Number.isFinite(a.shoulderX) ? a.shoulderX : a.neckX;
        const axis = a.neckX + (shoulder - a.neckX) * asEase((down + .10) / .67);
        const radius = Math.max(.80 * w, Math.min(1.78 * w, .52 * a.span));
        const side = x - axis;
        const q = asSquare(side / radius) + asSquare((down - .86) / 1.39);
        if (q > 1)
            return Infinity;
        return .68 * q + .32 * asSquare(side / 132);
    }
    swappable(tracks) {
        const a = tracks[0], b = tracks[1];
        return !!(a && b && a.active && b.active && a.style() && b.style() && a.style() !== b.style());
    }
    touch(nx, ny, tracks) {
        if (this.locked || !Number.isFinite(nx) || !Number.isFinite(ny) || nx < 0 || nx > 1 || ny < 0 || ny > 1)
            return "none";
        const x = 720 * nx - 360, y = 640 - 1280 * ny, ui = NOEL_UI;
        this.wake();
        const active = tracks.filter(a => a.active && a.id !== -1 && a.style() !== 0);
        if (!active.length)
            return "none";
        if (asSquare(x - ui.cameraX) + asSquare(y - ui.cameraY) <= asSquare(37))
            return "camera";
        if (Math.abs(y - ui.barY) <= 35 && Math.abs(x - ui.barX) <= ui.barW * .5) {
            const slots = this.swappable(tracks) ? 4 : 3;
            const slot = Math.max(0, Math.min(slots - 1, Math.floor((x - ui.barX + ui.barW * .5) * slots / ui.barW)));
            if (slot === 3) {
                if (active.length >= 2) {
                    const a = active[0], b = active[1], left = this.target(a), right = this.target(b);
                    if (left !== right && left !== 0 && right !== 0) {
                        this.put(a, right);
                        this.put(b, left);
                        this.selected = -1;
                    }
                    this.flash = .48;
                }
            }
            else {
                this.preset = slot;
                this.selected = slot;
                this.flash = 0;
                // Include a temporarily hidden track so it comes back in the
                // requested global look. Genuine new IDs inherit preset via assign.
                for (const a of tracks)
                    if (a.id !== -1)
                        this.put(a, slot);
            }
            return "handled";
        }
        let picked, min = Infinity;
        for (const a of active) {
            const score = this.hit(a, x, y);
            if (score < min) {
                min = score;
                picked = a;
            }
        }
        if (!picked)
            return "none";
        const next = this.target(picked) === 1 ? 2 : 1;
        this.put(picked, next);
        console.log("[Noel] tapped face/body " + picked.id + " -> " + next);
        this.selected = -1;
        this.flash = 0;
        return "handled";
    }
}
// Snowlight 2026 · Noel / continuous dressed portrait.  All face/hand input and frame copies live in the renderer.
// No canvas, network, file writes or retained photo history.
function bound(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }
function p2(x, y) { return new APJS.Vector2f(x, y); }
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
const deg = 180 / Math.PI;
function v4(a, b, c, d) { return new APJS.Vector4f(a, b, c, d); }
function tx(x) { return 720 * x - 360; }
function ty(y) { return 1280 * y - 640; }
class LayerSprite {
    constructor(o, order) {
        this.obj = o;
        this.st = o.getComponent('ScreenTransform');
        this.im = o.getComponent('Image');
        this.im.autoSortingOrder = false;
        this.im.sortingOrder = order;
    }
    place(x, y, w, h, r, a) {
        this.st.anchoredPosition = p2(x, y);
        this.st.sizeDelta = p2(w, h);
        this.st.rotation = r;
        this.im.opacity = bound(a);
    }
}
// Screen coordinates are artwork pixels centred on the frame, +Y up.
// Fit to actual outer eye/brow, nose and lip samples in a rotating eye-line
// basis rather than a fixed rectangle or a guessed central face position.
class Sightline {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.rx = 0;
        this.ry = 0;
        this.cs = 1;
        this.sn = 0;
        this.smaller = 1;
        this.indices = [33, 35, 37, 38, 40, 42, 43, 46, 49, 52, 53, 55, 57, 58, 60, 61, 62, 72, 73, 75, 76, 84, 87, 90, 93];
    }
    fit(p, width) {
        const lx = (tx(p[104]) + tx(p[110])) * .5, ly = (ty(p[105]) + ty(p[111])) * .5;
        const ex = (tx(p[116]) + tx(p[122])) * .5, ey = (ty(p[117]) + ty(p[123])) * .5;
        const d = length2(ex - lx, ey - ly);
        this.cs = d > 2 ? (ex - lx) / d : 1;
        this.sn = d > 2 ? (ey - ly) / d : 0;
        const mx = .25 * (tx(p[168]) + tx(p[174]) + tx(p[180]) + tx(p[186]));
        const my = .25 * (ty(p[169]) + ty(p[175]) + ty(p[181]) + ty(p[187]));
        const u = (ex + lx) * .5, v = (ey + ly) * .5;
        this.x = .58 * u + .34 * mx + .08 * tx(p[92]);
        this.y = .58 * v + .34 * my + .08 * ty(p[93]);
        this.rx = Math.max(.405 * width, .826 * d);
        this.ry = Math.max(.345 * width, .812 * length2(u - mx, v - my));
        // An individual point may be farther from the centre when a jaw opens
        // or a face rotates. Grow the axes to contain every measured point.
        let maxSq = 1;
        for (let i = 0; i < this.indices.length; i++) {
            const index = this.indices[i] * 2;
            const dx = tx(p[index]) - this.x, dy = ty(p[index + 1]) - this.y;
            const a = (this.cs * dx + this.sn * dy) / this.rx, b = (this.cs * dy - this.sn * dx) / this.ry;
            maxSq = Math.max(maxSq, a * a + b * b);
        }
        const grow = Math.sqrt(maxSq) * 1.012;
        this.rx *= grow;
        this.ry *= grow;
        this.smaller = Math.max(1, Math.min(this.rx, this.ry));
    }
    distance(x, y) {
        const dx = x - this.x, dy = y - this.y;
        return length2((this.cs * dx + this.sn * dy) / this.rx, (this.cs * dy - this.sn * dx) / this.ry);
    }
    visibility(x, y, radius, clear) {
        // An inscribed circle would leave square sprite corners over the eye.
        // Half diagonal / minor axis is conservative under rotation and skew.
        const margin = (radius + 2 + 4 * clear) / this.smaller;
        const q = this.distance(x, y) - margin - 1.0 - .105 * clear;
        return ease(q / .273);
    }
}
function safeAlpha(a, b, x, y, radius, clear) {
    let alpha = 1;
    if (a.active)
        alpha = a.sight.visibility(x, y, radius, clear);
    if (b.active && alpha > 0)
        alpha = Math.min(alpha, b.sight.visibility(x, y, radius, clear));
    return alpha;
}
class Flurry {
    constructor(source, near, extra) {
        this.visible = true;
        this.near = near;
        this.extra = extra;
        const o = source.clone();
        o.enabled = true;
        this.sprite = new LayerSprite(o, near ? 67 : 61);
        this.x = rand(-400, 400);
        this.y = rand(-700, 700);
        this.size = near ? rand(24, 73) : rand(3.5, 11.5);
        this.speed = near ? rand(37, 78) : rand(119, 228);
        this.phase = rand(0, 6.283);
        this.freq = rand(0.4, 1.32);
        this.opacity = near ? rand(.29, .69) : rand(.48, .96);
        this.sprite.st.sizeDelta = p2(this.size, this.size);
    }
    step(dt, t, surge, p, q, clear) {
        this.y -= dt * this.speed * (1 + surge);
        if (this.y < -710) {
            this.y += 1420;
            this.x = rand(-400, 400);
        }
        const active = !this.extra || surge > .004;
        if (active !== this.visible) {
            this.sprite.obj.enabled = active;
            this.visible = active;
        }
        if (!active)
            return;
        const x = this.x + Math.sin(this.phase + t * this.freq) * (this.near ? 39 : 24);
        this.sprite.st.anchoredPosition = p2(x, this.y);
        let a = this.opacity * (this.extra ? surge : 1) * (.87 + .13 * Math.sin(this.phase + 3.1 * t));
        this.sprite.im.opacity = a * safeAlpha(p, q, x, this.y, this.size * .708, clear);
    }
}
class GoldDust {
    constructor(source) {
        this.dx = 0;
        this.dy = 0;
        this.size = 0;
        this.delay = 0;
        this.x0 = 0;
        this.y0 = 0;
        this.pending = false;
        this.ordinal = 0;
        this.total = 1;
        const o = source.clone();
        o.enabled = false;
        this.sprite = new LayerSprite(o, 73);
    }
    seed(i, n) {
        this.pending = true;
        this.ordinal = i;
        this.total = n;
        this.size = rand(11, 33);
        this.delay = rand(0, .087);
    }
    spawn(a, b) {
        this.pending = false;
        // Delay seeding until both fresh tracks are available, even when pitch
        // triggered while iterating through the first person.
        const pair = a.active && b.active;
        const which = pair ? (this.ordinal % 2 === 0 ? a : b) : (a.active ? a : b);
        const f = which.sight;
        const ring = pair ? Math.floor(this.ordinal * .5) : this.ordinal;
        const angle0 = 6.283 * (ring + rand(.04, .82)) / (pair ? .5 * this.total : this.total);
        const speed = rand(110, 228);
        for (let j = 0; j < 18; j++) {
            const angle = angle0 + j * 2.39996;
            const cs = Math.cos(angle), sn = Math.sin(angle);
            this.x0 = which.active ? f.x + cs * (f.rx * 1.39 + this.size * .78) : 0;
            this.y0 = which.active ? f.y + sn * (f.ry * 1.46 + this.size * .78) : 0;
            this.dx = speed * cs;
            this.dy = speed * sn + 23;
            if (Math.abs(this.x0) < 380 && Math.abs(this.y0) < 660 &&
                safeAlpha(a, b, this.x0, this.y0, this.size * .78, 1) > .68 &&
                safeAlpha(a, b, this.x0 + this.dx * .33, this.y0 + this.dy * .33, this.size * .78, 1) > .83)
                return;
        }
        // If there is no open perimeter in a very tight close-up, skip this
        // one star rather than seeding it over a face.
        this.size = 0;
    }
    step(a, b, t, clear) {
        if (this.pending)
            this.spawn(a, b);
        const u = (t - this.delay) / .84;
        if (this.size === 0 || u < 0 || u >= 1) {
            if (this.sprite.obj.enabled)
                this.sprite.obj.enabled = false;
            return;
        }
        if (!this.sprite.obj.enabled)
            this.sprite.obj.enabled = true;
        const d = 1 - Math.pow(1 - u, 2.15), w = this.size * (.64 + .5 * Math.sin(u * 3.14159));
        const x = this.x0 + this.dx * d, y = this.y0 + this.dy * d - 51 * u * u;
        const avoid = safeAlpha(a, b, x, y, w * .708, clear);
        this.sprite.place(x, y, w, w, u * 91, Math.min(1, u * 20) * (1 - u * u) * avoid);
    }
}
// Costume codes only. A face ID lives for a short on-screen track, not an identity.
const AUTO = 0, DEER = 1, SANTA = 2;
const IDLE = 0, BURST = 1, FREEZE = 2, RESETTING = 3, CHARGING = 4;
function ease(t) { const x = bound(t); return x * x * (3 - 2 * x); }
function length2(x, y) { return Math.sqrt(x * x + y * y); }
function cloneLayer(t, tex, order) {
    const o = t.clone();
    o.enabled = true;
    const s = new LayerSprite(o, order);
    s.im.stretchMode = APJS.StretchMode.Stretch;
    s.im.texture = tex;
    s.im.opacity = 0;
    return s;
}
function anchored(s, x, y, w, h, ax, ay, r, a) {
    // Art anchors are measured top-left. Transform pivots are centered, +Y up.
    const dx = (.5 - ax) * w, dy = (ay - .5) * h, cr = Math.cos(r / deg), sr = Math.sin(r / deg);
    s.place(x + dx * cr - dy * sr, y + dx * sr + dy * cr, w, h, r, a);
}
// Exact damped step response; zeta=.70. With 0.20s tuning the first 90%
// step crossing is near 0.20s. Fixed analytic integration also works at 15 fps.
class Pendant {
    constructor() {
        this.value = 0;
        this.velocity = 0;
        this.fresh = true;
    }
    sample(target, dt, lag) {
        if (this.fresh || dt > .22) {
            this.fresh = false;
            this.value = target;
            this.velocity = 0;
            return target;
        }
        const omega = 2.644 / lag, d = .70 * omega, wd = .71414284 * omega;
        const t = bound(dt, 0, .11), c = Math.cos(wd * t), s = Math.sin(wd * t), fall = Math.exp(-d * t);
        const z = this.value - target, v = this.velocity;
        this.value = target + fall * (z * c + (v + d * z) / wd * s);
        this.velocity = fall * (v * c - (d * v + omega * omega * z) / wd * s);
        return this.value;
    }
}
// Strict hysteresis: dwell requires uninterrupted fresh samples; losing a
// face or missing a frame drops the dwell, never unlocks a fired high pose.
class TiltGate {
    constructor() {
        this.since = -1;
        this.latched = false;
    }
    sample(up, now, gap, high, low, hold) {
        if (gap > .1001 || !isFinite(up))
            this.since = -1;
        if (up < low) {
            this.latched = false;
            this.since = -1;
        }
        if (this.latched || !(up > high)) {
            this.since = -1;
            return false;
        }
        if (this.since < 0)
            this.since = now;
        if (now - this.since + 1e-7 < hold)
            return false;
        this.latched = true;
        this.since = -1;
        return true;
    }
}
class Outfit {
    constructor(template, tex, cloth, deerIce) {
        this.id = -1;
        this.last = -10;
        this.active = false;
        this.mode = AUTO;
        this.route = AUTO;
        this.cx = 0;
        this.cy = 0;
        this.fw = 0;
        this.eyeY = 0;
        this.tilt = 0;
        this.gate = new TiltGate();
        this.sight = new Sightline();
        this.parts = [];
        this.candidate = AUTO;
        this.votes = 0;
        this.selected = -1;
        this.blink = 1;
        this.swing = new Pendant();
        this.kick = new Pendant();
        this.fresh = true;
        this.neckX = 0;
        this.neckY = 0;
        this.shoulderX = 0;
        this.span = 0;
        this.slope = 0;
        this.chinY = 0;
        this.faceH = 0;
        // A non-identifying style fallback for clients without native face attributes.
        this.noRoute = 0;
        this.hasSurface = false;
        this.maleIce = tex[11];
        this.deerIce = deerIce || tex[11];
        // Independent makeup, jewelry and garments for each tracker slot.
        const textureIndex = [0, 0, 0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 12, 12, 10, 10, 11, 11];
        const order = [26, 26, 27, 27, 28, 33, 33, 47, 48, 48, 14, 47, 50, 45, 38, 10, 34, 34, 35, 35];
        for (let i = 0; i < order.length; i++) {
            this.parts.push(cloneLayer(template, tex[textureIndex[i]], order[i]));
        }
        this.hasSurface = !!cloth;
        if (cloth)
            this.parts[10].im.texture = cloth;
        this.parts[6].im.flipX = true;
        this.parts[9].im.flipX = true;
        this.parts[16].im.flipX = true;
        this.parts[18].im.flipX = true;
        this.hide();
    }
    hide() {
        if (this.selected !== -2) {
            for (let i = 0; i < this.parts.length; i++)
                this.parts[i].im.opacity = 0;
        }
        this.selected = -2;
        this.active = false;
        this.gate.since = -1;
        this.fresh = true;
        this.swing.fresh = true;
        this.kick.fresh = true;
    }
    assign(id, preset) {
        this.hide();
        this.id = id;
        this.mode = preset;
        this.route = AUTO;
        this.votes = 0;
        this.candidate = AUTO;
        this.noRoute = 0;
        this.gate.latched = false;
        this.blink = 1;
    }
    // Native attributes have no IDs of their own. Only use same-index results
    // when ALL detected faces have attributes; never carry a route across IDs.
    vote(attr) {
        if (!attr) {
            this.votes = 0;
            return;
        }
        const tag = attr.gender === APJS.FaceAttrGender.Male ? SANTA :
            (attr.gender === APJS.FaceAttrGender.Female ? DEER : AUTO);
        if (tag === AUTO) {
            this.votes = 0;
            return;
        }
        if (tag !== this.candidate) {
            this.candidate = tag;
            this.votes = 0;
        }
        this.votes = Math.min(24, this.votes + 1);
        if (this.votes >= (this.route === AUTO ? 2 : 15))
            this.route = tag;
    }
    measure(face, now) {
        const p = face.pointsArray;
        if (!p || p.length < 212) {
            this.hide();
            return false;
        }
        const dx = (p[56] - p[8]) * 720, dy = (p[57] - p[9]) * 1280;
        const width = length2(dx, dy);
        if (!(width > 24 && width < 1650)) {
            this.hide();
            return false;
        }
        this.sight.fit(p, width);
        this.fw = width;
        this.cx = (p[56] + p[8] - 1) * 360;
        this.cy = (p[57] + p[9] - 1) * 640;
        this.eyeY = ((p[105] + p[111] + p[117] + p[123]) * .25 - .5) * 1280;
        this.tilt = Math.atan2(dy, dx) * deg;
        this.last = now;
        this.active = true;
        return true;
    }
    style() { return this.mode !== AUTO ? this.mode : this.route; }
    defaultLook(dt, slot) {
        if (this.route !== AUTO)
            return;
        this.noRoute += Math.min(.05, dt);
        if (this.noRoute > .26)
            this.route = slot === 0 ? DEER : SANTA;
    }
    softenLook(alpha) {
        // Fade only face art, never the real shirt: its colour does not depend on the selected look.
        if (alpha >= 1 || this.style() === AUTO)
            return;
        for (let i = 0; i < this.parts.length; i++)
            if (i !== 10)
                this.parts[i].im.opacity *= alpha;
    }
    guard() {
        if (!this.active)
            return v4(0, 0, 0, 0);
        const h = Math.max(.40 * this.fw, (this.eyeY - this.chinY) * .90);
        return v4(360 + this.cx, 640 - this.chinY - h, this.fw * .486, h);
    }
    // Skeleton tracker IDs have no relationship to face tracker IDs. Pair by
    // nose location and shoulder geometry, with exclusive ownership each frame.
    findBody(face, r, busy) {
        const pts = face.pointsArray;
        const nx = tx(pts[92]), ny = ty(pts[93]);
        let distance = .47 * this.fw, index = -1;
        for (let j = 0; j < Math.min(4, r.getBody2DCount()); j++) {
            if (j === busy)
                continue;
            const b = r.getBody2DInfo(j);
            if (!b)
                continue;
            const ok = b.landmarkValidities, k = b.landmarks;
            if (!ok[0] || !ok[2] || !ok[5])
                continue;
            const span = length2((k[2].x - k[5].x) * 720, (k[2].y - k[5].y) * 1280);
            if (span < this.fw * .73 || span > this.fw * 3.75)
                continue;
            const d = length2(tx(k[0].x) - nx, ty(k[0].y) - ny);
            if (d < distance) {
                index = j;
                distance = d;
            }
        }
        return index;
    }
    fit(face, body, dt) {
        const f = face.pointsArray, w = this.fw;
        const orbit = bound(this.cx - tx(f[92]), -.28 * w, .28 * w) * ease((Math.abs(face.yaw) - .08) / .54);
        const chinX = tx(f[32]), chinY = ty(f[33]);
        this.chinY = chinY;
        let x = .50 * chinX + .50 * this.cx + .79 * orbit;
        let y = chinY - .246 * w, span = 2.48 * w, shoulder = x;
        let slope = bound(-this.tilt * .19 / deg, -.23, .23);
        if (body) {
            const points = body.landmarks, ok = body.landmarkValidities;
            const a = points[2], b = points[5], sx = (a.x - b.x) * 720, sy = (a.y - b.y) * 1280;
            const neck = ok[1] ? points[1] : p2((a.x + b.x) / 2, (a.y + b.y) / 2);
            x += bound((tx(neck.x) - x) * .48, -.31 * w, .31 * w);
            y = chinY - bound(.136 * w + .215 * (chinY - ty(neck.y)), .135 * w, .315 * w);
            const inferred = bound(length2(sx, sy) * 1.38, 1.89 * w, 3.44 * w);
            span = .18 * span + .82 * inferred;
            if (Math.abs(sx) > .73 * w)
                slope = bound(-.82 * sy / sx + .18 * slope, -.34, .34);
            shoulder = x + bound(tx((a.x + b.x) * .5) - x, -.28 * span, .28 * span);
        }
        // Shoulder ownership should not jump with the person's moving jaw.
        const height = bound(length2(chinX - (tx(f[74]) + tx(f[76])) * .5, chinY - (ty(f[75]) + ty(f[77])) * .5) + .275 * w, .96 * w, 1.51 * w);
        if (this.style() === DEER)
            y -= .070 * height;
        // Different response rates keep rapid speech from pumping the shoulders.
        const fast = this.fresh ? 1 : 1 - Math.exp(-dt * 21.0);
        const k = this.fresh ? 1 : 1 - Math.exp(-dt * 8.2);
        this.neckX += (x - this.neckX) * fast;
        this.neckY += (y - this.neckY) * fast;
        this.shoulderX += (shoulder - this.shoulderX) * k;
        this.faceH += (height - this.faceH) * k;
        this.span += (span - this.span) * k;
        this.slope += (slope - this.slope) * k;
        this.fresh = false;
    }
    render(face, other, dt, lag, strength, fog, ice) {
        const look = this.mode !== AUTO ? this.mode : this.route;
        const sprites = this.parts, fw = this.fw;
        if (this.selected !== look) {
            for (let i = 0; i < sprites.length; i++)
                sprites[i].im.opacity = 0;
            this.selected = look;
            const frostPattern = look === DEER ? this.deerIce : this.maleIce;
            sprites[18].im.texture = frostPattern;
            sprites[19].im.texture = frostPattern;
        }
        // No guessing in the startup gap: manual controls are live even when
        // the attribute model has not supplied an aligned observation yet.
        if (look === AUTO)
            return;
        const p = face.pointsArray;
        const x = (i) => (p[2 * i] - .5) * 720;
        const y = (i) => (p[2 * i + 1] - .5) * 1280;
        const dist = (i, j) => length2(x(i) - x(j), y(i) - y(j));
        const lx = .5 * (x(52) + x(55)), ly = .5 * (y(52) + y(55));
        const rx = .5 * (x(58) + x(61)), ry = .5 * (y(58) + y(61));
        const wEyes = length2(rx - lx, ry - ly);
        const r = Math.atan2(ry - ly, rx - lx) * deg;
        const cs = Math.cos(r / deg), sn = Math.sin(r / deg);
        const yaw = Math.abs(face.yaw), frontal = bound((.97 - yaw) / .63);
        const rootX = .5 * (x(37) + x(38)), rootY = .5 * (y(37) + y(38));
        // The brow centre travels toward the nose in profile. The headband and
        // fabric should stay nearer the cranium and neck, not track the nose.
        const orbit = bound(this.cx - x(46), -.28 * fw, .28 * fw) * ease((yaw - .08) / .54);
        const headX = .65 * rootX + .35 * this.cx + (.81 + .84 * (1 - frontal)) * orbit, headY = rootY;
        const target = r + .18 * face.yaw * deg;
        const swing = this.swing.sample(target, dt, lag) - target;
        const kick = (this.kick.sample(headX, dt, lag) - headX) / fw;
        const wobble = bound(1.12 * swing + 112 * kick, -31, 31);
        // The narrow collar casts its own soft shadow. The only body surface
        // is the original camera garment matte, not an image stretched to the edge.
        sprites[15].im.opacity = 0;
        if (this.hasSurface) {
            sprites[10].im.sortingOrder = other.active && this.neckY < other.neckY ? 15 : 14;
            sprites[10].place(0, 0, 720, 1280, 0, 1);
        }
        else
            sprites[10].im.opacity = 0;
        // Arch-local powder and separated points of light; preserve the inner brow.
        for (let i = 0; i < 2; i++) {
            const tail = i === 0 ? 33 : 42, inside = i === 0 ? 37 : 38, bend = i === 0 ? 35 : 40;
            const dir = i === 0 ? -1 : 1;
            const dw = dist(inside, tail);
            const br = Math.atan2((y(tail) - y(inside)) * dir, (x(tail) - x(inside)) * dir) * deg;
            const bx = .42 * x(bend) + .34 * x(tail) + .24 * x(inside);
            const by = .42 * y(bend) + .34 * y(tail) + .24 * y(inside);
            const cream = bound(dw / (.19 * fw)) * bound(.29 + .96 * frontal);
            const scale = dw * 1.075;
            const haze = bound(fog / .22) * cream * .29;
            const frost = bound(ice * 1.38) * cream * (look === DEER ? 1 : .91);
            const lift = fw * .005;
            sprites[16 + i].place(bx, by, scale, scale * .215, br, haze);
            sprites[18 + i].place(bx - lift * sn, by + lift * cs, scale, scale * .277, br, frost);
        }
        // Same measured face-height convention as the collar. Offset along
        // the head's own vertical so antlers, contact shadow and bells move together.
        const faceHeight = bound(length2(x(16) - rootX, y(16) - rootY) + .275 * fw, .96 * fw, 1.51 * fw);
        const lift = look === DEER ? .262 * fw + .060 * faceHeight : .141 * fw;
        const hx = headX - sn * lift, hy = headY + cs * lift;
        const verticalRoom = bound((631 - hy) / (fw * (look === DEER ? .68 : .69)), .50, 1);
        if (look === DEER) {
            const shutting = face.hasAction(APJS.FaceAction.EyeBlink) ||
                face.hasAction(APJS.FaceAction.EyeBlinkLeft) || face.hasAction(APJS.FaceAction.EyeBlinkRight);
            const eyeOpen = bound((Math.min(dist(72, 73), dist(75, 76)) / fw - .012) / .045);
            this.blink += ((shutting ? 0 : eyeOpen) - this.blink) * (1 - Math.exp(-dt * (shutting ? 39 : 14)));
            for (let j = 0; j < 2; j++) {
                const left = j === 0, k = left ? 5 : 27, u = left ? 57 : 62, a = left ? 80 : 81, v = left ? 52 : 61;
                const side = bound(Math.abs(x(a) - x(k)) / (fw * .34), .3, 1);
                const weight = bound(side * 1.45) * bound(.50 + .65 * frontal);
                const px = .40 * x(k) + .34 * x(u) + .26 * x(a);
                const py = .40 * y(k) + .34 * y(u) + .26 * y(a) - .025 * fw;
                sprites[j].place(px, py, fw * .515 * side, fw * .302, r, strength * weight);
                sprites[2 + j].place((left ? lx : rx) + sn * fw * .086, (left ? ly : ry) - cs * fw * .086, fw * .31 * side, fw * .115, r, strength * .45 * weight);
                sprites[5 + j].place(.71 * x(v) + .29 * x(u) + sn * fw * .058, .71 * y(v) + .29 * y(u) - cs * fw * .058, fw * .119, fw * .0595, r, .94 * this.blink * frontal * weight);
            }
            sprites[4].place(x(46), y(46), fw * .202, fw * .148, r, bound(strength * 1.11));
            const w = fw * 1.555, h = w * .625 * verticalRoom;
            anchored(sprites[14], hx, hy + .011 * fw, 1.072 * fw, .142 * fw, .5, .52, r, .58);
            anchored(sprites[7], hx, hy, w, h, .5, 548 / 640, r, 1);
            for (let i = 0; i < 2; i++) {
                const dir = i === 0 ? -1 : 1, off = dir * w * 350 / 1024, up = h * 38 / 640;
                const bx = hx + cs * off - sn * up, by = hy + sn * off + cs * up;
                anchored(sprites[8 + i], bx, by, fw * .145, fw * .169, .5, 24 / 224, r * .42 + wobble + dir * 3, 1);
            }
        }
        else {
            sprites[4].place(x(46), y(46), fw * .192, fw * .148, r, strength * .54);
            const w = fw * 1.615, h = w * .625 * verticalRoom, tailX = w * (932 - 470) / 1024, tailY = h * (570 - 468) / 640;
            const hatTilt = r + .065 * wobble, htC = Math.cos(hatTilt / deg), htS = Math.sin(hatTilt / deg);
            anchored(sprites[14], hx, hy - .004 * fw, fw * 1.18, .224 * fw, .5, .53, hatTilt, .62);
            anchored(sprites[11], hx, hy, w, h, 470 / 1024, 570 / 640, hatTilt, 1);
            const arc = wobble / deg;
            const px = hx + htC * tailX - htS * tailY + Math.sin(arc) * .125 * fw;
            const py = hy + htS * tailX + htC * tailY + (.008 + .114 * (1 - Math.cos(arc))) * fw;
            sprites[12].place(px, py, .174 * w, .174 * w, r + wobble, 1);
            // Dim the far lens before it would leave the profile.
            const profile = ease((1.055 - yaw) / .47);
            const gw = bound(wEyes * 1024 / 474, .60 * fw, 1.085 * fw);
            // Radius is in the artwork: 137 -> 163 px at fixed 474 px centre pitch.
            // Keep the optical centres on the wearer, shifting down by .026 face widths.
            anchored(sprites[13], (lx + rx) * .5 + sn * .026 * fw, (ly + ry) * .5 - cs * .026 * fw, gw, gw * 384 / 1024, .5, .5, r, .949 * profile);
            // No beard or moustache: the lower face and lips stay fully visible.
        }
    }
}
let Snowlight = class Snowlight extends APJS.BasicScriptComponent {
    constructor() {
        super(...arguments);
        this.victoryOn = true;
        this.palmOn = true;
        this.pitchOn = true;
        this.dyeStrength = .98;
        this.blush = .395;
        this.snowCount = 49;
        this.tiltDeg = 18;
        this.flashMs = 120;
        this.holdSec = 3;
        this.tiltHold = .20;
        this.coolSec = 1.5;
        this.printScale = .78;
        this.returnDeg = 8;
        this.lagSec = .2;
        this.developSec = .8;
        this.mistAmount = .215;
        this.crystalAmount = .70;
        this.dimAmount = .395;
        this.diffusion = 2.6;
        this.lightPower = .82;
        this.filming = false;
        this.guideTime = 0;
        this.wardrobe = [];
        this.mattePresent = false;
        this.rearSnow = [];
        this.ready = false;
        this.primed = false;
        this.elapsed = 0;
        this.clock = 0;
        this.rest = 0;
        this.mode = IDLE;
        this.tSpark = 8;
        this.captured = false;
        this.wakeLight = 0;
        this.fadeStart = 1;
        this.alpha = 0;
        this.targetRoll = 0;
        this.duration = .12;
        this.peak = .27;
        this.fullyDeveloped = false;
        this.flakes = [];
        this.sparks = [];
        this.tracks = [];
        this.selector = new NoelV7Selector();
        this.victory = new VictoryV7();
        this.orbitDust = [];
        this.shimmer = [];
        this.gx = 0;
        this.gy = 0;
        this.glow = 0;
        this.fill = 0;
        this.sizeK = 1;
        this.h0 = v4(0, 0, 0, 0);
        this.h1 = v4(0, 0, 0, 0);
        this.rawReady = false;
        this.clothingReady = false;
        this.hairReady = false;
        this.handReady = false;
        this.checked = false;
        this.temporalEdge = false;
        this.provider = null;
        this.poseLock = false;
        this.flashHit = false;
        this.snapshot = null;
    }
    hasStyle() {
        return this.tracks.some(a => a.active && a.style() !== AUTO);
    }
    onStart() {
        this.tap = (e) => {
            const touch = e.args[0];
            if (!touch || touch.phase !== APJS.TouchPhase.Began || !this.ready)
                return;
            if (this.mode !== IDLE && this.mode !== CHARGING)
                return;
            const p = touch.position, action = this.selector.touch(p.x, p.y, this.tracks);
            if (action === "camera" && this.rest <= 0)
                this.request("camera");
            if (action === "none" && !this.filming)
                this.guideTime = 0;
            if (action === "handled")
                this.guideTime = 7;
            if (action === "handled")
                console.log("[Noel] look changed; no shutter");
            this.redrawUI();
        };
        this.start = (e) => { this.filming = true; if (this.ready)
            this.restart(); };
        this.endShot = (e) => { this.filming = false; this.guideTime = 0; };
        const events = APJS.EventManager.getGlobalEmitter();
        events.on(APJS.EventType.Touch, this.tap, this);
        events.on(APJS.EventType.RecordStart, this.start, this);
        events.on(APJS.EventType.RecordEnd, this.endShot, this);
    }
    onDestroy() {
        const events = APJS.EventManager.getGlobalEmitter();
        if (this.tap)
            events.off(APJS.EventType.Touch, this.tap, this);
        if (this.start)
            events.off(APJS.EventType.RecordStart, this.start, this);
        if (this.endShot)
            events.off(APJS.EventType.RecordEnd, this.endShot, this);
        if (this.ready)
            this.dropPrint();
    }
    // Prefer the actual imported PNG. If a single *appearance* slot is
    // empty, paint only its replacement once with the local procedural OMTL.
    // The remaining tracked scene and the camera never wait for a texture.
    dressAssets() {
        const png = [this.peach, this.glint, this.crown, this.bell, this.cape, this.hat, this.pom,
            this.glasses, this.cape, this.cape, this.mist, this.shards, this.shade, this.bokeh, this.shadow];
        const spare = [this.backup0, this.backup1, this.backup2, this.backup3, this.backup4,
            this.backup5, this.backup6, this.backup7, this.backup4, this.backup4, this.backup10,
            this.backup11, this.backup12, this.backup13, this.backup14];
        const cmd = new APJS.CommandBuffer();
        let painted = 0;
        for (let i = 0; i < png.length; i++) {
            if (i === 8 || i === 9 || png[i])
                continue; // legacy full-body modes have been retired
            if (this.paint && spare[i]) {
                const prop = new APJS.MaterialPropertyBlock();
                prop.setFloat("u_Mode", i);
                prop.setFloat("u_FlipV", 0);
                cmd.blitWithMaterial(this.camera.renderTexture, spare[i], this.paint, 0, false, prop);
                png[i] = spare[i];
                painted++;
            }
        }
        if (painted) {
            this.getSceneObject().scene.commitCommandBuffer(cmd);
            console.log("[Noel] generated replacement textures: " + painted);
        }
        return png;
    }
    prepare() {
        if (!(this.liveCam && this.frontCam && this.lights && this.snow && this.flake && this.star && this.paper && this.photo && this.frame && this.white && this.filmRT && this.developMat))
            return false;
        if (!(this.uiModes && this.uiActive && this.uiCamera && this.uiRing))
            return false;
        this.camera = this.liveCam.getComponent("Camera");
        const front = this.frontCam.getComponent("Camera");
        if (!this.camera || !front || !this.camera.renderTexture)
            return false;
        // Lower camera: costumes and weather. Upper camera: exposure, physical
        // paper and mode selectors, never sampled in the photograph.
        this.wardrobe = this.dressAssets();
        // The glass render target's read-only source is share://input.texture:
        // current camera only, never its own composited output or the UI.
        this.provider = this.hudGlassTex ? this.hudGlassTex.getControl() : null;
        this.lamps = new LayerSprite(this.lights, 5);
        if (this.faceMask && this.haloRT)
            this.lamps.im.texture = this.haloRT;
        else
            this.lamps.im.texture = this.wardrobe[13];
        this.cloth0 = this.garment0;
        this.cloth1 = this.garment1;
        this.fogLayer = cloneLayer(this.white, this.glassV, 96);
        this.shadeLayer = cloneLayer(this.white, this.wardrobe[14], 99);
        this.softLights = cloneLayer(this.white, this.haloRT, 97);
        this.holder = this.paper.getComponent("ScreenTransform");
        this.pic = new LayerSprite(this.photo, 101);
        this.border = new LayerSprite(this.frame, 102);
        this.shutter = new LayerSprite(this.white, 110);
        this.emptyTexture = this.pic.im.texture;
        this.rawFlash = this.shutter.im.texture;
        // Flash must not share a surface with either pass of the moving backdrop.
        if (this.faceMask && this.exposureRT && this.rawFlash)
            this.shutter.im.texture = this.exposureRT;
        for (let i = 0; i < 2; i++) {
            this.tracks.push(new Outfit(this.snow, this.wardrobe, i === 0 ? this.cloth0 : this.cloth1, this.deerIce));
            this.shimmer.push(cloneLayer(this.white, this.star.getComponent("Image").texture, 105));
        }
        const star = this.star.getComponent("Image").texture;
        this.glassUnder = cloneLayer(this.white, this.hudGlassTex || this.uiModes, 106);
        this.modeBar = cloneLayer(this.white, this.uiModes, 107);
        this.guide = cloneLayer(this.white, this.uiGuide || this.uiModes, 109);
        this.modePick = cloneLayer(this.white, this.uiActive, 108);
        this.modeCamera = cloneLayer(this.white, this.uiCamera, 108);
        this.orbit = cloneLayer(this.white, this.uiRing, 104);
        this.halo = cloneLayer(this.white, this.uiRing, 105);
        for (let j = 0; j < 10; j++)
            this.orbitDust.push(cloneLayer(this.white, star, 105));
        const count = bound(Math.round(this.snowCount), 12, 70);
        for (let i = 0; i < count * 2; i++)
            this.flakes.push(new Flurry((i % count) % 5 === 0 ? this.flake : this.snow, (i % count) % 5 === 0, i >= count));
        for (let i = 0; i < 16; i++)
            this.sparks.push(new GoldDust(this.star));
        for (let i = 0; i < Math.min(48, this.flakes.length); i++) {
            const native = this.flakes[i].sprite.im.texture;
            this.rearSnow.push(cloneLayer(this.white, native, 98));
        }
        this.snow.enabled = false;
        this.flake.enabled = false;
        this.star.enabled = false;
        this.ready = true;
        console.log("[Noel] dual wardrobe ready; snow " + count + " x 2");
        this.restart();
        return true;
    }
    // Everything cloned from the upper 9002 pass is absent from the 9001 still.
    redrawUI() {
        if (!this.modeBar)
            return;
        const hide = this.mode !== IDLE && this.mode !== CHARGING;
        const seen = this.hasStyle(), swap = this.selector.swappable(this.tracks);
        const hud = this.selector.hud(hide || !seen, swap), q = NOEL_UI;
        const step = swap ? q.slotW : q.barW / 3;
        this.modeBar.im.texture = swap ? this.uiModes : (this.uiTrio || this.uiModes);
        const guideTex = seen ? this.uiGuide : this.uiFind;
        if (guideTex)
            this.guide.im.texture = guideTex;
        const strength = this.filming || hide || !guideTex || this.rest > 0 || this.mode === CHARGING ? 0 :
            (seen ? 1 - ease((this.guideTime - 6.0) / .5) : 1);
        this.guide.place(0, -341, seen ? 488 : 290, seen ? 92 : 58, 0, strength);
        this.glassUnder.place(q.barX, q.barY, q.barW, q.barH, 0, this.hudGlass && this.hudGlassTex && this.dressedLive ? hud.alpha : 0);
        this.modeBar.place(q.barX, q.barY, q.barW, q.barH, 0, hud.alpha);
        this.modePick.place(q.barX - q.barW * .5 + (hud.selected + .5) * step, q.barY, step - 10, q.chipH, 0, hud.selected < 0 ? 0 : hud.alpha * .83);
        this.modeCamera.place(q.cameraX, q.cameraY, q.cameraSize, q.cameraSize, 0, this.rest > 0 ? 0 : hud.alpha);
        if (hide) {
            this.orbit.im.opacity = 0;
            this.halo.im.opacity = 0;
            for (const s of this.orbitDust)
                s.im.opacity = 0;
            for (const s of this.shimmer)
                s.im.opacity = 0;
        }
    }
    pulse(dt) {
        if (this.mode !== IDLE && this.mode !== CHARGING)
            return;
        const a = this.tracks[0], b = this.tracks[1];
        const wanted = this.mode === CHARGING ? 1 : 0;
        this.glow += (wanted - this.glow) * (1 - Math.exp(-dt * (wanted ? 28 : 20)));
        if (wanted === 0 && this.glow < .008)
            this.glow = 0;
        const x = this.gx, y = this.gy, t = this.fill, k = this.sizeK;
        const d = (54 - 16 * ease(t)) * k, wave = (26 + 67 * t) * k;
        const intensity = this.glow;
        this.orbit.place(x, y, d, d, 0, .74 * intensity * safeAlpha(a, b, x, y, .71 * d, 0));
        this.halo.place(x, y, wave, wave, 0, intensity * (.16 + .30 * Math.sin(t * 3.14)) * safeAlpha(a, b, x, y, .71 * wave, 0));
        // Two nonuniform orbits contract from outside the V to the centre.
        // Cancel by fading in place; never jump a fading arc to the screen origin.
        for (let j = 0; j < this.orbitDust.length; j++) {
            const phase = j * 2.39996 + (j % 2 ? 1 : -1) * (1.08 * t + .47 * this.elapsed);
            const r = (14 + (j % 3) * 3 + (38 - 8 * (j % 3)) * (1 - ease(t))) * k;
            const xx = x + Math.cos(phase) * r, yy = y + Math.sin(phase) * r;
            const size = (7 + 5 * t + (j % 4) * 2.1) * k, opacity = (.57 + .38 * t) * intensity;
            this.orbitDust[j].place(xx, yy, size, size, phase * 28, opacity * safeAlpha(a, b, xx, yy, .71 * size, 0));
        }
        for (let j = 0; j < 2; j++) {
            const o = this.tracks[j], z = this.selector.effect(o).star;
            const xx = o.neckX + .34 * o.fw, yy = o.neckY - .18 * o.fw, d = 12 + .37 * o.fw * z;
            this.shimmer[j].place(xx, yy, d, d, 28 * z, o.active ? .78 * z * safeAlpha(a, b, xx, yy, .71 * d, 0) : 0);
        }
    }
    dropPrint() {
        this.pic.im.opacity = 0;
        this.border.im.opacity = 0;
        this.fogLayer.im.opacity = 0;
        this.shadeLayer.im.opacity = 0;
        this.softLights.im.opacity = 0;
        for (let i = 0; i < this.rearSnow.length; i++)
            this.rearSnow[i].im.opacity = 0;
        this.pic.im.texture = this.emptyTexture;
        this.snapshot = null;
        this.alpha = 0;
        this.captured = false;
        this.fullyDeveloped = false;
    }
    restart() {
        this.dropPrint();
        this.shutter.im.opacity = 0;
        this.wakeLight = 0;
        this.tSpark = 8;
        this.clock = 0;
        this.mode = IDLE;
        this.rest = 0;
        for (let i = 0; i < this.tracks.length; i++) {
            this.tracks[i].gate.since = -1;
            this.tracks[i].gate.latched = false;
        }
        this.guideTime = 0;
        this.primed = false;
        this.selector.resetVisuals();
        this.victory.reset();
        this.glow = 0;
        this.fill = 0;
        this.sizeK = 1;
        this.checked = false;
        this.redrawUI();
        console.log("[Noel] waiting for tracked portrait");
    }
    request(reason) {
        if ((this.mode !== IDLE && !(this.mode === CHARGING && (reason === "victory" || reason === "camera"))) || !this.hasStyle() || this.rest > 0) {
            if (reason === "camera")
                console.log("[Noel] blocked " + this.mode + " " + this.clock.toFixed(2) + " cool=" + this.rest.toFixed(2));
            return;
        }
        // A gesture can drop the instant recognition completes. Lock the dressed 9001
        // image on that very render, never hundreds of ms later at the flash.
        // The same immutable still is revealed at the end of the 120 ms flash.
        this.poseLock = reason !== "camera";
        this.flashHit = false;
        this.selector.resetVisuals();
        this.tSpark = this.poseLock ? .061 : 0;
        for (let i = 0; i < this.sparks.length; i++)
            this.sparks[i].seed(i, this.sparks.length);
        this.mode = BURST;
        this.clock = 0;
        this.duration = bound(this.flashMs, 100, 500) * .001;
        this.peak = .22 + this.duration * .42;
        this.targetRoll = rand(-3, 3);
        this.captured = false;
        this.glow = 0;
        this.redrawUI();
        console.log("[Noel] burst: " + reason);
    }
    track(dt) {
        const result = APJS.AlgorithmManager.getResult();
        const players = this.tracks;
        const portrait = result ? result.getPersonMask() : null;
        // getPersonMask proves only the portrait detector. Test each wired
        // segmentation provider separately; the shader additionally gates per pixel.
        this.mattePresent = !!(portrait && portrait.width > 1 && portrait.height > 1 && this.personMatte);
        // A render-group copy is normally one older GPU pass. A matched
        // algorithm input can reject that stale wrist/sleeve edge using *this*
        // video frame. Do not use an unregistered, landscape or cropped stream.
        const live = this.provider ? this.provider.inputTexture : null;
        const aligned = !!(live && this.rawWardrobe && live.getWidth() === this.rawWardrobe.getWidth() &&
            live.getHeight() === this.rawWardrobe.getHeight() && live.getHeight() > 8);
        this.registeredRaw = aligned && live ? live : this.rawWardrobe;
        this.temporalEdge = aligned && this.elapsed > .16;
        this.rawReady = !!(this.registeredRaw && this.registeredRaw.getWidth() > 8 && this.registeredRaw.getHeight() > 8);
        this.clothingReady = !!(this.clothMatte && this.clothMatte.getWidth() > 8 && this.clothMatte.getHeight() > 8);
        this.hairReady = !!(this.hairMatte && this.hairMatte.getWidth() > 8 && this.hairMatte.getHeight() > 8);
        this.handReady = !!(this.handMatte && this.handMatte.getWidth() > 8 && this.handMatte.getHeight() > 8);
        this.h0 = v4(...handEllipseV7(result, 0));
        this.h1 = v4(...handEllipseV7(result, 1));
        if (!this.checked && this.clock > .55) {
            this.checked = true;
            console.log("[Noel] source: " + (aligned ? "synchronous" : "9001"));
            console.log("[Noel] Astra 8 / raw=" + (this.rawWardrobe ? this.rawWardrobe.getWidth() + "x" + this.rawWardrobe.getHeight() : "unbound") +
                " masks/PCHA=" + this.mattePresent + "/" + this.clothingReady + "/" + this.hairReady + "/" + this.handReady);
        }
        this.selector.tick(dt, players);
        players[0].active = false;
        players[1].active = false;
        let pitch = false;
        const count = result ? result.getFaceCount() : 0;
        const attrsOK = result && count > 0 && result.getFaceAttributeCount() === count;
        const selected = [-1, -1];
        // Reserve continuing tracks first, even if the detector changes its index order.
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < Math.min(2, count); i++) {
                if (selected[i] >= 0)
                    continue;
                const f = result.getFaceBaseInfo(i);
                if (!f)
                    continue;
                let j = players[0].id === f.ID ? 0 : (players[1].id === f.ID ? 1 : -1);
                if (j >= 0 && players[j].active)
                    continue;
                if (j < 0 && pass === 0)
                    continue;
                if (j < 0) {
                    j = players[0].active ? 1 : (players[1].active ? 0 : (players[0].last <= players[1].last ? 0 : 1));
                    players[j].assign(f.ID, this.selector.preset);
                }
                const player = players[j];
                if (!player.measure(f, this.elapsed))
                    continue;
                selected[i] = j;
                player.vote(attrsOK ? result.getFaceAttributeInfo(i) : null);
                player.defaultLook(dt, j);
                if (this.pitchOn && player.gate.sample(-f.pitch * deg, this.elapsed, dt, bound(this.tiltDeg, 12, 35), bound(this.returnDeg, 4, 11), bound(this.tiltHold, .1, .8)))
                    pitch = true;
            }
        }
        let reserved = -1;
        for (let i = 0; i < 2; i++) {
            const j = selected[i];
            if (j < 0)
                continue;
            const player = players[j], f = result.getFaceBaseInfo(i);
            const sk = player.findBody(f, result, reserved);
            if (sk >= 0)
                reserved = sk;
            player.fit(f, sk >= 0 ? result.getBody2DInfo(sk) : null, dt);
        }
        for (let i = 0; i < 2; i++) {
            if (!players[i].active) {
                players[i].hide();
                if (this.elapsed - players[i].last > .48)
                    players[i].id = -1;
            }
        }
        const seen = this.hasStyle();
        if (!seen)
            this.guideTime = 0;
        else if (this.mode === IDLE && this.rest <= 0)
            this.guideTime += dt;
        const eligible = seen && (this.mode === IDLE || this.mode === CHARGING) && this.rest <= 0;
        if (eligible && !this.primed) {
            this.primed = true;
            console.log("[Noel] armed with tracked portrait");
        }
        // Keep observing releases even while the card is on screen. No held
        // gesture may immediately fire another exposure on cooldown expiry.
        const v = this.victory.sample(result, dt, eligible, this.victoryOn, this.palmOn, this.pitchOn && pitch);
        if (eligible && this.victoryOn && v.owner !== -1 && (v.valid || this.mode === CHARGING)) {
            if (this.mode !== CHARGING)
                console.log("[Noel] victory charging");
            this.mode = CHARGING;
            this.gx = v.x;
            this.gy = v.y;
            this.fill = v.progress;
            this.sizeK = bound(.86 + v.angle * .0058, .88, 1.2);
            if (v.fired)
                console.log("[Noel] victory held " + v.held.toFixed(3));
        }
        else if (this.mode === CHARGING) {
            this.mode = IDLE;
            console.log("[Noel] victory cancelled");
        }
        if (v.trigger !== "")
            this.request(v.trigger);
        for (let i = 0; i < 2; i++) {
            const j = selected[i];
            if (j < 0)
                continue;
            const player = players[j], f = result.getFaceBaseInfo(i);
            player.render(f, players[1 - j], dt, bound(this.lagSec, .15, .25), bound(this.blush, 0, .7), this.mistAmount, this.crystalAmount);
            player.softenLook(this.selector.effect(player).fade);
        }
        this.redrawUI();
    }
    shield(a, k) {
        if (!a.active)
            return v4(0, 0, 0, 0);
        const s = a.sight;
        return v4(s.x, s.y, s.rx * k + 4, s.ry * k + 4);
    }
    avoidLight(c, src, dst, shutter) {
        const a = this.tracks[0], b = this.tracks[1], pad = shutter ? 1.14 : 1.20;
        const k = new APJS.MaterialPropertyBlock();
        k.setTexture("_MainTex", src);
        k.setVector("u_Face0", this.shield(a, pad));
        k.setVector("u_Face1", this.shield(b, pad));
        k.setVector("u_Polar", v4(a.sight.cs, a.sight.sn, b.sight.cs, b.sight.sn));
        k.setVector("u_Bokeh", v4(this.elapsed, shutter ? 1 : this.lightPower, 1, shutter ? 1 : 0));
        c.blitWithMaterial(src, dst, this.faceMask, 0, false, k);
    }
    tailorOne(c, a, b, target) {
        if (!a.active || a.style() === AUTO || !target || !this.tailor)
            return;
        const cape = this.wardrobe[4], raw = this.registeredRaw || cape, portrait = this.personMatte || cape;
        const k = new APJS.MaterialPropertyBlock();
        k.setTexture("u_Raw", raw);
        k.setTexture("u_Cape", cape);
        // Previous raw is a confidence witness, not a synthetic body layer.
        k.setTexture("u_Last", this.rawWardrobe || raw);
        k.setFloat("u_HasLast", this.temporalEdge ? 1 : 0);
        k.setTexture("u_Hair", this.hairMatte || portrait);
        k.setTexture("u_Cloth", this.clothMatte || portrait);
        k.setTexture("u_Portrait", portrait);
        k.setTexture("u_Hands", this.handMatte || portrait);
        k.setFloat("u_HasHands", this.handReady && (this.h0.z > 0 || this.h1.z > 0) ? 1 : 0);
        k.setFloat("u_Acc", this.selector.effect(a).fade);
        k.setVector("u_Hand0", this.h0);
        k.setVector("u_Hand1", this.h1);
        k.setVector("u_Fabric", v4(this.clothingReady ? 1 : 0, this.rawReady ? 1 : 0, bound(this.dyeStrength), this.hairReady ? 1 : 0));
        k.setVector("u_Bust", v4(a.neckX + 360, 640 - a.neckY, a.span, a.slope));
        k.setVector("u_Lines", v4(a.faceH, a.shoulderX + 360, a.style() === DEER ? 1 : 0, this.mattePresent ? 1 : 0));
        k.setVector("u_Peer", b.active && b.style() !== AUTO ? v4(b.shoulderX + 360, 640 - b.neckY, b.span, 0) : v4(0, 0, 0, 0));
        k.setVector("u_Self", a.guard());
        k.setVector("u_Protect", b.guard());
        c.blitWithMaterial(raw, target, this.tailor, 0, false, k);
    }
    prepareLayers() {
        const a = this.tracks[0], b = this.tracks[1], tree = this.wardrobe[13];
        const c = new APJS.CommandBuffer();
        if (this.faceMask && this.haloRT && tree) {
            this.avoidLight(c, tree, this.haloRT, false);
            this.lamps.im.opacity = 1;
        }
        if (this.mode === BURST && this.faceMask && this.exposureRT && this.rawFlash) {
            this.avoidLight(c, this.rawFlash, this.exposureRT, true);
        }
        this.tailorOne(c, a, b, this.cloth0);
        this.tailorOne(c, b, a, this.cloth1);
        if ((this.mode === IDLE || this.mode === CHARGING) && this.dressedLive && this.hudGlass && this.hudGlassTex) {
            const k = new APJS.MaterialPropertyBlock(), q = NOEL_UI;
            k.setTexture("_MainTex", this.dressedLive);
            k.setVector("u_Box", v4(q.barX, q.barY, q.barW, q.barH));
            c.blitWithMaterial(this.dressedLive, this.hudGlassTex, this.hudGlass, 0, false, k);
        }
        this.getSceneObject().scene.commitCommandBuffer(c);
    }
    // NoelWardrobeLive is a reusable Render Group Input Texture on group
    // 9002. It contains the finished dressed 9001 pass (not camera input)
    // BEFORE the paper, upper flash or controls. onUpdate consumes the last
    // completed GPU pass; no new capture textures are allocated for video.
    soften() {
        const rise = this.mode === BURST ? ease((this.clock - .179) / .149) : 0;
        const active = this.mode === FREEZE || this.mode === RESETTING;
        const a = active ? 1 : (this.mode === IDLE ? ease(this.wakeLight / .210) : rise);
        const src = this.dressedLive;
        if (a <= 0 || !src || !this.blur || !this.glassH || !this.glassV) {
            this.fogLayer.im.opacity = 0;
            this.shadeLayer.im.opacity = 0;
            this.softLights.im.opacity = 0;
            for (let i = 0; i < this.rearSnow.length; i++)
                this.rearSnow[i].im.opacity = 0;
            return;
        }
        const cmd = new APJS.CommandBuffer();
        const h = new APJS.MaterialPropertyBlock(), v = new APJS.MaterialPropertyBlock();
        h.setTexture("_MainTex", src);
        h.setVector("u_Direction", p2(this.diffusion / 360, 0));
        h.setFloat("u_Shade", 0);
        h.setFloat("u_Haze", 0);
        v.setTexture("_MainTex", this.glassH);
        v.setVector("u_Direction", p2(0, this.diffusion / 640));
        v.setFloat("u_Shade", bound(this.dimAmount, .35, .45));
        v.setFloat("u_Haze", .014);
        cmd.blitWithMaterial(src, this.glassH, this.blur, 0, false, h);
        cmd.blitWithMaterial(this.glassH, this.glassV, this.blur, 0, false, v);
        this.getSceneObject().scene.commitCommandBuffer(cmd);
        // Retain foreground and background continuity on both sides of the print.
        this.fogLayer.place(0, 0, 720, 1280, 0, a);
        this.softLights.place(0, 0, 720, 1280, 0, .20 * a);
        // Preserve the same moving snow outside the paper. Re-use the particle
        // instances' positions; never duplicate or re-sample a photo.
        for (let i = 0; i < this.rearSnow.length; i++) {
            const s = this.flakes[i], at = s.sprite.st.anchoredPosition;
            this.rearSnow[i].place(at.x, at.y, s.size, s.size, 0, s.sprite.im.opacity * a * (s.near ? .54 : .49));
        }
        const scale = this.holder.scale.x * .75 / .84;
        const pos = this.holder.anchoredPosition;
        this.shadeLayer.place(pos.x + 1, pos.y - 6, 720 * scale, 1280 * scale, this.holder.rotation, this.alpha * .95);
    }
    copyOnce() {
        this.captured = true;
        const rt = this.camera.renderTexture;
        const ratio = rt.getWidth() / Math.max(1, rt.getHeight());
        const wr = Math.min(1, (9 / 16) / Math.max(.05, ratio));
        const hr = Math.min(1, ratio * 16 / 9);
        const crop = new APJS.Rect((1 - wr) / 2, (1 - hr) / 2, wr, hr);
        this.snapshot = APJS.CaptureFrameHelper.captureCameraOutput(this.camera, crop, .95);
        if (!this.snapshot) {
            console.error("[Noel] live camera does not have a capture target");
            return;
        }
        console.log("[Noel] copied @" + this.clock.toFixed(3) + "s from " + rt.getWidth() + "x" + rt.getHeight());
    }
    // Only the *one* still captured at the peak is re-graded; no second camera read.
    processFilm(amount) {
        if (!this.snapshot || !this.developMat || !this.filmRT)
            return;
        const block = new APJS.MaterialPropertyBlock();
        block.setTexture("_MainTex", this.snapshot);
        block.setFloat("u_Expose", bound(amount));
        const cmd = new APJS.CommandBuffer();
        cmd.blitWithMaterial(this.snapshot, this.filmRT, this.developMat, 0, false, block);
        this.getSceneObject().scene.commitCommandBuffer(cmd);
    }
    develop() {
        if (!this.snapshot)
            return;
        this.processFilm(0);
        this.pic.im.texture = this.filmRT;
        this.paper.setEnabledInHierarchy(true);
        this.mode = FREEZE;
        this.clock = 0;
        // On the very first frame without flash, a visible print is already
        // present. Do not show one or more frames of just the dimmed backdrop.
        this.pose(0, 1);
        console.log("[Noel] freeze; developing " + this.developSec.toFixed(2));
    }
    pose(t, a) {
        const z = bound(t) - 1;
        const easeBack = 1 + 2.70158 * z * z * z + 1.70158 * z * z;
        const width = 1.08 + (bound(this.printScale, .50, .85) - 1.08) * easeBack;
        const k = width / .75;
        this.holder.scale = p2(k, k);
        this.holder.anchoredPosition = p2(0, 27);
        this.holder.rotation = this.targetRoll * (.4 + .6 * bound(easeBack));
        this.alpha = a;
        this.border.im.opacity = a;
        this.pic.im.opacity = a;
    }
    beginFade() {
        this.fadeStart = this.alpha;
        this.mode = RESETTING;
        this.clock = 0;
        console.log("[Noel] slide out 350ms, clockwise 6 degrees");
    }
    cool() {
        this.shutter.im.opacity = 0;
        this.dropPrint();
        this.mode = IDLE;
        this.wakeLight = .210;
        this.clock = 2;
        this.rest = bound(this.coolSec, .4, 3);
        console.log("[Noel] return, cooldown " + this.rest.toFixed(2));
    }
    animate() {
        if (this.mode === BURST) {
            const u = (this.clock - .22) / this.duration;
            let a = 0;
            if (!this.captured && this.poseLock)
                this.copyOnce();
            if (!this.flashHit && this.clock >= this.peak) {
                this.flashHit = true;
                if (!this.captured)
                    this.copyOnce();
                a = 1;
            }
            else if (u < .42) {
                a = bound(u / .42);
                a = a * a;
            }
            else if (u < 1) {
                a = Math.pow(bound((1 - u) / .58), 1.48);
            }
            this.shutter.im.opacity = a;
            if (this.captured && u >= 1 && a <= 0) {
                if (this.snapshot)
                    this.develop();
                else
                    this.cool();
            }
        }
        else if (this.mode === FREEZE) {
            this.pose(this.clock / .51, 1);
            if (!this.fullyDeveloped) {
                const u = bound(this.clock / bound(this.developSec, .45, 1.2));
                this.processFilm(ease(u));
                if (u >= 1)
                    this.fullyDeveloped = true;
            }
            if (this.clock >= bound(this.holdSec, 1, 7))
                this.beginFade();
        }
        else if (this.mode === RESETTING) {
            const u = bound(this.clock / .350), fall = u * u * u;
            // APJS uses +Y up and positive CCW angles; clockwise six is -6.
            // 1440px fully clears even the 85% print with its soft shadow.
            this.holder.anchoredPosition = p2(0, 27 - 1440 * fall);
            this.holder.rotation = this.targetRoll - 6 * fall;
            this.alpha = this.fadeStart * (1 - ease((u - .653) / .314));
            this.pic.im.opacity = this.alpha;
            this.border.im.opacity = this.alpha;
            if (u >= 1)
                this.cool();
        }
    }
    onUpdate(deltaTime) {
        if (!this.ready && !this.prepare())
            return;
        const dt = Math.max(0, deltaTime);
        this.elapsed += dt;
        this.clock += dt;
        this.tSpark += dt;
        if (this.rest > 0)
            this.rest = Math.max(0, this.rest - dt);
        if (this.wakeLight > 0)
            this.wakeLight = Math.max(0, this.wakeLight - dt);
        this.track(dt);
        this.pulse(dt);
        const boost = (this.mode === IDLE || this.mode === CHARGING) ? 0 : (this.mode === RESETTING ? (1 - bound(this.clock / .35)) : 1);
        // The conservative footprint is always respected. The extra clearance
        // is established before the shutter and retained past the frame copy.
        const strict = this.mode === BURST ? 1 : (this.mode === FREEZE ? 1 - ease(this.clock / .20) : 0);
        const a = this.tracks[0], b = this.tracks[1];
        for (let i = 0; i < this.flakes.length; i++)
            this.flakes[i].step(Math.min(dt, .14), this.elapsed, boost, a, b, strict);
        for (let i = 0; i < this.sparks.length; i++)
            this.sparks[i].step(a, b, this.tSpark, strict);
        this.prepareLayers();
        this.animate();
        this.soften();
    }
};
__decorate([
    header("雪夜留影 · 手势与实衣"),
    serializeProperty,
    tooltip("剪刀手优先。保持 450ms，松手取消。")
], Snowlight.prototype, "victoryOn", void 0);
__decorate([
    serializeProperty,
    tooltip("张开手掌并保持；过渡成 V 时不抢拍。")
], Snowlight.prototype, "palmOn", void 0);
__decorate([
    serializeProperty,
    tooltip("抬头并保持；回正后才可再次触发。")
], Snowlight.prototype, "pitchOn", void 0);
__decorate([
    serializeProperty,
    slider(0, 1, .01),
    tooltip("只调原衣料颜色。0 为原色，领饰不受影响。")
], Snowlight.prototype, "dyeStrength", void 0);
__decorate([
    header("双人精修 · Atelier"),
    serializeProperty,
    slider(0, 0.7, 0.01),
    tooltip("蜜桃妆透明度，0–0.7。")
], Snowlight.prototype, "blush", void 0);
__decorate([
    serializeProperty,
    spinBox(12, 70, 1),
    tooltip("基础雪粒总数 12–70，约 1/5 前景，触发时翻倍。")
], Snowlight.prototype, "snowCount", void 0);
__decorate([
    serializeProperty,
    slider(12, 35, 1),
    tooltip("持续仰头的角度阈值，度。")
], Snowlight.prototype, "tiltDeg", void 0);
__decorate([
    serializeProperty,
    slider(100, 500, 5),
    tooltip("暖白快门持续时间，毫秒。")
], Snowlight.prototype, "flashMs", void 0);
__decorate([
    serializeProperty,
    slider(1, 7, 0.1),
    tooltip("显影停留时长，秒。")
], Snowlight.prototype, "holdSec", void 0);
__decorate([
    serializeProperty,
    slider(.1, .8, .01),
    tooltip("仰头保持时长，秒。")
], Snowlight.prototype, "tiltHold", void 0);
__decorate([
    serializeProperty,
    slider(.4, 3, .1),
    tooltip("回落后防误触，秒。")
], Snowlight.prototype, "coolSec", void 0);
__decorate([
    serializeProperty,
    slider(.5, .85, .01),
    tooltip("相框宽度占画面比例。")
], Snowlight.prototype, "printScale", void 0);
__decorate([
    serializeProperty,
    slider(4, 11, 1),
    tooltip("重新抬头前须低于此角度。")
], Snowlight.prototype, "returnDeg", void 0);
__decorate([
    serializeProperty,
    slider(.15, .25, .01),
    tooltip("铃铛和毛球约90%阶跃响应时间，秒。")
], Snowlight.prototype, "lagSec", void 0);
__decorate([
    serializeProperty,
    slider(.45, 1.2, .05),
    tooltip("乳白显影到暖色的时长，秒。")
], Snowlight.prototype, "developSec", void 0);
__decorate([
    serializeSceneObjectFlag,
    header("渲染绑定 · 无须改动"),
    serializeProperty
], Snowlight.prototype, "liveCam", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "frontCam", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "lights", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "snow", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "flake", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "star", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "paper", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "photo", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "frame", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], Snowlight.prototype, "white", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "developMat", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "filmRT", void 0);
__decorate([
    header("衣橱 · 独立贴图"),
    serializeProperty
], Snowlight.prototype, "peach", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "glint", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "crown", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "bell", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "cape", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "hat", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "pom", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "glasses", void 0);
__decorate([
    header("雪绒 · 质感与暗房"),
    serializeProperty,
    slider(.15, .25, .01),
    tooltip("眉上冷白软雾。")
], Snowlight.prototype, "mistAmount", void 0);
__decorate([
    serializeProperty,
    slider(.3, .75, .01),
    tooltip("冰晶薄霜透明度上限。")
], Snowlight.prototype, "crystalAmount", void 0);
__decorate([
    serializeProperty,
    slider(.35, .45, .01),
    tooltip("拍立得后景压暗量。")
], Snowlight.prototype, "dimAmount", void 0);
__decorate([
    serializeProperty,
    slider(.9, 4, .1),
    tooltip("高斯步宽，单位：半分辨率像素。")
], Snowlight.prototype, "diffusion", void 0);
__decorate([
    serializeProperty,
    slider(.45, 1, .01),
    tooltip("脸部之外树光强度。")
], Snowlight.prototype, "lightPower", void 0);
__decorate([
    header("雪绒 · 专用纹理及服装离屏表面"),
    serializeProperty
], Snowlight.prototype, "mist", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "shards", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "deerIce", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "dressedLive", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "exposureRT", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "shade", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "shadow", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "bokeh", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "personMatte", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "clothMatte", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "hairMatte", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "glassH", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "glassV", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "haloRT", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "garment0", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "garment1", void 0);
__decorate([
    header("独立程序化备用层 · 每张可单独接管缺失装备"),
    serializeProperty
], Snowlight.prototype, "backup0", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup1", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup2", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup3", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup4", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup5", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup6", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup7", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup10", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup11", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup12", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup13", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "backup14", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "blur", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "faceMask", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "paint", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "tailor", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "rawWardrobe", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "handMatte", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "hudGlass", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "hudGlassTex", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiModes", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiActive", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiCamera", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiRing", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiTrio", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiGuide", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "uiFind", void 0);
Snowlight = __decorate([
    component()
], Snowlight);
exports.Snowlight = Snowlight;
