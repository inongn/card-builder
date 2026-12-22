import { useCallback, useSyncExternalStore } from 'react';
import type { CharacterId } from '../../app/characterRepository';
import type { PlayState } from '../../app/playStates';
import { playStates } from '../../app/repositories';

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

/** What a player tracks on the sheet between sessions (current and temporary HP, spent resource uses), saved per character. */
export function usePlayState(id: CharacterId | null) {
    const snapshot = () => playStates.get(id);
    const playState = useSyncExternalStore(playStates.subscribe, snapshot, snapshot);

    const update = useCallback((updater: Partial<PlayState> | ((prev: PlayState) => PlayState)) => {
        if (id === null) return;
        playStates.update(id, prev => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
    }, [id]);

    /** Toggles use `dotIndex` of a resource: clicking a spent dot refunds it and every later one. */
    const toggleResourceDot = useCallback((resKey: string, dotIndex: number) => {
        update(prev => {
            const used = prev.usedResources?.[resKey] || 0;
            return { ...prev, usedResources: { ...(prev.usedResources || {}), [resKey]: used > dotIndex ? dotIndex : dotIndex + 1 } };
        });
    }, [update]);

    return { playState, updatePlayState: update, toggleResourceDot };
}
