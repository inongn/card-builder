/**
 * Typed view of the `features/sheet` pieces the print pages use. Those modules are still untyped JavaScript, so
 * TypeScript infers `object` props for them; the casts below state the props they really take. Delete this file
 * and import from `../sheet/*` directly once the sheet is TypeScript.
 */
import type { ComponentType, ReactNode } from 'react';
import type { Character } from '../../engine/build';
import type { GroupedActivities, IdentityView, InfoRow, ProficiencyRow, ResourceView, StatView, TraitView } from '../../engine/sheet';
import { ActivityMarkdown as ActivityMarkdownJs } from '../sheet/ActivityLine';
import { ActivitySheet as ActivitySheetJs } from '../sheet/ActivitySheet';
import { ActivityCard as ActivityCardJs } from '../sheet/ActivityCard';
import { AdvantageIndicator as AdvantageIndicatorJs } from '../sheet/AdvantageIndicator';
import { CharacterSheet as CharacterSheetJs } from '../sheet/CharacterSheet';
import { StatblockCard as StatblockCardJs } from '../sheet/StatblockCard';
import { TermIcons as TermIconsJs } from '../sheet/TermIcons';
import { useActivityLine as useActivityLineJs } from '../sheet/useActivityLine';
import { useSheetView as useSheetViewJs } from '../sheet/useSheetView';

type Obj = Record<string, unknown>;

export interface SheetView {
    identity: IdentityView;
    stats: StatView[];
    skills: ProficiencyRow[];
    saves: ProficiencyRow[];
    resources: ResourceView[];
    info: InfoRow[];
    traits: TraitView[];
}

export const ActivityMarkdown = ActivityMarkdownJs as unknown as ComponentType<{
    text: string;
    name: ReactNode;
    interactive: boolean;
    lineClass: string;
    extraClass: string;
}>;
export const ActivitySheet = ActivitySheetJs as unknown as ComponentType<{
    groupedActivities: GroupedActivities<Obj>;
    characterData: Character;
    printMode?: boolean;
}>;
export const ActivityCard = ActivityCardJs as unknown as ComponentType<{ activity: Obj; variant?: string; char: Character }>;
export const AdvantageIndicator = AdvantageIndicatorJs as unknown as ComponentType<{ type: 'adv' | 'dis' | 'min'; value?: number }>;
export const CharacterSheet = CharacterSheetJs as unknown as ComponentType<{ char: Character; variant?: string; interactive?: boolean }>;
export const StatblockCard = StatblockCardJs as unknown as ComponentType<{ statblock: Obj; variant?: string; char: Character }>;
export const TermIcons = TermIconsJs as unknown as ComponentType<{ text: string | string[] | null | undefined }>;

export const useActivityLine = useActivityLineJs as unknown as (activity: Obj, char: Character) => { name: ReactNode; text: string; resource: string | null };
export const useSheetView = useSheetViewJs as unknown as (char: Character) => SheetView;
