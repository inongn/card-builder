import { memo, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Character } from '../../engine/build';
import { isWildShape, resolveActivity, resolveStatblock, sortStatblockActions, statblockLanguages, statblockSenses, statblockSpeeds, statblockStatRows, statblockVulnerabilities } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { formatStatblockEntry, statblockEntryLabel } from '../../i18n/statblockFormatter';
import type { EntryTranslations, StatblockEntry, StatblockLike, StatblockSection } from '../../i18n/statblockFormatter';
import { Markdown } from '../../ui/markdown/Markdown';
import type { MarkdownComponents } from '../../ui/markdown/Markdown';
import { DiceRoller } from '../sheet/DiceRoller';
import { processDiceInChildren } from '../sheet/processDice';
import 'mdui/components/icon.js';

type Obj = Record<string, unknown>;

interface AllyFields {
    size?: string;
    classification?: string;
    ac?: string | number;
    hp?: string | number;
    movement?: Obj;
    senses?: Obj;
    vulnerabilities?: string[];
    languages?: string;
    actions?: Obj[];
    bonusActions?: Obj[];
    reactions?: Obj[];
}

/** The fastest of a statblock's speeds (the one worth a chip), as its localized phrase. */
function fastestSpeed(movement: Obj | undefined, phrases: string[]): string | undefined {
    const speeds = Object.values(movement ?? {}).filter(speed => speed !== 0).map(Number);
    if (speeds.length === 0) return undefined;
    return phrases[speeds.indexOf(Math.max(...speeds))];
}

/**
 * A companion, wild shape or summon in play: a tonal card that shows the essentials (AC, HP, Speed) and opens to the
 * full statblock. Printed sheets use StatblockCard instead.
 */
