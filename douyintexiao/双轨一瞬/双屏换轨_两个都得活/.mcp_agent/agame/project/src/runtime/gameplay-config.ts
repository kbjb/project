/** 与宿主 GameComponent 的参数事件保持一致。 */
export const GAME_PLAY_PATCH_EVENT = 43100;

type Vector3Value = [number, number, number];
type LiveValue = number | string | boolean | Vector3Value;
type Binding = ((value: number) => void) | ((value: string) => void) | ((value: boolean) => void) |
  ((value: Vector3Value) => void);
type Entry = {type?: string; value?: unknown; range?: unknown; updateMode?: string};
type Host = {
  onEffectEvent(callback: (event: {eventType: number; args: string}) => void): number;
  offEffectEvent?(handle: number): void;
};

function validate(entry: Entry, value: unknown): LiveValue {
  switch (entry.type) {
    // 模型插槽派生的变换键；编辑器以 JSON 字符串存储三元组。
    case 'vector3': {
      const tuple: unknown = typeof value === 'string' ? JSON.parse(value) : value;
      if (!Array.isArray(tuple) || tuple.length !== 3 || !tuple.every(v => typeof v === 'number' && Number.isFinite(v))) {
        throw new Error('expected three finite numbers');
      }
      return [tuple[0], tuple[1], tuple[2]];
    }
    case 'int':
    case 'float': {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('expected finite number');
      let number = entry.type === 'int' ? Math.round(value) : value;
      if (Array.isArray(entry.range) && entry.range.length === 2 && entry.range.every(Number.isFinite)) {
        number = Math.max(Math.min(...entry.range), Math.min(Math.max(...entry.range), number));
      }
      return number;
    }
    case 'enum':
      if (typeof value !== 'string' || !Array.isArray(entry.range) || !entry.range.includes(value)) throw new Error('invalid enum');
      return value;
    case 'bool':
      if (typeof value !== 'boolean') throw new Error('expected boolean');
      return value;
    case 'string':
    case 'image':
      if (typeof value !== 'string') throw new Error('expected string');
      return value;
    case 'color':
      if (typeof value !== 'string' || !/^#[a-f0-9]{6}$/i.test(value)) throw new Error('expected #RRGGBB');
      return value.toUpperCase();
    default:
      throw new Error('unsupported live type');
  }
}

/**
 * 参数事件到达后直接更新运行中的变量、材质或 UI，无需每帧 flush。
 */
export function createGamePlayConfig(
  config: {gamePlayConfig?: Record<string, unknown>},
  bindings: Record<string, Binding>,
  host: Host = tt,
) {
  const schema = config.gamePlayConfig ?? {};
  const keys = Object.keys(schema).filter(key => {
    const entry = schema[key] as Entry | undefined;
    return entry?.updateMode === 'live' && typeof bindings[key] === 'function' &&
      ['int', 'float', 'enum', 'bool', 'string', 'image', 'color', 'vector3'].includes(entry.type ?? '');
  });
  const allowed = new Set(keys);
  let disposed = false;
  const handle = keys.length ? host.onEffectEvent(event => {
    if (disposed || event.eventType !== GAME_PLAY_PATCH_EVENT) return;
    try {
      const values = JSON.parse(event.args) as Record<string, unknown>;
      if (!values || typeof values !== 'object' || Array.isArray(values)) return;
      for (const [key, value] of Object.entries(values)) {
        if (!allowed.has(key)) continue;
        try {
          const next = validate(schema[key] as Entry, value);
          (bindings[key] as (value: LiveValue) => void)(next);
          (schema[key] as Entry).value = next;
        } catch {
          // 单个无效值保留原状态，不影响其他参数。
        }
      }
    } catch {
      // 损坏的消息不改变游戏状态。
    }
  }) : undefined;
  return {
    dispose(): void {
      disposed = true;
      if (handle !== undefined) host.offEffectEvent?.(handle);
    },
  };
}
