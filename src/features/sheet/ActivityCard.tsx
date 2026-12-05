import { Fragment, memo, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import type { Character } from '../../engine/build';
import { activityKind, availableResourceIds, extraMarkdown, isLimitedUse, resolveActivity, resourceDotsPerRow } from '../../engine/sheet';
import type { ActivityKind } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { Markdown } from '../../ui/markdown/Markdown';
import type { MarkdownComponents } from '../../ui/markdown/Markdown';
import { AutoFitContent } from './AutoFitContent';
import { processDiceInChildren } from './processDice';
import { GridValue, TermIcons } from './TermIcons';
import { ACCENT_STYLE, dotsPerRowStyle, MDUI_CARD_ATTR } from './cardProps';
import type { CardVariant } from './cardProps';

import 'mdui/components/card.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/divider.js';

/** The fields of an activity the card itself reads (the rest goes through the engine's resolvers). */
interface ActivityFields { id?: string; name?: string; time?: string; range?: string; duration?: string; uses?: number }

/** "Level 3 Evocation", "Fighter feature", ... */
function subtitleOf(kind: ActivityKind, t: (key: string) => string): string {
    switch (kind.kind) {
        case 'weaponAttack': return t('activityCard.weaponAttack');
        case 'cantrip': return kind.school ? `${kind.school} ${t('activityCard.cantrip')}` : t('activityCard.cantrip');
        case 'spell':
            if (kind.level) return kind.school ? `${t('activityCard.level')} ${kind.level} ${kind.school}` : `${t('activityCard.level')} ${kind.level} ${t('activityCard.spell')}`;
            return kind.school ? `${kind.school} ${t('activityCard.spell')}` : t('activityCard.spell');
        default: return t(`activityCard.${kind.kind}`);
    }
}

export interface ActivityCardProps {
    /** An activity of the built character (`character.activities`). */
    activity: Record<string, unknown> | null | undefined;
    /** `collapsible` in play, fixed-size `static` on printed sheets. */
    variant?: CardVariant;
    char: Character;
}

function ActivityCardContent({ activity, variant, char }: { activity: Record<string, unknown>; variant: CardVariant; char: Character }) {
    const { t, lang, localize, translations, formatMechanic } = useLocale();
    const isPlayMode = variant !== 'static';
    const [usedDots, setUsedDots] = useState(0);
    const fields = activity as ActivityFields; // the data's own fields; their shape is not part of the engine types

    const effective = useMemo(
        () => resolveActivity(activity, { character: char, localize, lang, translations }),
        [activity, char, localize, lang, translations],
    );
    const activityName = localize(fields.id, 'name', fields.name) as string;
    const extraLines = extraMarkdown(effective.extra);
    const description = effective.descriptionText || formatMechanic(effective, char);

    const components = useMemo<MarkdownComponents>(() => ({
        p: ({ children }) => (
            <div className="card-description-paragraph">
                <p>{processDiceInChildren(children, isPlayMode, activityName)}</p>
            </div>
        ),
        li: ({ children }) => <li>{processDiceInChildren(children, isPlayMode, activityName)}</li>,
    }), [isPlayMode, activityName]);

    const toggleDot = (e: MouseEvent, index: number) => {
        e.stopPropagation();
        if (isPlayMode) setUsedDots(prev => (prev > index ? index : index + 1));
    };

    const resources = availableResourceIds(activity, char);
    const renderResources = () => {
        if (resources.length > 0) {
            return resources.flatMap((id, i) => [
                <Fragment key={id}><TermIcons text={id} /></Fragment>,
                ...(i < resources.length - 1 ? [<span key={`sep-${i}`} className="text-or-separator">{t('activityCard.or')}</span>] : []),
            ]);
        }
        if (isLimitedUse(activity)) {
            const isUsed = usedDots > 0;
            // The accent colour stays inline: print restyles it by matching the style attribute (see ACCENT_STYLE).
            return (
                <mdui-icon
                    name="replay"
                    className={`icon-middle ${isPlayMode ? 'resource-dot-interactive' : ''} ${isUsed ? 'used' : ''}`}
                    style={isUsed ? { color: 'var(--mdui-color-outline)' } : ACCENT_STYLE}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (isPlayMode) setUsedDots(prev => (prev ? 0 : 1));
                    }}
                ></mdui-icon>
            );
        }
        const uses = fields.uses;
        if (uses && uses > 1) {
            return (
                <div className="resource-dots" key="dots" style={dotsPerRowStyle(resourceDotsPerRow(uses))}>
                    {Array(uses).fill(0).map((_, j) => (
                        <mdui-icon
                            key={j}
                            name={j < usedDots ? 'square' : 'crop_square'}
                            className={`icon-small icon-rotated ${isPlayMode ? 'resource-dot-interactive' : ''} ${j < usedDots ? 'used' : ''}`}
                            onClick={(e) => toggleDot(e, j)}
                        ></mdui-icon>
                    ))}
                </div>
            );
        }
        return <TermIcons text="atWill" />;
    };

    const headerContent = (
        <div className="card-header" slot={variant === 'collapsible' ? 'header' : undefined}>
            <span className="card-title">{activityName}</span>
            <div className="card-meta">
                <div className="card-meta-resource">{renderResources()}</div>
            </div>
        </div>
    );

    const subtitle = subtitleOf(activityKind(activity), t);
    const lines = Array.isArray(description) ? description : [description];

    const content = (
        <>
            {description && (
                <div className="card-description">
                    {lines.map((line, i) => <Markdown key={i} components={components}>{line}</Markdown>)}
                </div>
            )}
            {extraLines.length > 0 && (
                <div className="card-description extra">
                    <mdui-divider></mdui-divider>
                    {extraLines.map((line, i) => <Markdown key={i} components={components}>{line}</Markdown>)}
                </div>
            )}
        </>
    );

    const bodyContent = (
        <>
            {subtitle && (
                <div className="card-subtitle-container">
                    <span className="card-subtitle">{subtitle}</span>
                </div>
            )}
            <div className="card-grid">
                {fields.time && <GridValue text={fields.time} type="time" />}
                {fields.range && <GridValue text={fields.range} type="range" />}
                {fields.duration && <GridValue text={fields.duration} type="duration" />}
            </div>
            <div className="card-content">
                {variant === 'static' ? <AutoFitContent>{content}</AutoFitContent> : content}
            </div>
        </>
    );

    if (variant === 'static') {
        return (
            <mdui-card variant="outlined" className="card-container static-card">
                {headerContent}
                {bodyContent}
            </mdui-card>
        );
    }

    return (
        <mdui-collapse-item {...MDUI_CARD_ATTR} className="card-container pseudo-card">
            {headerContent}
            {bodyContent}
        </mdui-collapse-item>
    );
}

/** An activity as a card: collapsible in play, fixed-size (`static`) on printed sheets. */
export const ActivityCard = memo(({ activity, variant = 'collapsible', char }: ActivityCardProps) => (
    activity ? <ActivityCardContent activity={activity} variant={variant} char={char} /> : null
));
