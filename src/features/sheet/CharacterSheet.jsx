import React, { memo } from 'react';
import { formatBonus } from '../../engine/expr';
import { resourceDotsPerRow } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { AdvantageIndicator } from './AdvantageIndicator';
import { DiceRoller } from './DiceRoller';
import { evaluateHpFormula, usePlayState } from './playState';
import { getIconInfo } from './termIcons';
import { useSheetView } from './useSheetView';

import 'mdui/components/card.js';
import 'mdui/components/chip.js';
import 'mdui/components/icon.js';

/** Current / temporary HP field of the play sheet: free text, resolved to a number on blur or Enter. */
function HpInput({ value, placeholder, onChange }) {
    const resolve = (e) => onChange(evaluateHpFormula(e.target.value));
    return (
        <input
            type="text"
            className="hp-input"
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onBlur={resolve}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    resolve(e);
                    e.target.blur();
                }
            }}
        />
    );
}

/** Advantage, disadvantage and minimum-roll markers of a roll. */
function RollMarkers({ adv, dis, min, exclusive = false }) {
    return (
        <>
            {exclusive ? (adv && !dis && <AdvantageIndicator type="adv" />) : (adv && <AdvantageIndicator type="adv" />)}
            {exclusive ? (dis && !adv && <AdvantageIndicator type="dis" />) : (dis && <AdvantageIndicator type="dis" />)}
            {min && <AdvantageIndicator type="min" value={min} />}
        </>
    );
}

export const CharacterSheet = memo(React.forwardRef(({ char, className, variant, interactive = true }, ref) => {
    const { t } = useLocale();
    const view = useSheetView(char, { classFallback: t('characterSheet.unknownClass') });
    const { playState, updatePlayState, toggleResourceDot } = usePlayState(char);
    const isPlayMode = variant !== 'static' && interactive !== false;

    if (!char || !view) return null;
    const { identity, stats, skills, saves, resources, info, traits } = view;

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
                            <span className="title-primary show-on-print">{char.meta.name}</span>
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
                            <DiceRoller formula={formatBonus(stat.mod, true)} label={`${stat.abbr} check`} interactive={isPlayMode} showIcon={false}>
                                {formatBonus(stat.mod, true)}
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
                                <mdui-icon name={skill.icon} class="icon-small"></mdui-icon>
                                <div className="text-secondary">
                                    <DiceRoller formula={formatBonus(skill.bonus, true)} label={`${skill.name} check`} interactive={isPlayMode} showIcon={false} rollOptions={skill.rollOptions}>
                                        {formatBonus(skill.bonus, true)}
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
                                        <mdui-icon name={save.icon} class="icon-small"></mdui-icon>
                                        <div className="text-secondary">
                                            <DiceRoller formula={formatBonus(save.bonus, true)} label={`${saveName} save`} interactive={isPlayMode} showIcon={false} rollOptions={save.rollOptions}>
                                                {formatBonus(save.bonus, true)}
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
                                {isPlayMode ? <HpInput value={playState.currentHp} placeholder={char.attributes.hp} onChange={(currentHp) => updatePlayState({ currentHp })} /> : null}
                            </div>
                            <div className="important-number">{char.attributes.hp}
                                <div className="text-secondary">(<DiceRoller formula={`1d${char.attributes.hitDie} + ${char.stats.con.mod}`} label="Hit Die roll" interactive={isPlayMode} showIcon={false}>
                                    d{char.attributes.hitDie}{char.stats.con.mod >= 0 ? `+${char.stats.con.mod}` : char.stats.con.mod}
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
                                {char.attributes.initiativeAdvantage && <AdvantageIndicator type="adv" />}
                                {char.attributes.initiativeDisadvantage && <AdvantageIndicator type="dis" />}
                                <DiceRoller formula={formatBonus(char.attributes.initiative, true)} label="Initiative roll" interactive={isPlayMode} showIcon={false}>
                                    {formatBonus(char.attributes.initiative, true)}
                                </DiceRoller>
                            </div>
                            <div className="text-secondary">{t('characterSheet.mod')}</div>
                        </mdui-card>
                        <mdui-card variant="filled" className="inner-card main-card-box">
                            <div className="text-secondary">{t('characterSheet.armor')}</div>
                            <div className="important-number">{char.attributes.ac}</div>
                            <div className="text-secondary">{t('characterSheet.class')}</div>
                        </mdui-card>
                        <mdui-card variant="filled" className="inner-card main-card-box">
                            <div className="text-secondary">{t('characterSheet.movement')}</div>
                            <div className="important-number">{char.attributes.movement.walk}</div>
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
                                            <mdui-icon name={iconInfo?.icon || 'circle'} class="icon-small" style={{ color: `var(--color-${iconInfo?.color})` }}></mdui-icon>
                                            <div className="text-primary resource-name">{res.name}</div>
                                            <div className="resource-right">
                                                {isPlayMode && (
                                                    <div className="resource-dots hide-on-print" style={{ gridTemplateColumns: `repeat(${resourceDotsPerRow(res.quantity)}, auto)` }}>
                                                        {Array(res.quantity).fill(0).map((_, j) => (
                                                            <mdui-icon
                                                                key={j}
                                                                name={j < usedCount ? 'square' : 'crop_square'}
                                                                class={`icon-small icon-rotated resource-dot-interactive ${j < usedCount ? 'used' : ''}`}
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
                                        <span className="trait-name">{trait.name}</span>
                                        <span className=" trait-description">{trait.description}</span>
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
                                            <React.Fragment key={i}>
                                                {s}{i < row.items.length - 1 && ', '}
                                            </React.Fragment>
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
}));
