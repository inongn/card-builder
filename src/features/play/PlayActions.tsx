import { memo, useMemo, useState } from 'react';
import type { Character } from '../../engine/build';
import { activityCost, CATEGORY_LABEL_KEYS, PLAY_CATEGORY_ORDER, resolveActivity } from '../../engine/sheet';
import type { ActivityCategory, GroupedActivities } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import type { MechanicHead, MechanicParts } from '../../i18n/mechanic';
import { ActivityMarkdown } from '../sheet/ActivityLine';
import { DiceRoller } from '../sheet/DiceRoller';
import type { PlayState } from '../sheet/playState';
import { TermIcons } from '../sheet/TermIcons';

import 'mdui/components/icon.js';

type Activity = Record<string, unknown>;

/** The `**Name.**` head the formatter leads with: the item shows the name in its own row. */
const HEAD = /^\*\*[^*]*\*\*\s*/;

type ActionView = { name: string; parts: MechanicParts; cost: ReturnType<typeof activityCost>; row: boolean };

/** Each activity's name, mechanic parts and cost, formatted once per character and language. */
function useActionViews(activities: Activity[], char: Character): ActionView[] {
    const { lang, localize, translations, formatMechanicParts } = useLocale();
    return useMemo(() => activities.map(activity => {
        const parts = formatMechanicParts(resolveActivity(activity, { character: char, localize, lang, translations }), char);
        const cost = activityCost(activity, char as unknown as Activity);
        return {
            name: localize(activity.id as string, 'name', activity.name) as string,
            parts,
            cost,
            // An attack or save with nothing else to say: a row of the attacks card.
            row: !!parts.head && !parts.duration && !parts.upcast && !cost,
        };
    }), [activities, char, lang, localize, translations, formatMechanicParts]);
}

/** A save's chip: ability and DC, outlined because it is a number to beat, not a roll. */
function SaveChip({ save }: { save: NonNullable<MechanicHead['save']> }) {
    const { t } = useLocale();
    return <span className="play-action__dc">{save.ability} {t('playActions.dc')} {save.dc}</span>;
}

/** The damage types and the reach, range or target: "Piercing · 150 ft". */
function useHeadMeta(head: MechanicHead): string {
    const { term } = useLocale();
    const types = head.damageTypes.map(d => term('damageTypes', d.toLowerCase(), d)).join(', ');
    return [types, head.target].filter(Boolean).join(' · ');
}

/** One row of the attacks card: name, roll or DC, damage and meta in columns shared with the other rows; the rider under them. */
function AttackRow({ name, head }: { name: string; head: MechanicHead }) {
    const meta = useHeadMeta(head);
    return (
        <div className="play-attack">
            <span className="play-action__name">{name}</span>
            <span className="play-attack__cell">
                {head.save ? <SaveChip save={head.save} />
                    : head.bonus && <DiceRoller formula={head.bonus} label={`${name} attack`} showIcon={false}>{head.bonus}</DiceRoller>}
            </span>
            <span className="play-attack__cell">
                {head.dice && <DiceRoller formula={head.dice} label={`${name} damage`} showIcon={false}>{head.dice}</DiceRoller>}
            </span>
            <span className="play-action__meta">{meta}</span>
            {head.rider && (
                <div className="play-attack__rider">
                    <ActivityMarkdown text={head.rider} name={name} interactive lineClass="play-action__line" extraClass="play-action__extra" />
                </div>
            )}
        </div>
    );
}

/** A head inside an item's text: the rolls, the meta and the rider as one line. */
function HeadLine({ name, head }: { name: string; head: MechanicHead }) {
    const meta = useHeadMeta(head);
    const lead = head.bonus || head.dice ? `${meta}.` : `${meta.charAt(0).toUpperCase()}${meta.slice(1)}.`;
    return (
        <div className="play-action__line">
            {head.bonus && <><DiceRoller formula={head.bonus} label={`${name} attack`} showIcon={false}>{head.bonus}</DiceRoller>{' '}</>}
            {head.dice && <><DiceRoller formula={head.dice} label={`${name} damage`} showIcon={false}>{head.dice}</DiceRoller>{' '}</>}
            {lead}
            {head.rider && <>{' '}<ActivityMarkdown text={head.rider} name={name} interactive lineClass="play-action__inline" extraClass="play-action__extra" /></>}
        </div>
    );
}

/**
 * One activity: a name row (name, a save's DC, its duration, and what it costs with the uses left at the end) over
 * the mechanic text, which starts with the attack or save head when there is one.
 */
