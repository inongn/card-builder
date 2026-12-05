import { memo, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Character } from '../../engine/build';
import { isWildShape, resolveActivity, resolveStatblock, sortStatblockActions, statblockLanguages, statblockSenses, statblockSpeeds, statblockVulnerabilities, statblockStatRows } from '../../engine/sheet';
import type { StatRow as StatRowData } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { Markdown } from '../../ui/markdown/Markdown';
import type { MarkdownComponents } from '../../ui/markdown/Markdown';
import { formatStatblockEntry, statblockEntryLabel } from '../../i18n/statblockFormatter';
import type { EntryTranslations, StatblockEntry, StatblockLike, StatblockSection } from '../../i18n/statblockFormatter';
import { AutoFitContent } from './AutoFitContent';
import { DiceRoller } from './DiceRoller';
import { processDiceInChildren } from './processDice';
import { MDUI_CARD_ATTR } from './cardProps';
import type { CardVariant } from './cardProps';

import 'mdui/components/card.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/divider.js';

type Obj = Record<string, unknown>;

/** The fields of a statblock the card itself reads (the rest goes through the engine's resolvers). */
interface StatblockFields {
    size?: string;
    classification?: string;
    ac?: string | number;
    hp?: string | number;
    movement?: Obj;
    senses?: Obj;
    vulnerabilities?: string[];
    languages?: string;
    stats?: Obj;
    actions?: Obj[];
    bonusActions?: Obj[];
    reactions?: Obj[];
}

function StatRow({ row, name, isPlayMode }: { row: StatRowData; name: string; isPlayMode: boolean }) {
    const label = row.stat.toUpperCase();
    if (row.kind === 'text') {
        return (
            <div>
                <strong>{label}</strong>
                <div>{processDiceInChildren(row.value, isPlayMode, `${name} ${label}`)}</div>
            </div>
        );
    }
    return (
        <div>
            <strong>{label}</strong>
            <div>
                {isPlayMode ? (
                    <span>
                        {row.score} (
                        <DiceRoller formula={row.modText} label={`${name} ${label} check`} interactive={true} showIcon={false}>{row.modText}</DiceRoller>
                        /
                        <DiceRoller formula={row.saveText} label={`${name} ${label} save`} interactive={true} showIcon={false}>{row.saveText}</DiceRoller>
                        )
                    </span>
                ) : (
                    `${row.score} (${row.modText}/${row.saveText})`
                )}
            </div>
        </div>
    );
}

export interface StatblockCardProps {
    /** A statblock of the built character (`character.statblocks`). */
    statblock: Record<string, unknown> | null | undefined;
    /** `collapsible` in play, fixed-size `static` when printed. */
    variant?: CardVariant;
    char: Character;
}

