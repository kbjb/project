declare namespace tt {
    function onEffectEvent(callback: (res: { eventType: number; args: string }) => void): number;
    function offEffectEvent(handle: number): void;
}
