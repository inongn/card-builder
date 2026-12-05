type Obj = Record<string, unknown>;

/** What kind of thing an activity card is, for its subtitle. The text is the sheet's (it needs `t()`). */
export type ActivityKind =
    | { kind: 'weaponAttack' }
    | { kind: 'cantrip'; school: string }
    | { kind: 'spell'; school: string; level: string | null }
    | { kind: 'featBenefit' | 'speciesTrait' | 'subclassFeature' | 'classFeature' | 'coreFeature' };

const SCHOOLS = ['abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation'];

const lowerTags = (list: unknown): string[] => (Array.isArray(list) ? list : []).map(t => String(t).toLowerCase());

export function activityKind(activity: Obj): ActivityKind {
    const tags = (Array.isArray(activity.tags) ? activity.tags : []) as string[];
    const lower = lowerTags(tags);

    if ((activity.id && String(activity.id).toLowerCase().includes('weaponattack')) || lower.includes('weaponattack')) return { kind: 'weaponAttack' };

    if (lower.some(t => t === 'cantrip' || t === 'spell' || /^level\d+spell$/i.test(t) || t.endsWith('spell'))) {
        const found = tags.find(t => SCHOOLS.includes(String(t).toLowerCase()));
        const school = found ? found.charAt(0).toUpperCase() + found.slice(1).toLowerCase() : '';
        if (tags.includes('cantrip')) return { kind: 'cantrip', school };
        let level: string | null = null;
        const levelTag = tags.find(t => /^level\d+Spell$/i.test(String(t)));
        if (levelTag) level = levelTag.match(/\d+/)?.[0] ?? null;
        else if (activity.resource) {
            const resource = Array.isArray(activity.resource) ? activity.resource.join(' ') : String(activity.resource);
            level = resource.match(/\d+/)?.[0] ?? null;
        }
        return { kind: 'spell', school, level };
    }

    // Parent tags: species, subclass and class features are the ancestors' kind. A feat comes first: a feat benefit
    // granted by a species trait (human Versatile) or a class feature (Lessons of the First Ones) is still a feat.
    const ancestry = (Array.isArray(activity.sourceAncestry) ? activity.sourceAncestry : []) as Obj[];
    const ancestryTags = ancestry.flatMap(a => lowerTags(a.tags));
    const ancestryIds = ancestry.map(a => String(a.id || '').toLowerCase());
    const ancestryFilled = ancestry.flatMap(a => lowerTags(a.filledTags));

    if (lower.some(t => t.includes('feat')) || ancestryTags.some(t => t.includes('feat')) || ancestryFilled.some(t => t.includes('feat')) || ancestryIds.some(id => id.includes('feat'))) {
        return { kind: 'featBenefit' };
    }
    if (lower.includes('species') || ancestryTags.includes('species') || ancestryIds.some(id => id.startsWith('species-') || id === 'species')) {
        return { kind: 'speciesTrait' };
    }
    if (lower.some(t => t.includes('subclass')) || ancestryTags.some(t => t.includes('subclass')) || ancestryIds.some(id => id.includes('subclass'))) {
        return { kind: 'subclassFeature' };
    }
    if (lower.includes('class') || ancestryTags.includes('class') || ancestryIds.some(id => id.startsWith('class-') || id.includes('class'))) {
        return { kind: 'classFeature' };
    }
    return { kind: 'coreFeature' };
}

/** Limited-use activities (once per rest) show a single toggle instead of dots. */
export function isLimitedUse(activity: Obj): boolean {
    const tags = (Array.isArray(activity.tags) ? activity.tags : []) as string[];
    return activity.uses === 1 || ['innateLR', 'innateSR', 'limitedLR', 'limitedSR'].some(t => tags.includes(t));
}

// ── Extra lines ──────────────────────────────────────────────────────────────

type ExtraLine = string | { name?: unknown; description?: unknown } | null | undefined;

const lineText = (line: ExtraLine): string => {
    if (typeof line === 'object' && line !== null) return `${line.name ? `**${line.name}.** ` : ''}${line.description || ''}`;
    return String(line);
};

const lineHasContent = (line: ExtraLine): boolean => {
    if (!line) return false;
    if (typeof line === 'object') return Boolean((line.name && String(line.name).trim() !== '') || (line.description && String(line.description).trim() !== ''));
    return String(line).trim() !== '';
};

/** Lines that describe a hit or a miss lead; a critical hit follows its hit. Stable for everything else. */
export function sortDescription<T>(lines: readonly T[]): T[] {
    const score = (line: T): number => {
        const description = typeof line === 'object' && line !== null ? String((line as Obj).description || '') : String(line);
        const text = description.toLowerCase();
        if (text.includes('on a critical hit')) return 90;
        if (text.includes('on a hit') || text.includes('when you hit')) return 100;
        if (text.includes('on a miss') || text.includes('when you miss')) return 80;
        return 0;
    };
    return [...lines].sort((a, b) => score(b) - score(a));
}

/** The Markdown lines of an activity's `extra` (empty when it holds no text), in display order. */
export function extraMarkdown(extra: unknown): string[] {
    if (!extra) return [];
    const lines = (Array.isArray(extra) ? extra : [extra]) as ExtraLine[];
    if (!lines.some(lineHasContent)) return [];
    return (Array.isArray(extra) ? sortDescription(lines) : lines).map(lineText);
}