function AllyCardContent({ statblock, char }: { statblock: Obj; char: Character }) {
    const { t, lang, localize, translations, formatMechanic: describeResolved, term } = useLocale();
    const [open, setOpen] = useState(false);
    // The statblock is built on first open and kept, so closing can animate
    const [built, setBuilt] = useState(false);
    const bodyId = useId();
    // Statblock entries are synthesized activities: resolve them like any other before describing.
    const formatMechanic = (activity: Obj, character: Obj | null | undefined) => describeResolved(resolveActivity(activity, { character, localize, lang, translations }), character);
    const { size, classification, ac, hp, movement, senses, vulnerabilities, languages, actions = [], bonusActions = [], reactions = [] } = statblock as AllyFields;
    const wildShape = isWildShape(statblock);

    const { displayName: resolvedName, traits } = useMemo(
        () => resolveStatblock(statblock, { character: char, localize, lang }),
        [statblock, char, localize, lang],
    );
    const name = resolvedName as string;
    const statRows = useMemo(() => statblockStatRows(statblock, char), [statblock, char]);
    const showSaves = statRows.some(row => row.kind === 'score' && row.save !== row.mod);
    const speeds = statblockSpeeds(movement, lang);
    const speedChip = fastestSpeed(movement, speeds);
    const senseLines = statblockSenses(senses, lang);
    const vulnerabilityLines = statblockVulnerabilities(vulnerabilities, lang);
    const languageLine = statblockLanguages(languages, lang);

    const components = useMemo<MarkdownComponents>(() => ({
        p: ({ children }) => <span>{processDiceInChildren(children, true, name)}</span>,
    }), [name]);

    const section = (title: string, content: ReactNode) => (
        <>
            <div className="ally-card__section-title">{title}</div>
            {content}
        </>
    );
    const entries = (list: Obj[], group: StatblockSection) => list.map((entry, i) => (
        <div key={i} className="ally-card__entry">
            <strong>{statblockEntryLabel(entry as StatblockEntry, lang, localize as EntryTranslations)}.</strong>{' '}
            <Markdown components={components}>{formatStatblockEntry(entry as StatblockEntry, statblock as StatblockLike, char, group, formatMechanic)}</Markdown>
        </div>
    ));
    const groups: [string, Obj[], StatblockSection][] = [
        [t('statblock.actions'), sortStatblockActions(actions), 'actions'],
        [t('statblock.bonusActions'), bonusActions, 'bonusActions'],
        [t('statblock.reactions'), reactions, 'reactions'],
    ];
    const facts: [string, string][] = [
        [t('statblock.speed'), speeds.length > 1 ? speeds.join(', ') : ''],
        [t('statblock.damageVulnerabilities'), vulnerabilityLines.join(', ')],
        [t('statblock.senses'), senseLines.join(', ')],
        [t('statblock.languages'), languageLine ?? ''],
    ];

    return (
        <div className={`ally-card${open ? ' is-open' : ''}`}>
            <button type="button" className="ally-card__head" aria-expanded={open} aria-controls={bodyId} onClick={() => { setBuilt(true); setOpen(o => !o); }}>
                <span className={`ally-card__avatar${wildShape ? ' ally-card__avatar--form' : ''}`}>
                    <mdui-icon name={wildShape ? 'cyclone' : 'pets'}></mdui-icon>
                </span>
                <span className="ally-card__id">
                    <span className="ally-card__name">{name}</span>
                    <span className="ally-card__type">{term('sizes', size?.toLowerCase(), size)} {term('creatureTypes', classification?.toLowerCase(), classification)}</span>
                    <span className="ally-card__chips">
                        <span className="ally-card__chip"><mdui-icon name="shield"></mdui-icon>{t('statblock.acShort')} {ac}</span>
                        {!wildShape && hp !== undefined && hp !== '' && (
                            <span className="ally-card__chip"><mdui-icon name="favorite"></mdui-icon>{t('statblock.hpShort')} {hp}</span>
                        )}
                        {speedChip && <span className="ally-card__chip"><mdui-icon name="speed"></mdui-icon>{speedChip}</span>}
                    </span>
                </span>
                <span className="ally-card__chevron" aria-hidden="true"></span>
            </button>

            <div className="ally-card__body" id={bodyId}>
                <div className="ally-card__clip">
                    {built && (
                        <div className="ally-card__detail">
                            {facts.some(([, value]) => value) && (
                                <div className="ally-card__facts">
                                    {facts.filter(([, value]) => value).map(([label, value]) => (
                                        <div key={label}><strong>{label}</strong> {value}</div>
                                    ))}
                                </div>
                            )}

                            {statRows.length > 0 && (
                                <div className="ally-card__abilities">
                                    {statRows.map(row => {
                                        const label = row.stat.toUpperCase();
                                        if (row.kind === 'text') {
                                            return (
                                                <div key={row.stat} className="ally-card__ability">
                                                    <span className="ally-card__ability-label">{label}</span>
                                                    <span className="ally-card__ability-score">{processDiceInChildren(row.value, true, `${name} ${label}`)}</span>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div key={row.stat} className="ally-card__ability">
                                                <span className="ally-card__ability-label">{label}</span>
                                                <DiceRoller formula={row.modText} label={`${name} ${label} check`} interactive={true} showIcon={true}>{row.modText}</DiceRoller>
                                                <span className="ally-card__ability-score">{row.score}</span>
                                                {showSaves && (
                                                    <span className={`ally-card__ability-save${row.save === row.mod ? ' is-same' : ''}`}>
                                                        {t('statblock.save')}{' '}
                                                        <DiceRoller formula={row.saveText} label={`${name} ${label} save`} interactive={true} showIcon={false}>{row.saveText}</DiceRoller>
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {traits.length > 0 && section(t('statblock.traits'), (
                                <div className="ally-card__traits">
                                    {traits.map((trait, i) => (
                                        <div key={i}><strong>{trait.name as string}.</strong> <Markdown components={components}>{trait.description as string}</Markdown></div>
                                    ))}
                                </div>
                            ))}

                            {groups.filter(([, list]) => list.length > 0).map(([title, list, group]) => (
                                <div key={group} className="ally-card__group">{section(title, entries(list, group))}</div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/** A companion, wild shape or summon in play (see AllyCardContent). */
export const AllyCard = memo(({ statblock, char }: { statblock: Obj | null | undefined; char: Character }) => (
    statblock ? <AllyCardContent statblock={statblock} char={char} /> : null
));
