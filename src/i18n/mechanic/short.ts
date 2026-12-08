/**
 * Print-only short labels: rewrites a rendered mechanic (Markdown from `formatMechanic`) into the terse form the
 * printed sheet uses. Same facts, fewer words: "_Melee Attack Roll:_ +7, reach 5 feet" becomes "_Melee_ +7, reach 5 ft",
 * "_Dexterity Saving Throw:_ DC 13" becomes "_DEX save_ DC 13", "_Concentration:_ Up to 1 minute" becomes "_Conc._ 1 min".
 * Grammar and word order are the renderers' job; this only shortens labels and units, per language.
 */

type Rule = readonly [RegExp, string | ((...m: string[]) => string)];

const EN_ABILITIES: Record<string, string> = {
    Strength: 'STR', Dexterity: 'DEX', Constitution: 'CON', Intelligence: 'INT', Wisdom: 'WIS', Charisma: 'CHA',
};

const ES_ABILITIES: Record<string, string> = {
    Fuerza: 'FUE', Destreza: 'DES', Constitución: 'CON', Inteligencia: 'INT', Sabiduría: 'SAB', Carisma: 'CAR',
};

const EN: readonly Rule[] = [
    [/_(Melee or Ranged|Melee|Ranged) Attack Roll:_/g, (_, kind) => `_${kind}_`],
    [/_(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:_/g, (_, a) => `_${EN_ABILITIES[a]} save_`],
    [/_Concentration:_ Up to /g, '_Conc._ '],
    [/_Concentration:_/g, '_Conc._'],
    [/_Duration:_ Up to /g, '_Dur._ '],
    [/_Duration:_/g, '_Dur._'],
    // Any other label loses its colon: "_Hit:_" -> "_Hit_"
    [/_([^_\n]+):_/g, (_, label) => `_${label}_`],
    [/_Success_ Half damage\./g, '_Success_ Half.'],
    [/(\d) feet\b/g, '$1 ft'],
    [/(\d)-foot\b/g, '$1-ft'],
    [/(\d) minutes?\b/g, '$1 min'],
    [/(\d) hours?\b/g, '$1 hr'],
    [/(\d) rounds?\b/g, '$1 rnd'],
    [/\bHit Points?\b/g, 'HP'],
    // "2d6+4 Slashing damage" -> "2d6+4 Slashing"
    [/(\d+d\d+(?:\s*[+-]\s*\d+)?) (Acid|Bludgeoning|Cold|Fire|Force|Lightning|Necrotic|Piercing|Poison|Psychic|Radiant|Slashing|Thunder) damage\b/g, '$1 $2'],
];

const ES: readonly Rule[] = [
    [/_Ataque Cuerpo a Cuerpo:_/gi, '_Cuerpo a cuerpo_'],
    [/_Ataque A Distancia:_/gi, '_A distancia_'],
    [/_Salvada de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma):_/g, (_, a) => `_Salv. ${ES_ABILITIES[a]}_`],
    [/_Concentración:_ Hasta /g, '_Conc._ '],
    [/_Concentración:_/g, '_Conc._'],
    [/_Duración:_ Hasta /g, '_Dur._ '],
    [/_Duración:_/g, '_Dur._'],
    [/_([^_\n]+):_/g, (_, label) => `_${label}_`],
    [/_Éxito_ La mitad del daño\./g, '_Éxito_ Mitad.'],
    [/(\d) minutos?\b/g, '$1 min'],
    [/(\d) horas?\b/g, '$1 h'],
    [/\bPuntos de Golpe\b/g, 'PG'],
    [/\bPunto de Golpe\b/g, 'PG'],
];

const RULES: Record<string, readonly Rule[]> = { en: EN, es: ES };

/** The unit rules alone ("feet" -> "ft", "Hit Points" -> "HP"): labels keep their colon and wording. For the play screen. */
export function shortenUnits(text: string, lang: string): string {
    const rules = (RULES[lang] ?? []).filter(([re]) => !re.source.includes('_'));
    return rules.reduce<string>((out, [re, by]) => out.replace(re, by as never), text);
}

/** An ability name as the short labels abbreviate it ("Wisdom" -> "WIS", "Sabiduría" -> "SAB"). */
export function shortAbility(name: string, lang: string): string {
    return (lang === 'es' ? ES_ABILITIES : EN_ABILITIES)[name] ?? name;
}

/** `text` (a rendered mechanic, Markdown) with the print sheet's short labels for `lang`; unchanged for other languages. */
export function shortenMechanic(text: string, lang: string): string {
    const rules = RULES[lang];
    if (!rules || !text) return text;
    return rules.reduce<string>((out, [re, by]) => out.replace(re, by as never), text);
}