const PlayActionItem = memo(({ view, playState }: { view: ActionView; playState: PlayState }) => {
    const { t } = useLocale();
    const { name, parts, cost } = view;
    const { text, duration, head, upcast } = parts;
    const body = text.replace(HEAD, '');
    const resourceKey = cost?.resource ? String(cost.resource.id || cost.resource.name) : '';
    const quantity = Number(cost?.resource?.quantity) || 0;
    const left = Math.max(0, quantity - (playState.usedResources?.[resourceKey] || 0));

    return (
        <div className="play-action">
            <div className="play-action__head">
                <span className="play-action__name">{name}</span>
                {head?.save && <SaveChip save={head.save} />}
                {duration && (
                    <span className="play-action__tag">
                        {duration.concentration ? `${t('playActions.concentration')} ${duration.span}` : duration.span}
                    </span>
                )}
                {cost && (
                    <span className="play-action__cost">
                        <TermIcons text={cost.term} />
                        {quantity > 0 && <span>{left}/{quantity}</span>}
                    </span>
                )}
            </div>
            {(head || body || upcast) && (
                <div className="play-action__text">
                    {head && <HeadLine name={name} head={head} />}
                    {body && <ActivityMarkdown text={body} name={name} interactive lineClass="play-action__line" extraClass="play-action__extra" />}
                    {upcast && <ActivityMarkdown text={upcast.text} name={name} interactive={upcast.rollable} lineClass="play-action__line" extraClass="play-action__extra" />}
                </div>
            )}
        </div>
    );
});

/** A group's activities: its plain attacks and saves in one card with shared columns, then the other items. */
function ActionList({ activities, char, playState }: { activities: Activity[]; char: Character; playState: PlayState }) {
    const views = useActionViews(activities, char);
    const keyOf = (i: number) => `${String(activities[i].id || 'act')}-${i}`;
    const rows = views.map((v, i) => [v, i] as const).filter(([v]) => v.row);
    const items = views.map((v, i) => [v, i] as const).filter(([v]) => !v.row);
    return (
        <>
            {rows.length > 0 && (
                <div className="play-attacks">
                    {rows.map(([v, i]) => <AttackRow key={keyOf(i)} name={v.name} head={v.parts.head!} />)}
                </div>
            )}
            {items.length > 0 && (
                <div className="play-actions__list">
                    {items.map(([v, i]) => <PlayActionItem key={keyOf(i)} view={v} playState={playState} />)}
                </div>
            )}
        </>
    );
}

/** The core actions anyone can take: one collapsed row of their names that opens into the list. */
function CoreActions({ activities, char, playState }: { activities: Activity[]; char: Character; playState: PlayState }) {
    const { localize } = useLocale();
    const [open, setOpen] = useState(false);
    const views = useActionViews(activities, char);
    const names = activities.map(a => localize(a.id as string, 'name', a.name) as string).join(', ');
    return (
        <div className="play-actions__list">
            <button type="button" className="play-action play-action--toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <span className="play-action__names">{names}</span>
                <mdui-icon name={open ? 'expand_less' : 'expand_more'}></mdui-icon>
            </button>
            {open && views.map((v, idx) => <PlayActionItem key={`${String(activities[idx].id || 'act')}-${idx}`} view={v} playState={playState} />)}
        </div>
    );
}

export interface PlayActionsProps {
    grouped: GroupedActivities;
    char: Character;
    playState: PlayState;
    /** Chips that jump to each group (the tabbed layout, where the list is long). */
    jumpChips?: boolean;
}

/** The play screen's activities: one tonal group per activity time, the core actions collapsed at the end. */
export const PlayActions = memo(({ grouped, char, playState, jumpChips = false }: PlayActionsProps) => {
    const { t } = useLocale();
    const groups = PLAY_CATEGORY_ORDER.filter(key => (grouped[key] || []).length > 0);
    const anchor = (key: ActivityCategory) => `play-actions-${key.replace(/\s+/g, '-')}`;
    const jump = (key: ActivityCategory) => document.getElementById(anchor(key))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    return (
        <div className="play-actions">
            {jumpChips && groups.length > 1 && (
                <div className="play-actions__chips">
                    {groups.map(key => (
                        <button type="button" key={key} className="play-actions__chip" onClick={() => jump(key)}>{t(CATEGORY_LABEL_KEYS[key])}</button>
                    ))}
                </div>
            )}
            {groups.map(key => (
                <section key={key} className="play-actions__group" aria-labelledby={anchor(key)}>
                    <h2 id={anchor(key)} className="play-actions__heading">{t(CATEGORY_LABEL_KEYS[key])}</h2>
                    {key === 'core'
                        ? <CoreActions activities={grouped.core} char={char} playState={playState} />
                        : (
                            <ActionList activities={grouped[key]} char={char} playState={playState} />
                        )}
                </section>
            ))}
        </div>
    );
});
