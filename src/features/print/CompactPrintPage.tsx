import { memo } from 'react';
import type { CSSProperties, Ref } from 'react';
import type { Character } from '../../engine/build';
import { formatBonus as formatBonusRaw } from '../../engine/expr';
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, groupActivities, sortActivitiesByCategory } from '../../engine/sheet';
import type { GroupedActivities, InfoRow, ResourceView, TraitView } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { getIconInfo } from '../sheet/termIcons';

import { ActivityMarkdown } from '../sheet/ActivityLine';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { AdvantageIndicator } from '../sheet/AdvantageIndicator';
import { TermIcons } from '../sheet/TermIcons';
import { useActivityLine } from '../sheet/useActivityLine';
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

const SectionHeading = ({ label }: { label: string }) => <div className="cps-heading">{label}</div>;

// ── Sections shared by every compact layout ──────────────────────────────────

function ResourceSection({ resources }: { resources: ResourceView[] }) {
    const { t } = useLocale();
    if (resources.length === 0) return null;
    return (
        <>
            <SectionHeading label={t('compactPrint.resources')} />
            <div className="cps-sheet-list">
                {resources.map((res, i) => {
                    const info = getIconInfo(res.key);
                    return (
                        <div className="cps-item cps-resource-item" key={i}>
                            <div className="cps-icon">
                                <mdui-icon name={info?.icon || 'circle'} className="icon-small" style={{ color: `var(--color-${info?.color})` }} />
                            </div>
                            <div className="cps-content cps-line">
                                <strong>
                                    {res.name}
                                    {res.hitDieSuffix}
                                </strong>
                                <div className="cps-resource-right">
                                    <span className="cps-resource-qty">{res.quantity}</span>
                                    <span className="cps-resource-recovery">{res.recovery}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function TraitSection({ traits }: { traits: TraitView[] }) {
    const { t } = useLocale();
    if (traits.length === 0) return null;
    return (
        <>
            <SectionHeading label={t('compactPrint.traits')} />
            <div className="cps-sheet-list">
                {traits.map((trait, i) => (
                    <div className="cps-item" key={trait.id || i}>
                        <div className="cps-content">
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
            <div className="cps-sheet-list">
                {rows.map(row => (
                    <div className="cps-item" key={row.key}>
                        <div className="cps-content">
                            <strong>{t(row.key === 'movement' ? 'characterSheet.speed' : `characterSheet.${row.key}`)}:</strong>{' '}{row.items.join(', ')}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

// ── Compact activity-style item ───────────────────────────────────────────────

const CompactSheetLine = ({ activity, char }: { activity: Obj; char: Character }) => {
    const { name, text, resource } = useActivityLine(activity, char);
    return (
        <div className="cps-item">
            {resource && <div className="cps-icon"><TermIcons text={resource} /></div>}
            <div className="cps-content">
                <ActivityMarkdown text={text} name={name} interactive={false} lineClass="cps-line" extraClass="cps-extra" />
            </div>
        </div>
    );
};

const CompactSheetItem = memo(({ activity, char }: { activity: Obj | null; char: Character }) => (activity ? <CompactSheetLine activity={activity} char={char} /> : null));

// ── Left column: name, combat, HP, resources?, skills, saves, info, traits? ──

export const CompactLeftColumn = memo(({ char, leftColRef, showResources = false, showTraits = false, showIdentity = true }: {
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
        <div className="cps-left-col" ref={leftColRef}>
            {showIdentity && (<>
                {/* Name / subtitle */}
                <div className="cps-name-block">
                    <div className="cps-char-name">{meta.name}</div>
                    <div className="cps-char-sub">
                        {[`${t('compactPrint.lv')} ${meta.level}`, identity.classWithSubclass].filter(Boolean).join(' ')}
                        {(identity.species || identity.background) && (
                            <span className="cps-char-sub2">{' · '}{[identity.species, identity.background].filter(Boolean).join(' ')}</span>
                        )}
                    </div>
                </div>

                {/* Combat row: Initiative, AC, Speed */}
                <div className="cps-combat-row">
                    <div className="cps-stat-box">
                        <div className="cps-stat-label">{t('compactPrint.initiative')}</div>
                        <div className="cps-stat-value">
                            {attributes.initiativeAdvantage && <AdvantageIndicator type="adv" />}
                            {attributes.initiativeDisadvantage && <AdvantageIndicator type="dis" />}
                            {formatBonus(attributes.initiative)}
                        </div>
                    </div>
                    <div className="cps-stat-box">
                        <div className="cps-stat-label">{t('compactPrint.armor')}</div>
                        <div className="cps-stat-value">{attributes.ac}</div>
                    </div>
                    <div className="cps-stat-box">
                        <div className="cps-stat-label">{t('compactPrint.speed')}</div>
                        <div className="cps-stat-value">{attributes.movement.walk}</div>
                    </div>
                </div>

                {/* HP row */}
                <div className="cps-hp-row">
                    <div className="cps-hp-box">
                        <div className="cps-stat-label">{t('compactPrint.hp')}</div>
                        <div className="cps-stat-value">{attributes.hp}</div>
                    </div>
                    <div className="cps-hp-input-box">
                        <div className="cps-stat-label">{t('compactPrint.current')}</div>
                        <div className="cps-hp-blank" />
                    </div>
                    <div className="cps-hp-input-box">
                        <div className="cps-stat-label">{t('compactPrint.temp')}</div>
                        <div className="cps-hp-blank" />
                    </div>
                </div>
            </>)}

            {showResources && <ResourceSection resources={resources} />}

            {/* Skills */}
            <SectionHeading label={t('compactPrint.skills')} />
            <div className="cps-skill-list">
                {skills.map(skill => (
                    <div className="cps-skill-row" key={skill.key}>
                        <span className="cps-skill-stat">{skill.stat.toUpperCase()}</span>
                        <mdui-icon name={skill.icon} className="icon-small cps-prof-icon" />
                        <span className="cps-skill-bonus">{formatBonus(skill.bonus)}</span>
                        <span className="cps-skill-name">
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
            <div className="cps-saves-list">
                {saves.map(save => (
                    <div className="cps-save-row" key={save.key}>
                        <mdui-icon name={save.icon} className="icon-small cps-prof-icon" />
                        <span className="cps-skill-bonus">{formatBonus(save.bonus)}</span>
                        <span className="cps-skill-name">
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

// ── Right column: resources, traits, activities by category ──────────────────

const CompactRightColumn = memo(({ char }: { char: Character }) => {
    const { t } = useLocale();
    const { resources, traits } = useSheetView(char);
    const grouped = groupActivities(sortActivitiesByCategory(char.activities || []));

    return (
        <div className="cps-right-col">
            <ResourceSection resources={resources} />
            <TraitSection traits={traits} />
            {CATEGORY_ORDER.map(key => {
                const activities = grouped[key] || [];
                if (activities.length === 0) return null;
                return (
                    <div key={key} className="aside-card-group">
                        <SectionHeading label={t(CATEGORY_LABEL_KEYS[key])} />
                        <div className="cps-sheet-list">
                            {activities.map((act, idx) => (
                                <CompactSheetItem key={`${act.id || 'act'}-${idx}`} activity={act} char={char} />
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
});

/** One landscape page: identity, vitals and skills on the left, resources, traits and every activity on the right. */
export const CompactPrintPage = memo(({ char, style }: { char: Character | null; style?: CSSProperties }) => {
    if (!char) return null;
    return (
        <div className="cps-page" style={style}>
            <CompactLeftColumn char={char} showResources={false} showTraits={false} />
            <CompactRightColumn char={char} />
        </div>
    );
});

// ── Right column of the compact activity layout ──────────────────────────────

const CompactActivityRightColumn = memo(({ char, activitySlotRef, groupedActivities, showResources = true, showTraits = true }: {
    char: Character;
    activitySlotRef: Ref<HTMLDivElement>;
    groupedActivities: GroupedActivities<Obj>;
    showResources?: boolean;
    showTraits?: boolean;
}) => {
    const { resources, traits } = useSheetView(char);
    return (
        <div className="cps-right-col">
            {/* Resources and traits land here only when they did not fit in column 1 */}
            {!showResources && <ResourceSection resources={resources} />}
            {!showTraits && <TraitSection traits={traits} />}

            {/* Activities slot 0: measured for overflow */}
            <div className="cps-activity-slot" ref={activitySlotRef}>
                <ActivitySheet groupedActivities={groupedActivities} characterData={char} printMode={true} />
            </div>
        </div>
    );
});

/** First page of the compact activity layout: the two-column panel on the left half, the overflow slot on the right half. */
export const CompactActivityPrintPage = memo(({
    char,
    style,
    leftColRef,
    activitySlotRef,
    page1OverflowRef,
    groupedActivities,
    page1OverflowActivities,
    showResourcesInCol1 = true,
    showTraitsInCol1 = true,
}: {
    char: Character | null;
    style?: CSSProperties;
    leftColRef: Ref<HTMLDivElement>;
    activitySlotRef: Ref<HTMLDivElement>;
    page1OverflowRef: Ref<HTMLDivElement>;
    groupedActivities: GroupedActivities<Obj>;
    page1OverflowActivities: GroupedActivities<Obj> | null;
    showResourcesInCol1?: boolean;
    showTraitsInCol1?: boolean;
}) => {
    if (!char) return null;
    return (
        <div className="print-page first-page activity-sheet-print-page" style={style}>
            <div className="print-grid activity-sheet-2x1-grid">
                <div className="compact-charsheet-print-slot">
                    <div className="cps-two-col-panel">
                        <CompactLeftColumn char={char} leftColRef={leftColRef} showResources={showResourcesInCol1} showTraits={showTraitsInCol1} />
                        <CompactActivityRightColumn
                            char={char}
                            activitySlotRef={activitySlotRef}
                            groupedActivities={groupedActivities}
                            showResources={showResourcesInCol1}
                            showTraits={showTraitsInCol1}
                        />
                    </div>
                </div>
                <div className="activity-sheet-print-slot" ref={page1OverflowRef}>
                    {page1OverflowActivities && (
                        <ActivitySheet groupedActivities={page1OverflowActivities} characterData={char} printMode={true} />
                    )}
                </div>
            </div>
        </div>
    );
});
