import { memo } from 'react';
import type { Ref } from 'react';
import type { Character } from '../../engine/build';
import { formatBonus as formatBonusRaw } from '../../engine/expr';
import type { GroupedActivities, InfoRow, ResourceView, TraitView } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { getIconInfo, termIconProps } from '../sheet/termIcons';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { AdvantageIndicator } from '../sheet/AdvantageIndicator';
import { useSheetView } from '../sheet/useSheetView';
import 'mdui/components/icon.js';

type Obj = Record<string, unknown>;

/** `+3` / `-1`; `formatBonus` returns the number as-is only for NaN, which never occurs for a built character. */
const formatBonus = (value: number) => formatBonusRaw(value) as string;

/** The parts of `character.attributes` and `character.meta` the sheet prints. */
interface PrintedAttributes {
    initiative: number;
    initiativeAdvantage?: boolean;
    initiativeDisadvantage?: boolean;
    ac: number;
    hp: number;
    movement: { walk: number };
}
interface PrintedMeta { name: string; level: number }

const SectionHeading = ({ label }: { label: string }) => <div className="print-heading print-heading--section">{label}</div>;

// ── Sections of the sidebar ──────────────────────────────────

export function ResourceSection({ resources }: { resources: ResourceView[] }) {
    const { t } = useLocale();
    if (resources.length === 0) return null;
    return (
        <>
            <SectionHeading label={t('compactPrint.resources')} />
            <div className="print-list">
                {resources.map((res, i) => {
                    const info = getIconInfo(res.key);
                    return (
                        <div className="print-item print-item--resource" key={i}>
                            <div className="print-item__icon">
                                <mdui-icon name={info?.icon || 'circle'} {...termIconProps(info, 'icon-small')} />
                            </div>
                            <div className="print-item__content print-item__line">
                                <strong>
                                    {res.name}
                                    {res.hitDieSuffix}
                                </strong>
                                <div className="print-item__figures">
                                    <span className="print-item__qty">{res.quantity}</span>
                                    <span className="print-item__recovery">{res.recovery}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

export function TraitSection({ traits }: { traits: TraitView[] }) {
    const { t } = useLocale();
    if (traits.length === 0) return null;
    return (
        <>
            <SectionHeading label={t('compactPrint.traits')} />
            <div className="print-list">
                {traits.map((trait, i) => (
                    <div className="print-item" key={trait.id || i}>
                        <div className="print-item__content">
                            <strong>{String(trait.name)}.</strong>{' '}<em>{String(trait.description)}</em>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

function InfoSection({ rows }: { rows: InfoRow[] }) {
    const { t } = useLocale();
    if (rows.length === 0) return null;
    return (
        <>
            <SectionHeading label={t('compactPrint.info')} />
            <div className="print-list">
                {rows.map(row => (
                    <div className="print-item" key={row.key}>
                        <div className="print-item__content">
                            <strong>{t(row.key === 'movement' ? 'characterSheet.speed' : `characterSheet.${row.key}`)}:</strong>{' '}{row.items.join(', ')}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

// ── Sidebar: name, combat, HP, resources?, skills, saves, info, traits? ──

/** The character's left column on both orientations; `leftColRef` is measured for spillover. */
export const PrintSidebar = memo(({ char, leftColRef, showResources = false, showTraits = false, showIdentity = true }: {
    char: Character;
    leftColRef?: Ref<HTMLDivElement>;
    showResources?: boolean;
    showTraits?: boolean;
    showIdentity?: boolean;
}) => {
    const { t } = useLocale();
    const view = useSheetView(char);
    const { identity, skills, saves, resources, info, traits } = view;
    const attributes = char.attributes as unknown as PrintedAttributes;
    const meta = char.meta as unknown as PrintedMeta;

    return (
        <div className="print-sidebar" ref={leftColRef}>
            {showIdentity && (<>
                {/* Name / subtitle */}
                <div className="print-sidebar__identity">
                    <div className="print-sidebar__name">{meta.name}</div>
                    <div className="print-sidebar__subtitle">
                        {[`${t('compactPrint.lv')} ${meta.level}`, identity.classWithSubclass].filter(Boolean).join(' ')}
                        {(identity.species || identity.background) && (
                            <span className="print-sidebar__subtitle-extra">{' · '}{[identity.species, identity.background].filter(Boolean).join(' ')}</span>
                        )}
                    </div>
                </div>

                {/* Combat row: Initiative, AC, Speed */}
                <div className="print-sidebar__combat">
                    <div className="print-stat print-stat--combat">
                        <div className="print-stat__label">{t('compactPrint.initiative')}</div>
                        <div className="print-stat__value">
                            {attributes.initiativeAdvantage && <AdvantageIndicator type="adv" />}
                            {attributes.initiativeDisadvantage && <AdvantageIndicator type="dis" />}
                            {formatBonus(attributes.initiative)}
                        </div>
                    </div>
                    <div className="print-stat print-stat--combat">
                        <div className="print-stat__label">{t('compactPrint.armor')}</div>
                        <div className="print-stat__value">{attributes.ac}</div>
                    </div>
                    <div className="print-stat print-stat--combat">
                        <div className="print-stat__label">{t('compactPrint.speed')}</div>
                        <div className="print-stat__value">{attributes.movement.walk}</div>
                    </div>
                </div>

                {/* HP row */}
                <div className="print-sidebar__hp">
                    <div className="print-stat print-stat--hp">
                        <div className="print-stat__label">{t('compactPrint.hp')}</div>
                        <div className="print-stat__value">{attributes.hp}</div>
                    </div>
                    <div className="print-stat print-stat--input">
                        <div className="print-stat__label">{t('compactPrint.current')}</div>
                        <div className="print-stat__blank" />
                    </div>
                    <div className="print-stat print-stat--input">
                        <div className="print-stat__label">{t('compactPrint.temp')}</div>
                        <div className="print-stat__blank" />
                    </div>
                </div>
            </>)}

            {showResources && <ResourceSection resources={resources} />}

            {/* Skills */}
            <SectionHeading label={t('compactPrint.skills')} />
            <div className="print-list">
                {skills.map(skill => (
                    <div className="print-row print-row--skill" key={skill.key}>
                        <span className="print-row__stat">{skill.stat.toUpperCase()}</span>
                        <mdui-icon name={skill.icon} className="icon-small print-row__icon" />
                        <span className="print-row__bonus">{formatBonus(skill.bonus)}</span>
                        <span className="print-row__name">
                            {skill.adv && !skill.dis && <AdvantageIndicator type="adv" />}
                            {skill.dis && !skill.adv && <AdvantageIndicator type="dis" />}
                            {skill.min && <AdvantageIndicator type="min" value={skill.min} />}
                            {skill.name}
                        </span>
                    </div>
                ))}
            </div>

            {/* Saving Throws */}
            <SectionHeading label={t('compactPrint.savingThrows')} />
            <div className="print-list">
                {saves.map(save => (
                    <div className="print-row print-row--save" key={save.key}>
                        <mdui-icon name={save.icon} className="icon-small print-row__icon" />
                        <span className="print-row__bonus">{formatBonus(save.bonus)}</span>
                        <span className="print-row__name">
                            {save.adv && <AdvantageIndicator type="adv" />}
                            {save.dis && <AdvantageIndicator type="dis" />}
                            {save.min && <AdvantageIndicator type="min" value={save.min} />}
                            {save.name}
                        </span>
                    </div>
                ))}
            </div>

            <InfoSection rows={info} />
            {showTraits && <TraitSection traits={traits} />}
        </div>
    );
});

/** A column of the page that holds an activity sheet; its overflow is measured by PrintScreen. */
export const ActivitySlot = ({ slotRef, groupedActivities, char }: { slotRef: Ref<HTMLDivElement>; groupedActivities: GroupedActivities<Obj> | null; char: Character }) => (
    <div className="print-activity-slot" ref={slotRef}>
        {groupedActivities && (
            <ActivitySheet groupedActivities={groupedActivities} characterData={char} printMode={true} />
        )}
    </div>
);
