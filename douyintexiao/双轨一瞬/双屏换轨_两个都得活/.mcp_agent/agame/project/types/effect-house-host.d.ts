/**
 * Effect House AGame host surface.
 *
 * Keep this declaration narrower than lib.dom.d.ts. Every member here must be
 * backed by the Effect House preview runtime used by setupAGame smoke.
 */

type AGameCanvasTextAlign = 'left' | 'right' | 'center' | 'start' | 'end';
type AGameCanvasTextBaseline =
  | 'top'
  | 'hanging'
  | 'middle'
  | 'alphabetic'
  | 'ideographic'
  | 'bottom';

interface AGamePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId: number;
}

interface AGameTextMetrics {
  readonly width: number;
}

interface AGameCanvasGradient {
  addColorStop(offset: number, color: string): void;
}

declare class HTMLImageElement {
  src: string;
  width: number;
  height: number;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
  onload: (() => void) | null;
  onerror: ((error?: unknown) => void) | null;
}

declare class Image extends HTMLImageElement {
  constructor(width?: number, height?: number);
}

type AGameCanvasImageSource = HTMLCanvasElement | HTMLImageElement;

interface CanvasRenderingContext2D {
  readonly canvas: HTMLCanvasElement;
  fillStyle: string | AGameCanvasGradient;
  strokeStyle: string | AGameCanvasGradient;
  globalAlpha: number;
  lineWidth: number;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'round' | 'bevel' | 'miter';
  font: string;
  textAlign: AGameCanvasTextAlign;
  textBaseline: AGameCanvasTextBaseline;
  shadowBlur: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  clearRect(x: number, y: number, width: number, height: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  strokeRect(x: number, y: number, width: number, height: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  rect(x: number, y: number, width: number, height: number): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void;
  fill(): void;
  stroke(): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): AGameTextMetrics;
  drawImage(image: AGameCanvasImageSource, dx: number, dy: number): void;
  drawImage(
    image: AGameCanvasImageSource,
    dx: number,
    dy: number,
    dWidth: number,
    dHeight: number,
  ): void;
  drawImage(
    image: AGameCanvasImageSource,
    sx: number,
    sy: number,
    sWidth: number,
    sHeight: number,
    dx: number,
    dy: number,
    dWidth: number,
    dHeight: number,
  ): void;
  createLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): AGameCanvasGradient;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): AGameCanvasGradient;
}

/**
 * Opaque handle for the host drawing context. The brand does not exist at runtime and nothing
 * else is declared on purpose: which members the host actually provides is unverified, so the
 * only supported use is forwarding the handle straight to THREE.WebGLRenderer.
 */
declare interface AGameWebGLContext {
  readonly __agameWebGLContext: unique symbol;
}

declare class HTMLCanvasElement {
  width: number;
  height: number;
  readonly clientWidth: number;
  readonly clientHeight: number;
  getContext(contextId: '2d'): CanvasRenderingContext2D | null;
  getContext(
    contextId: 'webgl2',
    attributes?: {alpha?: boolean; antialias?: boolean},
  ): AGameWebGLContext | null;
  addEventListener(
    type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
    listener: (event: AGamePointerEvent) => void,
  ): void;
  /** Adapter methods may be absent on an injected host object. */
  removeEventListener?(
    type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
    listener: (event: AGamePointerEvent) => void,
  ): void;
  getBoundingClientRect?(): {left: number; top: number; width: number; height: number} | null;
}

interface Document {
  /**
   * 仅暴露宿主注入的主画布 gameCanvas，其他元素 ID 不属于用户脚本可访问的宿主能力。
   * 需要额外画布时使用 document.createElement('canvas')。
   */
  getElementById(id: 'gameCanvas'): HTMLCanvasElement | null;
  createElement(tagName: 'canvas'): HTMLCanvasElement;
}

interface Window {
  canvas?: HTMLCanvasElement;
  requestAnimationFrame: typeof requestAnimationFrame;
  cancelAnimationFrame: typeof cancelAnimationFrame;
  addEventListener?: (type: 'resize', listener: () => void) => void;
  removeEventListener?: (type: 'resize', listener: () => void) => void;
}

/** Injected by the native GameComponent before the entry runs. Do not redeclare at entry scope. */
declare const canvas: HTMLCanvasElement;
declare const document: Document;
declare const window: Window;
declare function requestAnimationFrame(callback: (time: number) => void): number;
declare function cancelAnimationFrame(handle: number): void;
/**
 * Polyfilled by the mini-game core, so it does exist — but a pending callback is not tied to the
 * run's pause or destroy and will fire into a torn-down scene. Gameplay delays belong in `tick`.
 * Declared here rather than inherited from `@types/node` so the workspace `tsc` and the publish
 * compiler agree on what the host actually provides.
 */
declare function setTimeout(callback: () => void, delayMs?: number): number;
declare function clearTimeout(handle: number): void;
