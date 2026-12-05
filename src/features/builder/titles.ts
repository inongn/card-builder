import type { StepItem } from './nodes';
import { CATEGORIES, STEP_DEFINITIONS } from './steps';

export type Translate = (key: string, fallback?: string) => string;
export type Localize = (id: string | null | undefined, field: string, defaultVal?: string) => string | undefined;

const definedTitle = (key: string | undefined): string | undefined =>
    key && key in STEP_DEFINITIONS ? STEP_DEFINITIONS[key as keyof typeof STEP_DEFINITIONS].title : undefined;

const categoryTitle = (key: string | undefined): string | undefined =>
    key && key in CATEGORIES ? CATEGORIES[key as keyof typeof CATEGORIES].title : undefined;

/** Title of a merged step (skills, spellcasting, equipment...). */
export function mergedStepTitle(item: StepItem, t: Translate): string {
    const stepKey = item.step || item.category;
    return t(`builder.steps.${stepKey}`, item.title || definedTitle(stepKey) || categoryTitle(item.category) || item.category);
}

/** Title of a group of repeated slots: the name of its first slot. */
export function groupTitle(item: StepItem, localize: Localize): string | undefined {
    const firstNode = item.items?.[0]?.node;
    if (firstNode?.id) return localize(firstNode.id, 'name', item.id);
    return firstNode?.name ? localize(firstNode.name.toLowerCase(), 'name', item.id) : item.id;
}

/** Title of an ally step (companion, steed, familiar). */
export function allyStepTitle(item: StepItem, t: Translate): string {
    const allyKey = item.allyType || item.step;
    return t(`builder.steps.${allyKey}`, item.title || definedTitle(allyKey) || item.allyType || '');
}
