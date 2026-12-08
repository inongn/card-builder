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
import { processDiceInChildren } from './processDice';

import 'mdui/components/card.js';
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

function StatRow({ row, name }: { row: StatRowData; name: string }) {
    const label = row.stat.toUpperCase();
    if (row.kind === 'text') {
        return (
            <div>
                <strong>{label}</strong>
                <div>{processDiceInChildren(row.value, false, `${name} ${label}`)}</div>
            </div>
        );
    }
    return (
        <div>
            <strong>{label}</strong>
            <div>{`${row.score} (${row.modText}/${row.saveText})`}</div>
        </div>
    );
}

export interface StatblockCardProps {
    /** A statblock of the built character (`character.statblocks`). */
    statblock: Record<string, unknown> | null | undefined;
    char: Character;
}

function StatblockCardContent({ statblock, char }: { statblock: Obj; char: Character }) {
    const { t, lang, localize, translations, formatMechanic: describeResolved, term } = useLocale();
    // Statblock entries are synthesized activities: resolve them like any other before describing.
    const formatMechanic = (activity: Obj, character: Obj | null | undefined) => describeResolved(resolveActivity(activity, { character, localize, lang, translations }), character);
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
        p: ({ children }) => <span>{processDiceInChildren(children, false, displayName)}</span>,
    }), [displayName]);

    const headerContent = (
        <div className="statblock-card__header">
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
                        <strong>{t('statblock.hitPoints')}</strong> {processDiceInChildren(String(hp || ''), false, `${displayName} HP`)}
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
                    {statRows.map(row => <StatRow key={row.stat} row={row} name={displayName} />)}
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

/** A statblock (companion, wild shape, summon) as a fixed-size printed card. Play shows AllyCard instead. */
export const StatblockCard = memo(({ statblock, char }: StatblockCardProps) => (
    statblock ? <StatblockCardContent statblock={statblock} char={char} /> : null
));
