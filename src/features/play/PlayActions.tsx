import { memo, useMemo, useState } from 'react';
import type { Character } from '../../engine/build';
import { activityCost, CATEGORY_LABEL_KEYS, PLAY_CATEGORY_ORDER, resolveActivity } from '../../engine/sheet';
import type { ActivityCategory, GroupedActivities } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { ActivityMarkdown } from '../sheet/ActivityLine';
import { DiceRoller } from '../sheet/DiceRoller';
import type { PlayState } from '../sheet/playState';
import { TermIcons } from '../sheet/TermIcons';

import 'mdui/components/icon.js';

type Activity = Record<string, unknown>;

/** The `**Name.**` head the formatter leads with: the item shows the name in its own row. */
const HEAD = /^\*\*[^*]*\*\*\s*/;

/**
 * One activity: a name row (name, a plain attack's rolls, its duration, and what it costs with the uses left at the
 * end) over the mechanic text.
 */
const PlayActionItem = memo(({ activity, char, playState }: { activity: Activity; char: Character; playState: PlayState }) => {
    const { t, lang, localize, translations, formatMechanicParts, term } = useLocale();
    const { name, parts, cost } = useMemo(() => {
        const resolved = resolveActivity(activity, { character: char, localize, lang, translations });
        return {
            name: localize(activity.id as string, 'name', activity.name) as string,
            parts: formatMechanicParts(resolved, char),
            cost: activityCost(activity, char as unknown as Activity),
        };
    }, [activity, char, lang, localize, translations, formatMechanicParts]);

    const { text, duration, attack, upcast } = parts;
    const body = text.replace(HEAD, '');
    const resourceKey = cost?.resource ? String(cost.resource.id || cost.resource.name) : '';
    const quantity = Number(cost?.resource?.quantity) || 0;
    const left = Math.max(0, quantity - (playState.usedResources?.[resourceKey] || 0));

    return (
        <div className="play-action">
            <div className="play-action__head">
                <span className="play-action__name">{name}</span>
                {attack && (
                    <>
                        <DiceRoller formula={attack.bonus} label={`${name} attack`} showIcon={false}>{attack.bonus}</DiceRoller>
                        <DiceRoller formula={attack.dice} label={`${name} damage`} showIcon={false}>{attack.dice}</DiceRoller>
                        <span className="play-action__meta">
                            {[attack.damageTypes.map(d => term('damageTypes', d.toLowerCase(), d)).join(', '), attack.reach].filter(Boolean).join(', ')}
                        </span>
                    </>
                )}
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
            {body && (
                <div className="play-action__text">
                    <ActivityMarkdown text={body} name={name} interactive plainClause={upcast} lineClass="play-action__line" extraClass="play-action__extra" />
                </div>
            )}
        </div>
    );
});

/** The core actions anyone can take: one collapsed row of their names that opens into the list. */
function CoreActions({ activities, char, playState }: { activities: Activity[]; char: Character; playState: PlayState }) {
    const { localize } = useLocale();
    const [open, setOpen] = useState(false);
    const names = activities.map(a => localize(a.id as string, 'name', a.name) as string).join(', ');
    return (
        <div className="play-actions__list">
            <button type="button" className="play-action play-action--toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <span className="play-action__names">{names}</span>
                <mdui-icon name={open ? 'expand_less' : 'expand_more'}></mdui-icon>
            </button>
            {open && activities.map((item, idx) => (
                <PlayActionItem key={`${String(item.id || 'act')}-${idx}`} activity={item} char={char} playState={playState} />
            ))}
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
                            <div className="play-actions__list">
                                {grouped[key].map((item, idx) => (
                                    <PlayActionItem key={`${String(item.id || 'act')}-${idx}`} activity={item} char={char} playState={playState} />
                                ))}
                            </div>
                        )}
                </section>
            ))}
        </div>
    );
});
