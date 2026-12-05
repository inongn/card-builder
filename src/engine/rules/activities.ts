/** Activities the sheet never shows (legacy `IGNORED_ACTIVITY_IDS`). */
export const IGNORED_ACTIVITY_IDS: ReadonlySet<string> = new Set([
    'wildResurgenceWildShape',
    'wildResurgenceSpellSlot',
    'uncannyMetabolism',
    'convertSlotToPoints',
    'createSpellSlot',
    'sorcerousRestoration',
    'magicalCunning',
    'arcaneRecovery',
    'naturalRecoveryRestore',
    'naturalRecoveryCast',
    'fontOfInspiration',
]);

/** Activity ids containing this substring may repeat (legacy duplicate-skip exception). */
export const REPEATABLE_ACTIVITY_MARKER = 'weaponAttack';
