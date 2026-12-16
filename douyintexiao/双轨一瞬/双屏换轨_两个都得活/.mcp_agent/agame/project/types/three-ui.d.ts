// Vendored from three_ui.js/src/index.d.ts; CanvasGradient uses the AGame host equivalent.
export type Size = number | `${number}%`;
export type Color = string;
export type Fill = Color | Color[];
/** Draw in a normalized 24 × 24 coordinate space with a resolved Canvas color. */
export type IconPainter = (ctx: CanvasRenderingContext2D, color: Color) => void;
export type IconSource = string | IconPainter | HTMLImageElement | HTMLCanvasElement;
export type Control = 'panel' | 'text' | 'button' | 'progress' | 'slider' |
  'toggle' | 'checkbox' | 'badge' | 'divider' | 'spacer' | 'icon' |
  'skill' | 'ring' | 'joystick' | 'minimap' | 'stat' | 'avatar' | 'tabs';
export type Anchor = 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' |
  'bottom-left' | 'bottom' | 'bottom-right';
export interface Vector { x: number; y: number }
/** Fit a design uniformly, extending the logical viewport for other aspect ratios.
 * Buffer dimensions come from renderer.getDrawingBufferSize(), after sizing the renderer.
 * Divide display touch coordinates and host safe-area bounds by scale; never multiply by DPR.
 * pixelRatio controls texture sampling only. Match Canvas dimensions to the actual buffer
 * after resize if fractional DPR rounding differs by a pixel.
 */
export function designViewport(width: number, height: number, bufferWidth: number, bufferHeight: number,
  designWidth?: number, designHeight?: number): {width: number; height: number; scale: number; pixelRatio: number};
