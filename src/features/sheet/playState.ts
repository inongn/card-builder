import { useCallback, useState } from 'react';

/** What a player tracks on the sheet: HP fields hold the typed text, `usedResources` the spent uses by resource key. */
export interface PlayState { currentHp: string; tempHp: string; usedResources: Record<string, number> }

const EMPTY: PlayState = { currentHp: '', tempHp: '', usedResources: {} };

/**
 * Hit points typed into a play-mode field: an integer or simple arithmetic (`45-12`, `(30+8)/2`), clamped at 0.
 * Anything else keeps only its digits.
 */
export function evaluateHpFormula(input: unknown): string {
    if (input === null || input === undefined) return '';
    const str = String(input).trim();
    if (!str) return '';

    const digitsOnly = () => {
        const digits = str.replace(/[^\d]/g, '');
        return digits ? String(Math.max(0, parseInt(digits, 10))) : '';
    };

    if (/^-?\d+$/.test(str)) return String(Math.max(0, parseInt(str, 10)));
    // Only simple math characters may reach the evaluator: digits, whitespace, + - * / ( )
    if (!/^[\d\s+\-*/()]+$/.test(str)) return digitsOnly();

    try {
        const result = new Function(`"use strict"; return (${str})`)();
        if (typeof result === 'number' && !isNaN(result) && isFinite(result)) return String(Math.max(0, Math.floor(result)));
    } catch {
        return digitsOnly();
    }
    return '';
}

const read = (key: string): PlayState => {
    try {
        const saved = localStorage.getItem(key);
        return saved ? (JSON.parse(saved) as PlayState) : EMPTY;
    } catch {
        return EMPTY;
    }
};

/**
 * What a player tracks on the sheet between sessions (current and temporary HP, spent resource uses), kept in
 * `localStorage` under `play_state_<character name>`.
 */
export function usePlayState(char: { meta?: { name?: unknown } } | null | undefined) {
    const storageKey = `play_state_${char?.meta?.name || 'character'}`;
    const [playState, setPlayState] = useState<PlayState>(() => read(storageKey));

    const update = useCallback((updater: Partial<PlayState> | ((prev: PlayState) => PlayState)) => {
        setPlayState(prev => {
            const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
            try {
                localStorage.setItem(storageKey, JSON.stringify(next));
            } catch {
                // storage full or unavailable: the state still lives in memory
            }
            return next;
        });
    }, [storageKey]);

    /** Toggles use `dotIndex` of a resource: clicking a spent dot refunds it and every later one. */
    const toggleResourceDot = useCallback((resKey: string, dotIndex: number) => {
        update(prev => {
            const used = prev.usedResources?.[resKey] || 0;
            return { ...prev, usedResources: { ...(prev.usedResources || {}), [resKey]: used > dotIndex ? dotIndex : dotIndex + 1 } };
        });
    }, [update]);

    return { playState, updatePlayState: update, toggleResourceDot };
}
