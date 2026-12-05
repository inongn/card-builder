/** Default `attributes.proficiencies` flags. */
export const PROFICIENCY_FLAGS = [
    'heavyArmor', 'mediumArmor', 'lightArmor', 'shields', 'martialWeapons', 'simpleWeapons', 'finesseWeapons', 'lightWeapons',
] as const;

export interface Proficiencies {
    [flag: string]: unknown;
    includes(key: string): boolean;
}

/** Installs the (non-enumerable) legacy `includes` helper some data expressions call. */
export function withIncludes<T extends object>(profs: T): T & Proficiencies {
    if (!(profs as Record<string, unknown>).includes) {
        Object.defineProperty(profs, 'includes', {
            value: function (this: Record<string, unknown>, key: string): boolean {
                if (key === 'shieldTraining') return !!this.shields;
                return !!this[key];
            },
            enumerable: false,
            writable: true,
            configurable: true,
        });
    }
    return profs as T & Proficiencies;
}

export function createProficiencies(): Proficiencies {
    const p: Record<string, unknown> = {};
    for (const f of PROFICIENCY_FLAGS) p[f] = false;
    return withIncludes(p);
}
