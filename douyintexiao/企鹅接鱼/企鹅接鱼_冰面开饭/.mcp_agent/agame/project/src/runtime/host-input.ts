type HostTouch = {
  identifier?: number; clientX?: number; clientY?: number;
  pageX?: number; pageY?: number; x?: number; y?: number;
};
type HostTouchEvent = {
  viewWidth?: number; viewHeight?: number; changedTouches?: HostTouch[]; touches?: HostTouch[];
};
type ScreenInfo = {screenWidth?: number; screenHeight?: number; windowWidth?: number; windowHeight?: number};
export type MappedTouch = {id: number; x: number; y: number};
const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Cache the synchronous host bridge once; DPR is not a touch coordinate scale. */
export function createTouchMapper(
  readSystemInfo: () => ScreenInfo = () => tt.getSystemInfoSync(),
): (event: HostTouchEvent, width?: number, height?: number) => MappedTouch[] {
  let screen: ScreenInfo = {};
  try {screen = {...readSystemInfo()};} catch { /* Event dimensions can still supply the extent. */ }
  return (event, width = 720, height = 1280) => {
    if (!positive(width) || !positive(height)) {return [];}
    const extent = (value: unknown, full: unknown, window: unknown, target: number) =>
      positive(value) ? value : positive(full) ? full : positive(window) ? window : target;
    const sx = width / extent(event.viewWidth, screen.screenWidth, screen.windowWidth, width);
    const sy = height / extent(event.viewHeight, screen.screenHeight, screen.windowHeight, height);
    const result: MappedTouch[] = [];
    for (const point of event.changedTouches ?? event.touches ?? []) {
      const x = point.clientX ?? point.pageX ?? point.x;
      const y = point.clientY ?? point.pageY ?? point.y;
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {continue;}
      result.push({id: point.identifier ?? 0, x: x * sx, y: y * sy});
    }
    return result;
  };
}

/** Only COMPAT_BEF / BET_RECORD changes recording state. */
export function recordingState(event: unknown): boolean | undefined {
  if (!event || typeof event !== 'object') {return undefined;}
  const value = event as {eventType?: unknown; args?: unknown};
  if (value.eventType !== 10003 || typeof value.args !== 'string') {return undefined;}
  try {
    const args: unknown = JSON.parse(value.args);
    if (!Array.isArray(args) || args[0] !== 2200) {return undefined;}
    if (args[1] === 1) {return true;}
    if (args[1] === 0 || args[1] === 2) {return false;}
  } catch { /* Ignore unrelated or malformed host messages. */ }
  return undefined;
}
