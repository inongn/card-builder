/* eslint-disable @typescript-eslint/no-explicit-any */
/** Authored mechanic data is untyped JSON; this alias marks the boundary. */
type Raw = any;

// --- Upcast utilities -------------------------------------------------------------------

function pathParts(path: string): string[] {
    const parts: string[] = [];
    for (const seg of path.split('.')) {
        const m = seg.match(/^([^[]+)(?:\[(\d+)\])?$/);
        if (m) {
            parts.push(m[1]);
            if (m[2] !== undefined) parts.push(m[2]);
        } else parts.push(seg);
    }
    return parts;
}

/** Resolves a dotted/bracketed path (`blocks[1].failure.dice.count`) against an object. */
export function resolveUpcastPath(obj: Raw, path: string): Raw {
    if (!obj || !path) return undefined;
    let cur = obj;
    for (const p of pathParts(path)) {
        if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
        cur = cur[p];
    }
    return cur;
}

function setUpcastPath(obj: Raw, path: string, value: unknown): void {
    const parts = pathParts(path);
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        if (cur === null || cur === undefined || typeof cur !== 'object') return;
        cur = cur[parts[i]];
    }
    if (cur !== null && cur !== undefined && typeof cur === 'object') cur[parts[parts.length - 1]] = value;
}

/** Deep-clones a mechanic and applies `steps` upcast steps; returns the input when nothing applies. */
export function applyUpcast(mechanic: Raw, spec: Raw, steps: number): Raw {
    if (!mechanic || !spec || steps <= 0) return mechanic;
    const mods = spec.modifications;
    if (!mods || mods.length === 0) return mechanic;
    const cloned = JSON.parse(JSON.stringify(mechanic));
    for (const { path, add } of mods) {
        const current = resolveUpcastPath(cloned, path);
        const addNum = typeof add === 'number' ? add : Number(add);
        if (typeof current === 'number' && !isNaN(addNum)) setUpcastPath(cloned, path, current + addNum * steps);
    }
    return cloned;
}

export function resourceIdOf(activity: Raw): string {
    const raw = activity?.resource || '';
    return Array.isArray(raw) ? raw[0] : (typeof raw === 'string' ? raw : '');
}

/** Upcast steps a Warlock gets from Pact Magic slots, 0 for everyone else. */
export function computeWarlockUpcastSteps(activity: Raw, characterData: Raw): number {
    if (!characterData?.resources?.some((r: Raw) => r.id === 'pactMagicSpellSlot')) return 0;
    const base = resourceIdOf(activity).match(/^level(\d+)SpellSlot$/);
    if (!base) return 0;
    const pact = Math.min(5, Math.ceil((characterData?.meta?.level || 1) / 2));
    return Math.max(0, pact - parseInt(base[1], 10));
}

