import { memo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Character } from '../../engine/build';
import { formatBonus as formatBonusRaw } from '../../engine/expr';
import { resourceDotsPerRow } from '../../engine/sheet';
import type { ProficiencyRow, ResourceView } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { AdvantageIndicator } from '../sheet/AdvantageIndicator';
import { getIconInfo, termIconProps } from '../sheet/termIcons';
import type { SheetViewData } from '../sheet/useSheetView';
import 'mdui/components/icon.js';

type Obj = Record<string, unknown>;

/** `+3` / `-1`; `formatBonus` returns the number as-is only for NaN, which never occurs for a built character. */
const formatBonus = (value: number) => formatBonusRaw(value) as string;

/** The parts of `character.attributes` the header prints. */
interface PrintedAttributes {
    initiative: number;
    initiativeAdvantage?: boolean;
    initiativeDisadvantage?: boolean;
    ac: number;
    hp: number;
    prof?: number;
    movement: { walk: number };
}

/** Passive Perception: 10 + the Perception bonus, +5 with Advantage, -5 with Disadvantage. `null` without the skill. */
function passivePerception(char: Obj): number | null {
    const skill = ((char.skills ?? {}) as Record<string, Obj>).perception;
    if (!skill || typeof skill.bonus !== 'number') return null;
    const adv = !!skill.adv && !skill.dis;
    const dis = !!skill.dis && !skill.adv;
    return 10 + skill.bonus + (adv ? 5 : 0) - (dis ? 5 : 0);
}

/** Advantage, Disadvantage and minimum-roll markers of a skill or save. */
const RollMarkers = ({ row }: { row: Pick<ProficiencyRow, 'adv' | 'dis' | 'min'> }) => (
    <>
        {row.adv && !row.dis && <AdvantageIndicator type="adv" />}
        {row.dis && !row.adv && <AdvantageIndicator type="dis" />}
        {row.min && <AdvantageIndicator type="min" value={row.min} />}
    </>
);

const Stat = ({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) => (
    <div className={wide ? 'print-header__stat print-header__stat--wide' : 'print-header__stat'}>
        <div className="print-header__label">{label}</div>
        <div className="print-header__value">{children}</div>
    </div>
);

/** A resource: icon, name, one tick box per use (wrapping like the play dots past ten), and its recovery. */
const ResourceRow = ({ res }: { res: ResourceView }) => {
    const info = getIconInfo(res.key);
    return (
        <div className="print-header__resource">
            <mdui-icon name={info?.icon || 'circle'} {...termIconProps(info, 'print-header__resource-icon')} />
            <span className="print-header__resource-name">{res.name}{res.hitDieSuffix}</span>
            <span className="print-header__ticks" style={{ '--print-ticks-per-row': resourceDotsPerRow(res.quantity) } as CSSProperties}>
                {Array.from({ length: res.quantity }, (_, i) => <span key={i} className="print-header__tick" />)}
            </span>
            <span className="print-header__recovery">{res.recovery}</span>
        </div>
    );
};

/**
 * The first page's header band: identity and the combat strip, the ability row with saves beside the resources,
 * the skills grid, and the passive info line.
 */
export const PrintHeader = memo(({ char, view }: { char: Character; view: SheetViewData }) => {
    const { t } = useLocale();
    const { identity, stats, saves, skills, resources, info } = view;
    const attributes = char.attributes as unknown as PrintedAttributes;
    const meta = char.meta as unknown as { name: string; level: number };
    const passive = passivePerception(char as unknown as Obj);
    // Saves are keyed by the ability's full name (`strength`), stats by its abbreviation (`str`)
    const saveOf = (key: string) => saves.find(s => s.key.toLowerCase().startsWith(key.toLowerCase().slice(0, 3)));

    return (
        <header className="print-header">
            <div className="print-header__top">
                <div className="print-header__identity">
                    <div className="print-header__name">{meta.name}</div>
                    <div className="print-header__subtitle">
                        {[`${t('compactPrint.lv')} ${meta.level}`, identity.classWithSubclass].filter(Boolean).join(' ')}
                        {(identity.species || identity.background) && ` · ${[identity.species, identity.background].filter(Boolean).join(' ')}`}
                    </div>
                </div>
                <div className="print-header__strip">
                    <div className="print-header__hp">
                        <Stat label={t('compactPrint.hpMax')}>{attributes.hp}</Stat>
                        <Stat label={t('compactPrint.current')} wide>{''}</Stat>
                        <Stat label={t('compactPrint.temp')} wide>{''}</Stat>
                    </div>
                    <Stat label={t('compactPrint.ac')}>{attributes.ac}</Stat>
                    <Stat label={t('compactPrint.initiative')}>
                        {attributes.initiativeAdvantage && <AdvantageIndicator type="adv" />}
                        {attributes.initiativeDisadvantage && <AdvantageIndicator type="dis" />}
                        {formatBonus(attributes.initiative)}
                    </Stat>
                    <Stat label={t('compactPrint.speed')}>{attributes.movement.walk}</Stat>
                    {attributes.prof !== undefined && <Stat label={t('compactPrint.prof')}>{formatBonus(attributes.prof)}</Stat>}
                    {passive !== null && <Stat label={t('compactPrint.passivePerception')}>{passive}</Stat>}
                </div>
            </div>

            <div className="print-header__middle">
                <div className="print-header__abilities">
                    {stats.map(stat => {
                        const save = saveOf(stat.key);
                        return (
                            <div className="print-header__ability" key={stat.key}>
                                <div className="print-header__label">{stat.abbr}</div>
                                <div className="print-header__value">{formatBonus(stat.mod)}</div>
                                <div className="print-header__score">{stat.score}</div>
                                {save && (
                                    <div className="print-header__save">
                                        <mdui-icon name={save.icon} className="print-header__prof" />
                                        <RollMarkers row={save} />
                                        <strong>{formatBonus(save.bonus)}</strong>
                                        <span className="print-header__label">{t('compactPrint.save')}</span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                {resources.length > 0 && (
                    <div className="print-header__resources">
                        <div className="print-heading">{t('compactPrint.resources')}</div>
                        <div className="print-header__resource-grid">
                            {resources.map(res => <ResourceRow key={res.key} res={res} />)}
                        </div>
                    </div>
                )}
            </div>

            <div>
                <div className="print-heading">{t('compactPrint.skills')}</div>
                <div className="print-header__skills">
                    {skills.map(skill => (
                        <div className="print-header__skill" key={skill.key}>
                            <mdui-icon name={skill.icon} className="print-header__prof" />
                            <strong className="print-header__bonus">{formatBonus(skill.bonus)}</strong>
                            <RollMarkers row={skill} />
                            <span className="print-header__skill-name">{skill.name}</span>
                        </div>
                    ))}
                </div>
            </div>

            {info.length > 0 && (
                <div className="print-header__info">
                    {info.map(row => (
                        <span className="print-header__info-item" key={row.key}>
                            <strong>{t(row.key === 'movement' ? 'characterSheet.speed' : `characterSheet.${row.key}`)}:</strong>{' '}{row.items.join(', ')}
                        </span>
                    ))}
                </div>
            )}
        </header>
    );
});
