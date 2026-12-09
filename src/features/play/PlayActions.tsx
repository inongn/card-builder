import { Fragment, memo, useMemo, useState } from 'react';
import type { Character } from '../../engine/build';
import { activityCost, CATEGORY_LABEL_KEYS, PLAY_CATEGORY_ORDER, resolveActivity } from '../../engine/sheet';
import type { ActivityCategory, GroupedActivities } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import type { Line, RollRole, Segment } from '../../i18n/mechanic';
import { Markdown } from '../../ui/markdown/Markdown';
import type { MarkdownComponents } from '../../ui/markdown/Markdown';
import { DiceRoller } from '../sheet/DiceRoller';
import { processDiceInChildren } from '../sheet/processDice';
import type { PlayState } from '../sheet/playState';
import { TermIcons } from '../sheet/TermIcons';

import 'mdui/components/icon.js';

type Activity = Record<string, unknown>;

const ROLL_LABELS: Record<RollRole, string> = { attack: 'attack', damage: 'damage', heal: 'healing', other: 'roll' };

/** Prose inside a line: paragraphs flow inline; dice formulas in it are tappable like elsewhere. */
function InlineProse({ markdown, name }: { markdown: string; name: string }) {
    const components = useMemo<MarkdownComponents>(() => ({
        p: ({ children }) => <>{processDiceInChildren(children, true, name, false)}</>,
        blockquote: ({ children }) => <div className="play-action__extra">{children}</div>,
    }), [name]);
    return <Markdown components={components}>{markdown}</Markdown>;
}

/** One segment of the play model: a roll chip, a save DC, a tag, an outcome label, words or prose. */
function SegmentView({ seg, name }: { seg: Segment; name: string }) {
    switch (seg.kind) {
        case 'roll':
            return <DiceRoller formula={seg.formula} label={`${name} ${ROLL_LABELS[seg.role]}`} showIcon={false}>{seg.text}</DiceRoller>;
        case 'dc': return <span className="play-action__dc">{seg.text}</span>;
        case 'tag': return <span className="play-action__tag">{seg.text}</span>;
        case 'label': return <em className="play-action__label">{seg.text}</em>;
        case 'prose': return <InlineProse markdown={seg.markdown} name={name} />;
        default: return <span className="play-action__meta">{seg.text}</span>;
    }
}

/** Segments in reading order; on a line they flow like text, on the first row they are flex items. */
const Segments = ({ segs, name, spaced }: { segs: Segment[]; name: string; spaced: boolean }) => (
    <>
        {segs.map((seg, i) => (
            <Fragment key={i}>
                {spaced && i > 0 && ' '}
                <SegmentView seg={seg} name={name} />
            </Fragment>
        ))}
    </>
);

const Lines = ({ lines, name }: { lines: Line[]; name: string }) => (
    <>
        {lines.map((line, i) => (
            <div key={i} className="play-action__line"><Segments segs={line} name={name} spaced /></div>
        ))}
    </>
);

/**
 * One activity: a first row (name, how it lands, damage with type, then what it costs with the uses left at the end),
 * short lines under it, and a choice's other options as tinted sub-rows.
 */
const PlayActionItem = memo(({ activity, char, playState }: { activity: Activity; char: Character; playState: PlayState }) => {
    const { lang, localize, translations, formatPlayAction } = useLocale();
    const { name, play, cost } = useMemo(() => {
        const resolved = resolveActivity(activity, { character: char, localize, lang, translations });
        return {
            name: localize(activity.id as string, 'name', activity.name) as string,
            play: formatPlayAction(resolved, char),
            cost: activityCost(activity, char as unknown as Activity),
        };
    }, [activity, char, lang, localize, translations, formatPlayAction]);

    const resourceKey = cost?.resource ? String(cost.resource.id || cost.resource.name) : '';
    const quantity = Number(cost?.resource?.quantity) || 0;
    const left = Math.max(0, quantity - (playState.usedResources?.[resourceKey] || 0));

    return (
        <div className="play-action">
            <div className="play-action__head">
                <span className="play-action__name">{name}</span>
                <Segments segs={play.head} name={name} spaced={false} />
                {cost && (
                    <span className="play-action__cost">
                        <TermIcons text={cost.term} />
                        {quantity > 0 && <span>{left}/{quantity}</span>}
                    </span>
                )}
            </div>
            {play.lines.length > 0 && (
                <div className="play-action__text"><Lines lines={play.lines} name={name} /></div>
            )}
            {play.options.map((option, i) => (
                <div key={i} className="play-action__option">
                    <div className="play-action__option-head">
                        <span className="play-action__option-name">{option.name}</span>
                        <Segments segs={option.head} name={`${name}: ${option.name}`} spaced={false} />
                    </div>
                    {option.lines.length > 0 && (
                        <div className="play-action__text"><Lines lines={option.lines} name={`${name}: ${option.name}`} /></div>
                    )}
                </div>
            ))}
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