export interface MapPath { points: [number, number][]; color?: Color; width?: number }
export interface Box { x: number; y: number; w: number; h: number }
/** HTML canvas, OffscreenCanvas, or a compatible host-provided surface. */
export interface CanvasSurface {
  width: number;
  height: number;
  getContext(contextId: '2d'): any;
}
export interface Theme {
  [key: string]: Color | number;
  surface: Color; raised: Color; border: Color; text: Color; muted: Color;
  primary: Color; onPrimary: Color; success: Color; danger: Color; track: Color;
  radius: number; font: string; fontSize: number;
}
export interface Style {
  background?: Fill;
  border?: Color | false | null;
  /** Generic surface stroke in design units; 0 hides the stroke. Default 1. */
  borderWidth?: number;
  /** Generic surface only, isolated from labels/children. Values are design units.
   * Specialized painters (ring/skill/joystick/minimap/avatar) own their appearance.
   */
  shadow?: { color?: Color; blur?: number; offsetX?: number; offsetY?: number };
  color?: Color;
  radius?: number;
  /** Buttons/badges default to pill, others to rounded. Circle is inscribed in the node box.
   * Explicit radius overrides rounded/pill; circle always uses half its diameter.
   */
  shape?: 'rounded' | 'pill' | 'circle';
  opacity?: number;
  font?: string;
  fontSize?: number;
  weight?: number | string;
  /** Design-unit tracking for short ASCII labels/numerals; default 0.
   * Other scripts and emoji keep native whole-string shaping. Includes generic captions.
   */
  letterSpacing?: number;
  /** Generic labels/captions only. Stroke before fill; design-unit width defaults to 2.
   * Color defaults to translucent black. Does not outline surfaces or icons.
   */
  textStroke?: { color?: Color; width?: number };
  /** Relative to theme.fontSize: caption .75×, body 1×, title 1.5×, display 2.25×.
   * Explicit fontSize and weight take precedence. Applies to the generic text painter.
   */
  role?: 'caption' | 'body' | 'title' | 'display';
}
export interface Props extends Style {
  style?: Style;
  /** 'auto' measures text/button/badge content, including icons, captions, tracking,
   * stroke and horizontal padding (button/badge default 12, text default 0).
   * Recomputed on set/refresh/theme changes; capped by parent content width.
   * Other controls use their normal fallback width. Explicit flex still takes precedence.
   */
  width?: Size | 'auto';
  /** Design-unit bounds for width:'auto'; max/parent limit takes priority over min. */
  minWidth?: number;
  maxWidth?: number;
  height?: Size;
  x?: number;
  y?: number;
  right?: number;
  bottom?: number;
  anchor?: Anchor;
  position?: 'absolute';
  layout?: 'row' | 'column';
  padding?: number;
  gap?: number;
  flex?: number;
  align?: 'center' | 'end' | 'start';
  visible?: boolean;
  disabled?: boolean;
  clip?: boolean;
  text?: string | number;
  ariaLabel?: string;
  /** Built-in icon name, custom painter, or bundle-relative 2D image path (e.g. 'assets/clockIcon.png'). */
  icon?: IconSource;
  /** Generic button/badge/text/panel icon layout; custom painters still own their composition. */
  iconPosition?: 'left' | 'right' | 'top';
  iconSize?: number;
  iconGap?: number;
  iconColor?: Color;
  rotation?: number;
  label?: string;
  caption?: string;
  captionSize?: number;
  captionColor?: Color;
  selected?: boolean;
  cooldown?: number;
  duration?: number;
  deadZone?: number;
  thickness?: number;
  startAngle?: number;
  sweep?: number;
  items?: string[];
  round?: boolean;
  regions?: (MapPath & { color: Color })[];
  paths?: MapPath[];
  markers?: (Vector & { color?: Color; size?: number })[];
  player?: Vector | false;
  heading?: number;
  /** Generic text/button/badge default to center; other generic labels default to left.
   * Specialized widget painters own their label alignment.
   */
  textAlign?: 'left' | 'center' | 'right';
  /** Align the complete generic text/icon/caption block; defaults to middle. */
  verticalAlign?: 'top' | 'middle' | 'bottom';
  lineHeight?: number;
  /** button/badge: shrink the complete label block using smaller font metrics,
   * then ellipsize if it still overflows. Defaults to ellipsis without shrinking.
   * Explicit iconSize/captionSize/iconGap and letterSpacing retain their sizes.
   */
  textFit?: 'ellipsis' | 'shrink';
  /** Lower bound for textFit:'shrink'; defaults to 75% of the requested font size. */
  minFontSize?: number;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  value?: number | boolean | Vector;
  min?: number;
  max?: number;
  step?: number;
  fill?: Fill;
  track?: Color;
  /** button/skill activation timing; defaults to up. Down fires once on press. */
  activateOn?: 'down' | 'up';
  /** Optional extra hit distance in design units; default 0, never changes drawing.
   * Normal hit areas take priority; expanded overlaps use normal stacking order.
   * Ancestor clips and modal scope still apply.
   */
  touchSlop?: number;
  onClick?: (node: Node) => void;
  onChange?: (value: number | boolean | Vector, node: Node) => void;
  draw?: (ctx: CanvasRenderingContext2D, box: Box, theme: Theme) => void;
}
export interface Options {
  width?: number;
  height?: number;
  pixelRatio?: number;
  maxTextureSize?: number;
  theme?: Partial<Theme>;
  /** Instance-local application icons (painter, or image path / HTMLImageElement); matching names override built-in icons. */
  icons?: Record<string, IconSource>;
  canvas: CanvasSurface;
}
export interface Dialog {
  root: Node;
  panel: Node;
  body: Node;
  close(): void;
}
export interface DialogOptions {
  title?: string;
  kicker?: string;
  subtitle?: string;
  width?: number;
  height?: number;
  confirm?: string;
  body?: (body: Node, dialog: Dialog) => void;
  onConfirm?: (dialog: Dialog) => void;
  onClose?: () => void;
}
export interface RankingTheme {
  preset?: 'default' | 'instrument' | 'soft' | 'pixel';
  size?: 'regular' | 'small';
  palette?: {
    surface?: string;
    text?: string;
    accent?: string;
  };
}
export interface RankingSnapshot {
  status: 'loading' | 'ready' | 'empty' | 'error';
  listType: string;
  category: 'personal' | 'group' | 'groupChat';
  title: string;
  topRows: Array<Record<string, unknown>>;
  allRows: Array<Record<string, unknown>>;
  separateSelfRow?: Record<string, unknown>;
  footer: string;
  error?: string;
}
export interface RankingOptions {
  /** Leaderboard title shown on the settlement card (default '好友排行榜'). */
  title?: string;
  /** Board type: 'friend' (default), 'nation', 'province', 'city', 'district', 'school', or 'groupChat'. */
  listType?: 'friend' | 'nation' | 'province' | 'city' | 'district' | 'school' | 'groupChat';
  /** Optional explicit board category ('personal' | 'group' | 'groupChat'). */
  listCategory?: 'personal' | 'group' | 'groupChat';
  /** 0 = higher score is better (default), 1 = lower score is better. */
  sortType?: 0 | 1;
  /** Unit suffix appended to displayed scores (e.g. '分', '米', '个'). */
  scoreUnit?: string;
  /** Maximum friend rows displayed on the card (default 4). */
  maxRows?: number;
  /** Panel width in 720x1280 design units (default 536). */
  width?: number;
  /** Optional vertical offset or top y in 720x1280 design units. */
  y?: number;
  /** Replay button text (default '再来一局'). */
  confirmText?: string;
  /** Called when the player taps the replay button. */
  onReplay?: () => void;
  /** Optional native ranking theme preset and palette. */
  theme?: RankingTheme;
  /** Optional location/school tag for group boards. */
  locTag?: string;
  /** Optional conversation ID for groupChat boards. */
  conversationId?: string;
  /** Optional state change listener invoked whenever ranking snapshot updates. */
  onState?: (snapshot: RankingSnapshot) => void;
}
export interface RankingResultDetails {
  /** Settlement headline (e.g. '挑战完成', '时间到'). */
  title?: string;
  /** Primary score line override; defaults to `<score> <scoreUnit>`. */
  summary?: string;
  /** Secondary stats line (e.g. '最高 Lv.4 · 吞噬 28/36'). */
  subtitle?: string;
}
export interface RankingPanel {
  readonly panel: Node;
  /** Hide the settlement ranking card and clear per-round score/submission state while retaining loaded ranking data. */
  resetRound(): void;
  /** Show the settlement + friend leaderboard card and submit the final round score once. */
  showResult(score: number, details?: RankingResultDetails): void;
  /** Alias of showResult aligned with RankingResultFlow.endRound. */
  endRound(score: number, details?: RankingResultDetails): void;
  /** Set current round score and recompute local ranking order immediately. */
  setScore(score: number): void;
  /** Switch ranking theme preset or palette dynamically. */
  setTheme(theme?: RankingTheme): boolean;
  /** Retry loading avatars and ranking data. */
  retry(): Promise<void>;
  /** Submit the current round score to the leaderboard. */
  submit(): Promise<unknown>;
  /** Show the ranking panel. */
  show(): void;
  /** Hide the ranking panel without clearing round state. */
  hide(): void;
  /** Release ranking listeners and remove the panel node. */
  destroy(): void;
}
export class Node {
  constructor(ui: UI, type: Control, props?: Props);
  readonly ui: UI;
  readonly type: Control;
  readonly children: Node[];
  readonly parent: Node | null;
  readonly p: Props;
  /** Available after update(), render(), or hitTest(). */
  readonly box: Box;
  add(type: Control, props?: Props): Node;
  at(type: Control, x: number, y: number, width: Size | 'auto', height: Size, props?: Props): Node;
  pin(type: Control, anchor: Anchor, props?: Props): Node;
  bind(binding: (node: Node) => Props): this;
  set(props: Props): this;
  remove(): this;
  clear(): this;
}
export class UI extends Node {
  /** Pass the THREE namespace already used by the host game. */
  constructor(THREE: any, options: Options);
  readonly canvas: CanvasSurface;
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  readonly dirty: boolean;
  readonly theme: Theme;
  readonly stats: { paints: number; nodes: number };
  readonly texture: any;
  readonly mesh: any;
  readonly scene: any;
  readonly camera: any;
  invalidate(): this;
  refresh(): this;
  dialog(options?: DialogOptions): Dialog;
  ranking(options?: RankingOptions): RankingPanel;
  toast(text: string, options?: Props): Node;
  tick(dt: number): this;
  setTheme(theme: Partial<Theme>): this;
  resize(width: number, height: number, pixelRatio?: number): this;
  update(): boolean;
  render(renderer: any): void;
  setModal(node: Node | null): this;
  hitTest(x: number, y: number): Node | undefined;
  pointer(type: 'down' | 'move' | 'up' | 'cancel' | 'leave', x: number, y: number, id?: number): boolean;
  dispose(): void;
}
export const themes: { midnight: Theme; paper: Theme; forest: Theme };
export const icons: string[];
/** These primitives accept resolved Canvas colors, without theme-key lookup. */
export const draw: {
  box(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius?: number, fill?: string | AGameCanvasGradient | null, stroke?: Color | null, strokeWidth?: number): void;
  circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill?: Color | null, stroke?: Color | null, width?: number): void;
  line(ctx: CanvasRenderingContext2D, points: [number, number][], color: Color, width?: number): void;
  icon(ctx: CanvasRenderingContext2D, name: string | IconPainter, x: number, y: number, size: number, color?: Color, rotation?: number): void;
};
