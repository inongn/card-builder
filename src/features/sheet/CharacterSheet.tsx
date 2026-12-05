import { Fragment, memo } from 'react';
import type { FocusEvent, KeyboardEvent, Ref } from 'react';
import type { Character } from '../../engine/build';
import { formatBonus } from '../../engine/expr';
import { resourceDotsPerRow } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { AdvantageIndicator } from './AdvantageIndicator';
import { DiceRoller } from './DiceRoller';
import { evaluateHpFormula, usePlayState } from './playState';
import { getIconInfo } from './termIcons';
import { useSheetView } from './useSheetView';
import { dotsPerRowStyle } from './cardProps';
import type { CardVariant } from './cardProps';

import 'mdui/components/card.js';
import 'mdui/components/icon.js';

/** A modifier with its sign: `+3`, `+0`, `-1`. */
const signed = (value: number): string => String(formatBonus(value));

/** Current / temporary HP field of the play sheet: free text, resolved to a number on blur or Enter. */
function HpInput({ value, placeholder, onChange }: { value: string; placeholder: string | number; onChange: (value: string) => void }) {
    const resolve = (e: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>) => onChange(evaluateHpFormula(e.currentTarget.value));
    return (
        <input
            type="text"
            className="hp-input"
            value={value}
            placeholder={String(placeholder)}
            onChange={(e) => onChange(e.target.value)}
            onBlur={resolve}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    resolve(e);
                    e.currentTarget.blur();
                }
            }}
        />
    );
}

/** Advantage, disadvantage and minimum-roll markers of a roll. */
function RollMarkers({ adv, dis, min, exclusive = false }: { adv?: boolean; dis?: boolean; min?: number; exclusive?: boolean }) {
    return (
        <>
            {exclusive ? (adv && !dis && <AdvantageIndicator type="adv" />) : (adv && <AdvantageIndicator type="adv" />)}
            {exclusive ? (dis && !adv && <AdvantageIndicator type="dis" />) : (dis && <AdvantageIndicator type="dis" />)}
            {min && <AdvantageIndicator type="min" value={min} />}
        </>
    );
}

/** The values of a built character's `attributes` the sheet shows (the object also carries senses, resistances, ...). */
interface SheetAttributes {
    hp: number | string;
    hitDie: number | string;
    ac: number | string;
    initiative: number;
    initiativeAdvantage?: boolean;
    initiativeDisadvantage?: boolean;
    movement: { walk: number | string };
}

export interface CharacterSheetProps {
    char: Character | null | undefined;
    className?: string;
    /** `static` is the printed card: no play widgets. */
    variant?: CardVariant;
    /** `false` renders the play-only widgets (HP fields, roll buttons, resource dots) inert or hidden. */
    interactive?: boolean;
    /** The card's root element (a regular prop since React 19). */
    ref?: Ref<HTMLDivElement>;
}

