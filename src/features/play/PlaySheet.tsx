import { Fragment, memo } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import type { Character } from '../../engine/build';
import { formatBonus } from '../../engine/expr';
import { passivePerception, resourceDotsPerRow } from '../../engine/sheet';
import type { ProficiencyRow } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { AdvantageIndicator } from '../sheet/AdvantageIndicator';
import { dotsPerRowStyle } from '../sheet/cardProps';
import { DiceRoller } from '../sheet/DiceRoller';
import { evaluateHpFormula } from '../sheet/playState';
import type { PlayState } from '../../app/playStates';
import { getIconInfo, termIconProps } from '../sheet/termIcons';
import { useSheetView } from '../sheet/useSheetView';

import 'mdui/components/icon.js';

/** A modifier with its sign: `+3`, `+0`, `-1`. */
const signed = (value: number): string => String(formatBonus(value));

/** Current / temporary HP field: free text, resolved to a number on blur or Enter. */
function HpInput({ value, placeholder, label, onChange }: { value: string; placeholder: string | number; label: string; onChange: (value: string) => void }) {
    const resolve = (e: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>) => onChange(evaluateHpFormula(e.currentTarget.value));
    return (
        <input
            type="text"
            inputMode="numeric"
            className="play-sheet__hp-input"
            aria-label={label}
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

/** Advantage, disadvantage and minimum-roll markers of a roll (an advantage cancelled by a disadvantage shows neither). */
function RollMarkers({ row }: { row: Pick<ProficiencyRow, 'adv' | 'dis' | 'min'> }) {
    return (
        <>
            {row.adv && !row.dis && <AdvantageIndicator type="adv" />}
            {row.dis && !row.adv && <AdvantageIndicator type="dis" />}
            {row.min && <AdvantageIndicator type="min" value={row.min} />}
        </>
    );
}

/** The built character's own fields the sheet shows (the object also carries senses, resistances, ...). */
interface SheetAttributes {
    hp: number | string;
    hitDie: number | string;
    ac: number | string;
    prof?: number;
    initiative: number;
    initiativeAdvantage?: boolean;
    initiativeDisadvantage?: boolean;
    movement: { walk: number | string };
}

export interface PlaySheetProps {
    char: Character;
    playState: PlayState;
    updatePlayState: (patch: Partial<PlayState>) => void;
    toggleResourceDot: (resKey: string, dotIndex: number) => void;
}

/**
 * The play screen's sheet, ordered by use at the table: hit points and the combat numbers, resources, abilities with
 * their saves, skills, then features and passive info. Print has its own layouts (features/print).
 */
export const PlaySheet = memo(({ char, playState, updatePlayState, toggleResourceDot }: PlaySheetProps) => {
    const { t } = useLocale();
    const view = useSheetView(char, { classFallback: t('characterSheet.unknownClass') });
    const { identity, stats, skills, saves, resources, info, traits } = view;
    const attributes = char.attributes as unknown as SheetAttributes;
    const conMod = (char.stats as Record<string, { mod: number }>).con.mod;
    const passive = passivePerception(char as unknown as Record<string, unknown>);
    // Each save names its ability (`strength` -> `stat: str`)
    const saveStats = (char.saves ?? {}) as Record<string, { stat?: string }>;
    const saveOf = (statKey: string) => saves.find(s => String(saveStats[s.key]?.stat ?? '').toLowerCase() === statKey.toLowerCase());

    const classLevel = [`${t('characterSheet.level')} ${identity.level || 1}`, identity.classWithSubclass].filter(Boolean).join(' ');
    const origin = [identity.species, identity.background].filter(Boolean).join(' ');
    const infoLabels = {
        senses: t('characterSheet.senses'), movement: t('characterSheet.movement'), resistances: t('characterSheet.resistances'),
        advantages: t('characterSheet.advantages'), immunities: t('characterSheet.immunities'), tools: t('characterSheet.tools'),
    };
    const hitDie = `d${attributes.hitDie}${conMod >= 0 ? `+${conMod}` : conMod}`;

    return (
        <div className="play-sheet">
            <div className="play-sheet__identity">
                <span className="play-sheet__class">{classLevel}</span>
                {origin && <span> · {origin}</span>}
            </div>

            <section className="play-sheet__segments play-sheet__vitals">
                <div className="play-sheet__segment play-sheet__hp">
                    <label className="play-sheet__hp-field">
                        <span className="play-sheet__label">{t('characterSheet.hitPoints')}</span>
                        <span className="play-sheet__hp-line">
                            <HpInput
                                value={playState.currentHp}
                                placeholder={attributes.hp}
                                label={t('characterSheet.current')}
                                onChange={(currentHp) => updatePlayState({ currentHp })}
                            />
                            <span className="play-sheet__hp-max">/ {attributes.hp}</span>
                            <DiceRoller formula={`1d${attributes.hitDie} + ${conMod}`} label="Hit Die roll" showIcon={false}>{hitDie}</DiceRoller>
                        </span>
                    </label>
                    <label className="play-sheet__hp-field play-sheet__hp-field--temp">
                        <span className="play-sheet__label">{t('characterSheet.temp')}</span>
                        <HpInput value={playState.tempHp} placeholder="0" label={t('characterSheet.temp')} onChange={(tempHp) => updatePlayState({ tempHp })} />
                    </label>
                </div>
                <div className="play-sheet__segment play-sheet__stats">
                    <div className="play-sheet__stat">
                        <span className="play-sheet__stat-value">{attributes.ac}</span>
                        <span className="play-sheet__label">{t('playSheet.ac')}</span>
                    </div>
                    <div className="play-sheet__stat">
                        <span className="play-sheet__stat-value">
                            {attributes.initiativeAdvantage && !attributes.initiativeDisadvantage && <AdvantageIndicator type="adv" />}
                            {attributes.initiativeDisadvantage && !attributes.initiativeAdvantage && <AdvantageIndicator type="dis" />}
                            <DiceRoller formula={signed(attributes.initiative)} label="Initiative roll" showIcon={false}>{signed(attributes.initiative)}</DiceRoller>
                        </span>
                        <span className="play-sheet__label">{t('characterSheet.initiative')}</span>
                    </div>
                    <div className="play-sheet__stat">
                        <span className="play-sheet__stat-value">{attributes.movement.walk}</span>
                        <span className="play-sheet__label">{t('characterSheet.speed')}</span>
                    </div>
                    {attributes.prof !== undefined && (
                        <div className="play-sheet__stat">
                            <span className="play-sheet__stat-value">{signed(attributes.prof)}</span>
                            <span className="play-sheet__label">{t('playSheet.proficiencyBonus')}</span>
                        </div>
                    )}
                    {passive !== null && (
                        <div className="play-sheet__stat">
                            <span className="play-sheet__stat-value">{passive}</span>
                            <span className="play-sheet__label">{t('playSheet.passivePerception')}</span>
                        </div>
                    )}
                </div>
            </section>

            {resources.length > 0 && (
                <section className="play-sheet__card play-sheet__resources">
                    {resources.map(res => {
                        const iconInfo = getIconInfo(res.key);
                        const used = playState.usedResources?.[res.key] || 0;
                        return (
                            <div className="play-sheet__resource" key={res.key}>
                                <mdui-icon name={iconInfo?.icon || 'circle'} {...termIconProps(iconInfo, 'icon-small')}></mdui-icon>
                                <span className="play-sheet__resource-name">{res.name}</span>
                                <span className="resource-dots" style={dotsPerRowStyle(resourceDotsPerRow(res.quantity))}>
                                    {Array.from({ length: res.quantity }, (_, j) => (
                                        <mdui-icon
                                            key={j}
                                            name={j < used ? 'square' : 'crop_square'}
                                            className={`icon-small icon-rotated resource-dot-interactive ${j < used ? 'is-used' : ''}`}
                                            onClick={() => toggleResourceDot(res.key, j)}
                                        ></mdui-icon>
                                    ))}
                                </span>
                                <span className="play-sheet__recovery">{res.recovery}</span>
                            </div>
                        );
                    })}
                </section>
            )}

            <section className="play-sheet__abilities">
                {stats.map(stat => {
                    const save = saveOf(stat.key);
                    const saveName = save ? t(`stats.${save.key.toLowerCase()}`, save.name) : '';
                    return (
                        <div className="play-sheet__segments play-sheet__ability" key={stat.key}>
                            <div className="play-sheet__segment play-sheet__ability-check">
                                <span className="play-sheet__label play-sheet__ability-name">{stat.abbr}</span>
                                <span className="play-sheet__ability-mod">
                                    <DiceRoller formula={signed(stat.mod)} label={`${stat.abbr} check`} showIcon={false}>{signed(stat.mod)}</DiceRoller>
                                </span>
                                <span className="play-sheet__label">{stat.score}</span>
                            </div>
                            {save && (
                                <span className="play-sheet__segment play-sheet__save">
                                    <mdui-icon name={save.icon} className="play-sheet__prof"></mdui-icon>
                                    <RollMarkers row={save} />
                                    <DiceRoller formula={signed(save.bonus)} label={`${saveName} save`} showIcon={false} rollOptions={save.rollOptions}>
                                        {signed(save.bonus)}
                                    </DiceRoller>
                                </span>
                            )}
                        </div>
                    );
                })}
            </section>

            <section className="play-sheet__card play-sheet__skills">
                {skills.map(skill => (
                    <div className="play-sheet__skill" key={skill.key}>
                        <mdui-icon name={skill.icon} className="play-sheet__prof"></mdui-icon>
                        <span className={`play-sheet__skill-name${skill.icon === 'radio_button_unchecked' ? '' : ' play-sheet__skill-name--proficient'}`}>
                            <RollMarkers row={skill} />
                            {skill.name}
                        </span>
                        <DiceRoller formula={signed(skill.bonus)} label={`${skill.name} check`} showIcon={false} rollOptions={skill.rollOptions}>
                            {signed(skill.bonus)}
                        </DiceRoller>
                    </div>
                ))}
            </section>

            {(traits.length > 0 || info.length > 0) && (
                <section className="play-sheet__segments play-sheet__features">
                    {traits.length > 0 && (
                        <div className="play-sheet__segment play-sheet__traits">
                            {traits.map((trait, i) => (
                                <p className="play-sheet__trait" key={trait.id || i}>
                                    <strong>{trait.name as string}.</strong> {trait.description as string}
                                </p>
                            ))}
                        </div>
                    )}
                    {info.length > 0 && (
                        <p className="play-sheet__segment play-sheet__info">
                            {info.map((row, i) => (
                                <Fragment key={row.key}>
                                    {i > 0 && ' · '}
                                    <strong>{infoLabels[row.key]}</strong> {row.items.join(', ')}
                                </Fragment>
                            ))}
                        </p>
                    )}
                </section>
            )}
        </div>
    );
});
