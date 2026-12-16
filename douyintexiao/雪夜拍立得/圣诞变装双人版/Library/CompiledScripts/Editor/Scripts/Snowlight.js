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
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Snowlight = void 0;
// Snowlight · 2026 / Duo wardrobe.  All face/hand input and frame copies live in the renderer.
// No canvas, network, file writes or retained photo history.
function bound(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }
function p2(x, y) { return new APJS.Vector2f(x, y); }
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
const deg = 180 / Math.PI;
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
    step(dt, t, surge) {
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
        // Avoid a dense white veil across eyes and mouth in common front-camera portraits.
        if (Math.abs(x) < 131 && this.y > -75 && this.y < 270)
            a *= this.near ? .28 : .6;
        this.sprite.im.opacity = a;
    }
}
class GoldDust {
    constructor(source) {
        this.dx = 0;
        this.dy = 0;
        this.size = 0;
        this.delay = 0;
        const o = source.clone();
        o.enabled = false;
        this.sprite = new LayerSprite(o, 73);
    }
    seed(i, n) {
        const a = 6.283 * (i + Math.random() * .68) / n;
        const d = rand(150, 365);
        this.dx = Math.cos(a) * d;
        this.dy = Math.sin(a) * d + 55;
        this.size = rand(12, 38);
        this.delay = rand(0, .11);
    }
    step(x, y, t) {
        const u = (t - this.delay) / .84;
        if (u < 0 || u >= 1) {
            if (this.sprite.obj.enabled)
                this.sprite.obj.enabled = false;
            return;
        }
        if (!this.sprite.obj.enabled)
            this.sprite.obj.enabled = true;
        const d = 1 - Math.pow(1 - u, 3);
        const w = this.size * (.52 + .56 * Math.sin(u * 3.14159));
        this.sprite.place(x + this.dx * d, y + this.dy * d - 95 * u * u, w, w, u * 91, Math.min(1, u * 22) * (1 - u * u));
    }
}
// Costume codes only. A face ID lives for a short on-screen track, not an identity.
const AUTO = 0, DEER = 1, SANTA = 2;
const IDLE = 0, BURST = 1, FREEZE = 2, RESETTING = 3;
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
    constructor(template, tex) {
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
        this.parts = [];
        this.candidate = AUTO;
        this.votes = 0;
        this.selected = -1;
        this.blink = 1;
        this.attachX = 0;
        this.attachY = 0;
        this.neckRoll = 0;
        this.swing = new Pendant();
        this.kick = new Pendant();
        this.fresh = true;
        // 0..4 cheek, undereye and tip; 5..6 highlights; 7/8/9 band & bells;
        // 10 cape; 11 hat; 12 pom; 13 glasses; 14 resting beard; 15 coat; 16 speaking beard.
        const textureIndex = [0, 0, 0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10];
        const order = [26, 26, 27, 27, 28, 33, 33, 37, 39, 39, 13, 37, 40, 45, 43, 13, 42];
        for (let i = 0; i < order.length; i++) {
            this.parts.push(cloneLayer(template, tex[textureIndex[i]], order[i]));
        }
        this.parts[6].im.flipX = true;
        this.parts[9].im.flipX = true;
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
        this.fw = width;
        this.cx = (p[56] + p[8] - 1) * 360;
        this.cy = (p[57] + p[9] - 1) * 640;
        this.eyeY = ((p[105] + p[111] + p[117] + p[123]) * .25 - .5) * 1280;
        this.tilt = Math.atan2(dy, dx) * deg;
        this.last = now;
        this.active = true;
        return true;
    }
    render(face, other, dt, lag, strength) {
        const look = this.mode !== AUTO ? this.mode : this.route;
        const sprites = this.parts, fw = this.fw;
        if (this.selected !== look) {
            for (let i = 0; i < sprites.length; i++)
                sprites[i].im.opacity = 0;
            this.selected = look;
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
        const chinX = x(16), chinY = y(16);
        const fitK = this.fresh ? 1 : 1 - Math.exp(-Math.min(dt, .16) * 17.2);
        this.attachX += (.50 * chinX + .50 * this.cx + (.62 + .40 * (1 - frontal)) * orbit - this.attachX) * fitK;
        this.attachY += (chinY - .195 * fw - this.attachY) * fitK;
        this.neckRoll += (bound(r * .31, -17, 17) - this.neckRoll) * fitK;
        this.fresh = false;
        let capeW = fw * (look === DEER ? 2.79 : 2.90);
        // Keep an upper person's shoulder clear of the lower person's live face.
        if (other.active && other.eyeY < this.eyeY - .10 * fw && other.eyeY > this.attachY - 1.35 * fw) {
            capeW = Math.min(capeW, Math.max(1.72 * fw, 2 * (Math.abs(other.cx - this.attachX) - .46 * other.fw)));
        }
        anchored(sprites[look === DEER ? 10 : 15], this.attachX, this.attachY, capeW, capeW * .5, .50, 144 / 512, this.neckRoll, 1);
        const lift = fw * (look === DEER ? .196 : .169);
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
            anchored(sprites[7], hx, hy, w, h, .5, 548 / 640, r, 1);
            for (let i = 0; i < 2; i++) {
                const dir = i === 0 ? -1 : 1, off = dir * w * 350 / 1024, up = h * 38 / 640;
                const bx = hx + cs * off - sn * up, by = hy + sn * off + cs * up;
                anchored(sprites[8 + i], bx, by, fw * .145, fw * .169, .5, 24 / 224, r * .42 + wobble + dir * 3, 1);
            }
        }
        else {
            const w = fw * 1.604, h = w * .625 * verticalRoom, tailX = w * (931 - 468) / 1024, tailY = h * (564 - 435) / 640;
            const hatTilt = r + .065 * wobble, htC = Math.cos(hatTilt / deg), htS = Math.sin(hatTilt / deg);
            anchored(sprites[11], hx, hy, w, h, 468 / 1024, 564 / 640, hatTilt, 1);
            const arc = wobble / deg;
            const px = hx + htC * tailX - htS * tailY + Math.sin(arc) * .125 * fw;
            const py = hy + htS * tailX + htC * tailY + (.008 + .114 * (1 - Math.cos(arc))) * fw;
            sprites[12].place(px, py, .248 * fw, .248 * fw, r + wobble, 1);
            // A flat moustache or far lens would leave the silhouette in a near-profile.
            const profile = ease((1.055 - yaw) / .47);
            const gw = bound(wEyes * 1024 / 474, .60 * fw, 1.085 * fw);
            anchored(sprites[13], (lx + rx) * .5 + sn * .011 * fw, (ly + ry) * .5 - cs * .011 * fw, gw, gw * 320 / 1024, .5, 154 / 320, r, .98 * profile);
            const mx = (x(98) + x(102)) * .5, my = (y(98) + y(102)) * .5;
            const open = dist(98, 102) / fw;
            const bw = bound(Math.max(fw * .94, dist(84, 90) * 2.36), fw * .88, fw * 1.105);
            // Two hand-shaped lip apertures. Morph around the tracked inner lip centre
            // instead of stretching the entire chin hair as the jaw opens.
            const speak = ease((open - .070) / .075);
            const bh = bw * 640 / 768 * (1 + bound(open * .70, 0, .155));
            const lipRot = Math.atan2(y(90) - y(84), x(90) - x(84)) * deg;
            const bx = mx + .16 * (chinX - mx) * (1 - profile), width = bw * (.80 + .20 * profile), br = .7 * r + .3 * lipRot;
            const rest = 1 - speak;
            anchored(sprites[14], bx, my, width, bh, .5, 139 / 640, br, profile * rest);
            anchored(sprites[16], bx, my, width, bh, .5, 139 / 640, br, profile * (1 - rest * rest * rest));
        }
    }
}
let Snowlight = class Snowlight extends APJS.BasicScriptComponent {
    constructor() {
        super(...arguments);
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
        this.ready = false;
        this.primed = false;
        this.elapsed = 0;
        this.clock = 0;
        this.rest = 0;
        this.mode = IDLE;
        this.openTime = 0;
        this.released = .22;
        this.palmLatch = false;
        this.handId = -1;
        this.tSpark = 8;
        this.captured = false;
        this.fadeStart = 1;
        this.alpha = 0;
        this.targetRoll = 0;
        this.duration = .12;
        this.peak = .27;
        this.fullyDeveloped = false;
        this.flakes = [];
        this.sparks = [];
        this.tracks = [];
        this.buttons = [];
        this.icons = [];
        this.tags = [-1, -1];
        this.screenL = -1;
        this.screenR = -1;
        this.visitorStyle = AUTO;
        this.snapshot = null;
    }
    onStart() {
        this.tap = (e) => {
            const touch = e.args[0];
            if (!touch || touch.phase !== APJS.TouchPhase.Began || !this.ready)
                return;
            const p = touch.position;
            // Test both actual screen bounds and the padded hit area. A selector
            // always consumes the touch, including during animations and cooldown.
            const a = APJS.TouchUtils.isScreenPointOnImage(p, this.buttons[0].im) || (p.x < .331 && p.y >= .021 && p.y <= .121);
            const b = this.screenR >= 0 && (APJS.TouchUtils.isScreenPointOnImage(p, this.buttons[1].im) || (p.x > .669 && p.y >= .021 && p.y <= .121));
            if (a || b) {
                if (this.mode === IDLE) {
                    const idx = a ? this.screenL : this.screenR;
                    if (idx < 0)
                        this.visitorStyle = (this.visitorStyle + 1) % 3;
                    else
                        this.tracks[idx].mode = (this.tracks[idx].mode + 1) % 3;
                    console.log("[Noel] selector " + (a ? "left" : "right") + "; shutter suppressed");
                    this.redrawUI();
                }
                return;
            }
            this.request("tap");
        };
        this.start = (e) => { if (this.ready)
            this.restart(); };
        const events = APJS.EventManager.getGlobalEmitter();
        events.on(APJS.EventType.Touch, this.tap, this);
        events.on(APJS.EventType.RecordStart, this.start, this);
    }
    onDestroy() {
        const events = APJS.EventManager.getGlobalEmitter();
        if (this.tap)
            events.off(APJS.EventType.Touch, this.tap, this);
        if (this.start)
            events.off(APJS.EventType.RecordStart, this.start, this);
        if (this.ready)
            this.dropPrint();
    }
    prepare() {
        if (!(this.liveCam && this.frontCam && this.lights && this.snow && this.flake && this.star && this.paper && this.photo && this.frame && this.white && this.filmRT && this.developMat))
            return false;
        const tex = [this.peach, this.glint, this.crown, this.bell, this.cape, this.hat, this.pom, this.glasses, this.beard, this.coat, this.beardOpen];
        this.icons = [this.tagAuto, this.tagDeer, this.tagSanta];
        for (let i = 0; i < tex.length; i++)
            if (!tex[i])
                return false;
        for (let i = 0; i < 3; i++)
            if (!this.icons[i])
                return false;
        this.camera = this.liveCam.getComponent("Camera");
        const front = this.frontCam.getComponent("Camera");
        if (!this.camera || !front || !this.camera.renderTexture)
            return false;
        // Lower camera: costumes and weather. Upper camera: exposure, physical
        // paper and mode selectors, never sampled in the photograph.
        this.lamps = new LayerSprite(this.lights, 5);
        this.holder = this.paper.getComponent("ScreenTransform");
        this.pic = new LayerSprite(this.photo, 101);
        this.border = new LayerSprite(this.frame, 102);
        this.shutter = new LayerSprite(this.white, 110);
        this.emptyTexture = this.pic.im.texture;
        for (let i = 0; i < 2; i++) {
            this.tracks.push(new Outfit(this.snow, tex));
            this.buttons.push(cloneLayer(this.white, this.icons[0], 108));
        }
        const count = bound(Math.round(this.snowCount), 12, 70);
        for (let i = 0; i < count * 2; i++)
            this.flakes.push(new Flurry((i % count) % 5 === 0 ? this.flake : this.snow, (i % count) % 5 === 0, i >= count));
        for (let i = 0; i < 16; i++)
            this.sparks.push(new GoldDust(this.star));
        this.snow.enabled = false;
        this.flake.enabled = false;
        this.star.enabled = false;
        this.ready = true;
        console.log("[Noel] dual wardrobe ready; snow " + count + " x 2");
        this.restart();
        return true;
    }
    redrawUI() {
        for (let side = 0; side < 2; side++) {
            const node = this.buttons[side], i = side === 0 ? this.screenL : this.screenR;
            const mode = i < 0 ? this.visitorStyle : this.tracks[i].mode;
            if (mode !== this.tags[side]) {
                this.tags[side] = mode;
                node.im.texture = this.icons[mode];
            }
            const visible = this.mode === IDLE && (side === 0 || i >= 0);
            node.place(side === 0 ? -242 : 242, 550, 194, 48.5, 0, visible ? .92 : 0);
        }
    }
    dropPrint() {
        this.pic.im.opacity = 0;
        this.border.im.opacity = 0;
        this.pic.im.texture = this.emptyTexture;
        this.snapshot = null;
        this.alpha = 0;
        this.captured = false;
        this.fullyDeveloped = false;
    }
    restart() {
        this.dropPrint();
        this.shutter.im.opacity = 0;
        this.tSpark = 8;
        this.clock = 0;
        this.mode = IDLE;
        this.rest = 0;
        for (let i = 0; i < this.tracks.length; i++) {
            this.tracks[i].gate.since = -1;
            this.tracks[i].gate.latched = false;
        }
        this.handId = -1;
        this.openTime = 0;
        this.released = .25;
        this.palmLatch = false;
        this.primed = false;
        this.redrawUI();
        console.log("[Noel] quiet 2s");
    }
    request(reason) {
        if (this.mode !== IDLE || this.clock < 2 || this.rest > 0) {
            if (reason === "tap")
                console.log("[Noel] blocked " + this.mode + " " + this.clock.toFixed(2) + " cool=" + this.rest.toFixed(2));
            return;
        }
        this.tSpark = 0;
        for (let i = 0; i < this.sparks.length; i++)
            this.sparks[i].seed(i, this.sparks.length);
        this.mode = BURST;
        this.clock = 0;
        this.duration = bound(this.flashMs, 100, 500) * .001;
        this.peak = .22 + this.duration * .42;
        this.targetRoll = rand(-3, 3);
        this.captured = false;
        this.redrawUI();
        console.log("[Noel] burst: " + reason);
    }
    track(dt) {
        const result = APJS.AlgorithmManager.getResult();
        const players = this.tracks;
        players[0].active = false;
        players[1].active = false;
        this.screenL = -1;
        this.screenR = -1;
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
                    players[j].assign(f.ID, this.visitorStyle);
                    this.visitorStyle = AUTO;
                }
                const player = players[j];
                if (!player.measure(f, this.elapsed))
                    continue;
                selected[i] = j;
                player.vote(attrsOK ? result.getFaceAttributeInfo(i) : null);
                if (player.gate.sample(-f.pitch * deg, this.elapsed, dt, bound(this.tiltDeg, 12, 35), bound(this.returnDeg, 4, 11), bound(this.tiltHold, .1, .8)))
                    this.request("pitch");
            }
        }
        for (let i = 0; i < 2; i++) {
            const j = selected[i];
            if (j < 0)
                continue;
            const player = players[j], f = result.getFaceBaseInfo(i);
            player.render(f, players[1 - j], dt, bound(this.lagSec, .15, .25), bound(this.blush, 0, .7));
            if (this.screenL < 0)
                this.screenL = j;
            else if (players[this.screenL].cx < player.cx)
                this.screenR = j;
            else {
                this.screenR = this.screenL;
                this.screenL = j;
            }
        }
        for (let i = 0; i < 2; i++) {
            if (!players[i].active) {
                players[i].hide();
                if (this.elapsed - players[i].last > .48)
                    players[i].id = -1;
            }
        }
        this.redrawUI();
        let open = false;
        if (dt > .10)
            this.openTime = 0;
        const hands = result ? result.getHandCount() : 0;
        for (let i = 0; i < hands; i++) {
            const h = result.getHandInfo(i);
            if (!h || (h.action !== APJS.HandAction.HandOpen && h.action !== APJS.HandAction.Spread))
                continue;
            open = true;
            if (this.handId !== h.ID) {
                this.handId = h.ID;
                this.openTime = 0;
            }
            this.released = 0;
            this.openTime += Math.min(.055, dt);
            if (this.openTime >= .058 && !this.palmLatch) {
                this.palmLatch = true;
                this.request("palm");
            }
            break;
        }
        if (!open) {
            this.openTime = 0;
            this.released += dt;
            if (this.released > .18)
                this.palmLatch = false;
        }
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
        this.pose(0, 0);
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
        console.log("[Noel] resetting after timer");
    }
    cool() {
        this.shutter.im.opacity = 0;
        this.dropPrint();
        this.mode = IDLE;
        this.clock = 2;
        this.rest = bound(this.coolSec, .4, 3);
        console.log("[Noel] return, cooldown " + this.rest.toFixed(2));
    }
    animate() {
        if (this.mode === BURST) {
            const u = (this.clock - .22) / this.duration;
            let a = 0;
            if (!this.captured && this.clock >= this.peak) {
                // GPU copy happens once in AFTER_RENDER, never sample it on this frame.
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
            this.pose(this.clock / .51, bound(this.clock / .082));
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
            const u = bound(this.clock / .26);
            this.alpha = this.fadeStart * (1 - ease(u));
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
        if (!this.primed && this.clock >= 2) {
            this.primed = true;
            console.log("[Noel] armed");
        }
        this.track(dt);
        const boost = this.mode === IDLE ? 0 : (this.mode === RESETTING ? (1 - bound(this.clock / .26)) : 1);
        for (let i = 0; i < this.flakes.length; i++)
            this.flakes[i].step(Math.min(dt, .14), this.elapsed, boost);
        for (let i = 0; i < this.sparks.length; i++)
            this.sparks[i].step(0, 0, this.tSpark);
        const lamps = this.screenR >= 0 ? .38 : .72;
        this.lamps.im.opacity = lamps + .028 * Math.sin(this.elapsed * 1.87);
        this.animate();
    }
};
__decorate([
    header("双人变装 · Snowlight Duo"),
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
    serializeProperty
], Snowlight.prototype, "beard", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "coat", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "beardOpen", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "tagAuto", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "tagDeer", void 0);
__decorate([
    serializeProperty
], Snowlight.prototype, "tagSanta", void 0);
Snowlight = __decorate([
    component()
], Snowlight);
exports.Snowlight = Snowlight;