export const CharacterSheet = memo(({ char, className, variant, interactive = true, ref }: CharacterSheetProps) => {
    const { t } = useLocale();
    const view = useSheetView(char, { classFallback: t('characterSheet.unknownClass') });
    const { playState, updatePlayState, toggleResourceDot } = usePlayState(char);
    const isPlayMode = variant !== 'static' && interactive !== false;

    if (!char || !view) return null;
    const { identity, stats, skills, saves, resources, info, traits } = view;
    // The built character's own fields; their shape is not part of the engine types.
    const attributes = char.attributes as unknown as SheetAttributes;
    const conMod = (char.stats as Record<string, { mod: number }>).con.mod;

    const classLevelStr = [`${t('characterSheet.level')} ${identity.level || 1}`, identity.classWithSubclass].filter(Boolean).join(' ');
    const speciesBgStr = [identity.species, identity.background].filter(Boolean).join(' ');
    const infoLabels = {
        senses: t('characterSheet.senses'), movement: t('characterSheet.movement'), resistances: t('characterSheet.resistances'),
        advantages: t('characterSheet.advantages'), immunities: t('characterSheet.immunities'), tools: t('characterSheet.tools'),
    };

    return (
        <div ref={ref} className={`main-card ${className || ''}`}>
            {/* Header: Name and Level Info */}
            <div className="main-card-row">
                <div className="main-card-column col-span-full">
                    <div className="main-card-title-row">
                        <div className="card-subtitle-container">
                            <span className="title-primary show-on-print">{char.meta.name as string}</span>
                            <div className="print-subtitle-container show-on-print">
                                <span className="card-subtitle">{classLevelStr}</span>
                                <span className="card-subtitle">{speciesBgStr}</span>
                            </div>
                        </div>
                        <div className="title-primary card-subtitle-container hide-on-print">
                            {classLevelStr}
                            <span className="mobile-hidden title-secondary">{speciesBgStr}</span>
                        </div>
                        <div className="title-secondary desktop-hidden hide-on-print">{speciesBgStr}</div>
                    </div>
                </div>
            </div>

            {/* Ability Scores */}
            <div className="main-card-row stat-box-row hide-on-print">
                {stats.map(stat => (
                    <mdui-card variant="filled" className="inner-card main-card-box stat-box" key={stat.key}>
                        <div className="text-secondary">{stat.abbr}</div>
                        <div className="important-number">
                            <DiceRoller formula={signed(stat.mod)} label={`${stat.abbr} check`} interactive={isPlayMode} showIcon={false}>
                                {signed(stat.mod)}
                            </DiceRoller>
                        </div>
                        <div className="text-secondary">{stat.score}</div>
                    </mdui-card>
                ))}
            </div>

            {/* Skills and Vitals */}
            <div className="main-card-row">
                {/* Skills Column */}
                <div className="main-card-column">
                    <mdui-card variant="filled" className="inner-card">
                        {skills.map(skill => (
                            <div className="list-item skill-list-item" key={skill.key}>
                                <div className="text-secondary">{skill.statAbbr}</div>
                                <mdui-icon name={skill.icon} className="icon-small"></mdui-icon>
                                <div className="text-secondary">
                                    <DiceRoller formula={signed(skill.bonus)} label={`${skill.name} check`} interactive={isPlayMode} showIcon={false} rollOptions={skill.rollOptions}>
                                        {signed(skill.bonus)}
                                    </DiceRoller>
                                </div>
                                <div className="text-primary">
                                    <RollMarkers adv={skill.adv} dis={skill.dis} min={skill.min} exclusive />
                                    {skill.name}
                                </div>
                            </div>
                        ))}
                    </mdui-card>

                    {/* Saving Throws */}
                    <mdui-card variant="filled" className="inner-card">
                        <div className="main-card-list saves-list">
                            {saves.map(save => {
                                const saveName = t(`stats.${save.key.toLowerCase()}`, save.name);
                                return (
                                    <div className="list-item saves-list-item" key={save.key}>
                                        <mdui-icon name={save.icon} className="icon-small"></mdui-icon>
                                        <div className="text-secondary">
                                            <DiceRoller formula={signed(save.bonus)} label={`${saveName} save`} interactive={isPlayMode} showIcon={false} rollOptions={save.rollOptions}>
                                                {signed(save.bonus)}
                                            </DiceRoller>
                                        </div>
                                        <div className="text-primary">
                                            <RollMarkers adv={save.adv} dis={save.dis} min={save.min} />
                                            {saveName}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </mdui-card>
                </div>

                {/* Vitals Column */}
                <div className="main-card-column">
                    <mdui-card variant="filled" className="main-card-box main-card-box-hp inner-card">
                        <div className="main-card-box-hp-row">
                            <div className="text-secondary">{t('characterSheet.current')}</div>
                            <div className="text-secondary">{t('characterSheet.max')}</div>
                            <div className="text-secondary">{t('characterSheet.temp')}</div>
                        </div>
                        <div className="main-card-box-hp-row">
                            <div className="important-number">
                                {isPlayMode ? <HpInput value={playState.currentHp} placeholder={attributes.hp} onChange={(currentHp) => updatePlayState({ currentHp })} /> : null}
                            </div>
                            <div className="important-number">{attributes.hp}
                                <div className="text-secondary">(<DiceRoller formula={`1d${attributes.hitDie} + ${conMod}`} label="Hit Die roll" interactive={isPlayMode} showIcon={false}>
                                    d{attributes.hitDie}{conMod >= 0 ? `+${conMod}` : conMod}
                                </DiceRoller>)</div>
                            </div>
                            <div className="important-number">
                                {isPlayMode ? <HpInput value={playState.tempHp} placeholder="0" onChange={(tempHp) => updatePlayState({ tempHp })} /> : null}
                            </div>
                        </div>
                    </mdui-card>

                    <div className="main-card-combat-row">
                        <mdui-card variant="filled" className="inner-card main-card-box">
                            <div className="text-secondary">{t('characterSheet.initiative')}</div>
                            <div className="important-number">
                                {attributes.initiativeAdvantage && <AdvantageIndicator type="adv" />}
                                {attributes.initiativeDisadvantage && <AdvantageIndicator type="dis" />}
                                <DiceRoller formula={signed(attributes.initiative)} label="Initiative roll" interactive={isPlayMode} showIcon={false}>
                                    {signed(attributes.initiative)}
                                </DiceRoller>
                            </div>
                            <div className="text-secondary">{t('characterSheet.mod')}</div>
                        </mdui-card>
                        <mdui-card variant="filled" className="inner-card main-card-box">
                            <div className="text-secondary">{t('characterSheet.armor')}</div>
                            <div className="important-number">{attributes.ac}</div>
                            <div className="text-secondary">{t('characterSheet.class')}</div>
                        </mdui-card>
                        <mdui-card variant="filled" className="inner-card main-card-box">
                            <div className="text-secondary">{t('characterSheet.movement')}</div>
                            <div className="important-number">{attributes.movement.walk}</div>
                            <div className="text-secondary">{t('characterSheet.speed')}</div>
                        </mdui-card>
                    </div>

                    {/* Resources List */}
                    {resources.length > 0 && (
                        <mdui-card variant="filled" className="inner-card">
                            <div className="main-card-list">
                                {resources.map((res, i) => {
                                    const iconInfo = getIconInfo(res.key);
                                    const usedCount = playState.usedResources?.[res.key] || 0;
                                    return (
                                        <div className="list-item resource-list-item" key={i}>
                                            <mdui-icon name={iconInfo?.icon || 'circle'} className="icon-small" style={{ color: `var(--color-${iconInfo?.color})` }}></mdui-icon>
                                            <div className="text-primary resource-name">{res.name}</div>
                                            <div className="resource-right">
                                                {isPlayMode && (
                                                    <div className="resource-dots hide-on-print" style={dotsPerRowStyle(resourceDotsPerRow(res.quantity))}>
                                                        {Array(res.quantity).fill(0).map((_, j) => (
                                                            <mdui-icon
                                                                key={j}
                                                                name={j < usedCount ? 'square' : 'crop_square'}
                                                                className={`icon-small icon-rotated resource-dot-interactive ${j < usedCount ? 'used' : ''}`}
                                                                onClick={() => toggleResourceDot(res.key, j)}
                                                            ></mdui-icon>
                                                        ))}
                                                    </div>
                                                )}
                                                <div className="text-secondary resource-qty show-on-print">{res.quantity}</div>
                                                <div className="text-secondary resource-recovery">{res.recovery}</div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </mdui-card>
                    )}

                    {/* Traits List */}
                    {traits.length > 0 && (
                        <mdui-card variant="filled" className="inner-card">
                            <div className="main-card-list">
                                {traits.map((trait, i) => (
                                    <div className="list-item trait-list-item" key={trait.id || i}>
                                        <span className="trait-name">{trait.name as string}</span>
                                        <span className=" trait-description">{trait.description as string}</span>
                                    </div>
                                ))}
                            </div>
                        </mdui-card>
                    )}

                    {/* Passive Info List */}
                    <mdui-card variant="filled" className="inner-card info-card">
                        <div className="main-card-list">
                            {info.map(row => (
                                <div className="list-item info-list-item" key={row.key}>
                                    <span className="text-secondary">{infoLabels[row.key]}</span>
                                    <span className="text-primary text-right">
                                        {row.items.map((s, i) => (
                                            <Fragment key={i}>
                                                {s}{i < row.items.length - 1 && ', '}
                                            </Fragment>
                                        ))}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </mdui-card>
                </div>
            </div>
        </div>
    );
});