function StatblockCardContent({ statblock, variant, char }: { statblock: Obj; variant: CardVariant; char: Character }) {
    const { t, lang, localize, translations, formatMechanic: describeResolved, term } = useLocale();
    // Statblock entries are synthesized activities: resolve them like any other before describing.
    const formatMechanic = (activity: Obj, character: Obj | null | undefined) => describeResolved(resolveActivity(activity, { character, localize, lang, translations }), character);
    const isPlayMode = variant !== 'static';
    // The data's own fields; their shape is not part of the engine types.
    const { size, classification, ac, hp, movement, senses, vulnerabilities, languages, actions = [], bonusActions = [], reactions = [] } = statblock as StatblockFields;
    const wildShape = isWildShape(statblock);

    const { displayName: resolvedName, traits } = useMemo(
        () => resolveStatblock(statblock, { character: char, localize, lang }),
        [statblock, char, localize, lang],
    );
    const displayName = resolvedName as string;
    const statRows = useMemo(() => statblockStatRows(statblock, char), [statblock, char]);
    const speeds = statblockSpeeds(movement, lang);
    const senseLines = statblockSenses(senses, lang);
    const vulnerabilityLines = statblockVulnerabilities(vulnerabilities, lang);
    const languageLine = statblockLanguages(languages, lang);

    const components = useMemo<MarkdownComponents>(() => ({
        p: ({ children }) => <span>{processDiceInChildren(children, isPlayMode, displayName)}</span>,
    }), [isPlayMode, displayName]);

    const headerContent = (
        <div className="statblock-card__header" slot={variant === 'collapsible' ? 'header' : undefined}>
            <span className="statblock-card__title">{displayName}</span>
            <div className="statblock-card__meta">
                <span className="text-secondary">{term('sizes', size?.toLowerCase(), size)} {term('creatureTypes', classification?.toLowerCase(), classification)}</span>
            </div>
        </div>
    );

    const section = (title: string, entries: ReactNode[]) => entries.length > 0 && (
        <div>
            <div className="statblock-card__section">
                <span className="statblock-card__section-title">{title}</span>
                <mdui-divider className="statblock-card__divider statblock-card__divider--fill"></mdui-divider>
            </div>
            {entries}
        </div>
    );
    const entryRows = (list: Obj[], group: StatblockSection) => list.map((action, i) => (
        <div key={i}>
            <strong>{statblockEntryLabel(action as StatblockEntry, lang, localize as EntryTranslations)}.</strong> <Markdown components={components}>{formatStatblockEntry(action as StatblockEntry, statblock as StatblockLike, char, group, formatMechanic)}</Markdown>
        </div>
    ));

    const bodyContent = (
        <div className="statblock-card__body">
            <div>
                <div>
                    <strong>{t('statblock.armorClass')}</strong> {ac}
                </div>
                {!wildShape && hp && (
                    <div>
                        <strong>{t('statblock.hitPoints')}</strong> {processDiceInChildren(String(hp || ''), isPlayMode, `${displayName} HP`)}
                    </div>
                )}
                {speeds.length > 0 && (
                    <div>
                        <strong>{t('statblock.speed')}</strong> {speeds.join(', ')}
                    </div>
                )}
            </div>
            <div>
                {vulnerabilityLines.length > 0 && (
                    <div>
                        <strong>{t('statblock.damageVulnerabilities')}</strong> {vulnerabilityLines.join(', ')}
                    </div>
                )}
                {senseLines.length > 0 && (
                    <div>
                        <strong>{t('statblock.senses')}</strong> {senseLines.join(', ')}
                    </div>
                )}
                {languageLine && (
                    <div>
                        <strong>{t('statblock.languages')}</strong> {languageLine}
                    </div>
                )}
            </div>
            <mdui-divider className="statblock-card__divider"></mdui-divider>

            {!!statblock.stats && (
                <div className="statblock-card__stats">
                    {statRows.map(row => <StatRow key={row.stat} row={row} name={displayName} isPlayMode={isPlayMode} />)}
                </div>
            )}

            <div>
                {traits.length > 0 && section(t('statblock.traits'), traits.map((trait, i) => (
                    <div key={i}>
                        <strong>{trait.name as string}.</strong> <Markdown components={components}>{trait.description as string}</Markdown>
                    </div>
                )))}
                {section(t('statblock.actions'), entryRows(sortStatblockActions(actions), 'actions'))}
                {section(t('statblock.bonusActions'), entryRows(bonusActions, 'bonusActions'))}
                {section(t('statblock.reactions'), entryRows(reactions, 'reactions'))}
            </div>
        </div>
    );

    if (variant === 'static') {
        return (
            <mdui-card variant="outlined" className="statblock-card statblock-card--static">
                {headerContent}
                <div className="statblock-card__fit">
                    <AutoFitContent minFontSize={0.3} maxFontSize={0.78}>
                        {bodyContent}
                    </AutoFitContent>
                </div>
            </mdui-card>
        );
    }

    return (
        <mdui-collapse-item {...MDUI_CARD_ATTR} className="statblock-card statblock-card--collapsible">
            {headerContent}
            {bodyContent}
        </mdui-collapse-item>
    );
}

/** A statblock (companion, wild shape, summon) as a card: collapsible in play, fixed-size (`static`) when printed. */
export const StatblockCard = memo(({ statblock, variant = 'collapsible', char }: StatblockCardProps) => (
    statblock ? <StatblockCardContent statblock={statblock} variant={variant} char={char} /> : null
));
