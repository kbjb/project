"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GAME_PLAY_PATCH_EVENT = void 0;
exports.createGamePlayConfig = createGamePlayConfig;
/** 与宿主 GameComponent 的参数事件保持一致。 */
exports.GAME_PLAY_PATCH_EVENT = 43100;
function validate(entry, value) {
    switch (entry.type) {
        // 模型插槽派生的变换键；编辑器以 JSON 字符串存储三元组。
        case 'vector3': {
            const tuple = typeof value === 'string' ? JSON.parse(value) : value;
            if (!Array.isArray(tuple) || tuple.length !== 3 || !tuple.every(v => typeof v === 'number' && Number.isFinite(v))) {
                throw new Error('expected three finite numbers');
            }
            return [tuple[0], tuple[1], tuple[2]];
        }
        case 'int':
        case 'float': {
            if (typeof value !== 'number' || !Number.isFinite(value))
                throw new Error('expected finite number');
            let number = entry.type === 'int' ? Math.round(value) : value;
            if (Array.isArray(entry.range) && entry.range.length === 2 && entry.range.every(Number.isFinite)) {
                number = Math.max(Math.min(...entry.range), Math.min(Math.max(...entry.range), number));
            }
            return number;
        }
        case 'enum':
            if (typeof value !== 'string' || !Array.isArray(entry.range) || !entry.range.includes(value))
                throw new Error('invalid enum');
            return value;
        case 'bool':
            if (typeof value !== 'boolean')
                throw new Error('expected boolean');
            return value;
        case 'string':
        case 'image':
            if (typeof value !== 'string')
                throw new Error('expected string');
            return value;
        case 'color':
            if (typeof value !== 'string' || !/^#[a-f0-9]{6}$/i.test(value))
                throw new Error('expected #RRGGBB');
            return value.toUpperCase();
        default:
            throw new Error('unsupported live type');
    }
}
/**
 * 参数事件到达后直接更新运行中的变量、材质或 UI，无需每帧 flush。
 */
function createGamePlayConfig(config, bindings, host = tt) {
    var _a;
    const schema = (_a = config.gamePlayConfig) !== null && _a !== void 0 ? _a : {};
    const keys = Object.keys(schema).filter(key => {
        var _a;
        const entry = schema[key];
        return (entry === null || entry === void 0 ? void 0 : entry.updateMode) === 'live' && typeof bindings[key] === 'function' &&
            ['int', 'float', 'enum', 'bool', 'string', 'image', 'color', 'vector3'].includes((_a = entry.type) !== null && _a !== void 0 ? _a : '');
    });
    const allowed = new Set(keys);
    let disposed = false;
    const handle = keys.length ? host.onEffectEvent(event => {
        if (disposed || event.eventType !== exports.GAME_PLAY_PATCH_EVENT)
            return;
        try {
            const values = JSON.parse(event.args);
            if (!values || typeof values !== 'object' || Array.isArray(values))
                return;
            for (const [key, value] of Object.entries(values)) {
                if (!allowed.has(key))
                    continue;
                try {
                    const next = validate(schema[key], value);
                    bindings[key](next);
                    schema[key].value = next;
                }
                catch {
                    // 单个无效值保留原状态，不影响其他参数。
                }
            }
        }
        catch {
            // 损坏的消息不改变游戏状态。
        }
    }) : undefined;
    return {
        dispose() {
            var _a;
            disposed = true;
            if (handle !== undefined)
                (_a = host.offEffectEvent) === null || _a === void 0 ? void 0 : _a.call(host, handle);
        },
    };
}
