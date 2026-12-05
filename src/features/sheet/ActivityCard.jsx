import React, { memo, useMemo, useState } from 'react';
import { activityKind, availableResourceIds, extraMarkdown, isLimitedUse, resolveActivity, resourceDotsPerRow } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { Markdown } from '../../ui/markdown/Markdown';
import { AutoFitContent } from './AutoFitContent';
import { processDiceInChildren } from './processDice';
import { GridValue, TermIcons } from './TermIcons';

import 'mdui/components/card.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/divider.js';

/** "Level 3 Evocation", "Fighter feature", ... */
function subtitleOf(kind, t) {
    switch (kind.kind) {
        case 'weaponAttack': return t('activityCard.weaponAttack');
        case 'cantrip': return kind.school ? `${kind.school} ${t('activityCard.cantrip')}` : t('activityCard.cantrip');
        case 'spell':
            if (kind.level) return kind.school ? `${t('activityCard.level')} ${kind.level} ${kind.school}` : `${t('activityCard.level')} ${kind.level} ${t('activityCard.spell')}`;
            return kind.school ? `${kind.school} ${t('activityCard.spell')}` : t('activityCard.spell');
        default: return t(`activityCard.${kind.kind}`);
    }
}

function ActivityCardContent({ activity, variant, char }) {
    const { t, lang, localize, translations, formatMechanic } = useLocale();
    const isPlayMode = variant !== 'static';
    const [usedDots, setUsedDots] = useState(0);

    const effective = useMemo(
        () => resolveActivity(activity, { character: char, localize, lang, translations }),
        [activity, char, localize, lang, translations],
    );
    const activityName = localize(activity.id, 'name', activity.name);
    const extraLines = extraMarkdown(effective.extra);
    const description = effective.descriptionText || formatMechanic(effective, char);

    const components = useMemo(() => ({
        p: ({ children }) => (
            <div className="card-description-paragraph">
                <p>{processDiceInChildren(children, isPlayMode, activityName)}</p>
            </div>
        ),
        li: ({ children }) => <li>{processDiceInChildren(children, isPlayMode, activityName)}</li>,
    }), [isPlayMode, activityName]);

    const toggleDot = (e, index) => {
        e.stopPropagation();
        if (isPlayMode) setUsedDots(prev => (prev > index ? index : index + 1));
    };

    const resources = availableResourceIds(activity, char);
    const renderResources = () => {
        if (resources.length > 0) {
            return resources.flatMap((id, i) => [
                <React.Fragment key={id}><TermIcons text={id} /></React.Fragment>,
                ...(i < resources.length - 1 ? [<span key={`sep-${i}`} className="text-or-separator">{t('activityCard.or')}</span>] : []),
            ]);
        }
        if (isLimitedUse(activity)) {
            const isUsed = usedDots > 0;
            return (
                <mdui-icon
                    name="replay"
                    class={`icon-middle ${isPlayMode ? 'resource-dot-interactive' : ''} ${isUsed ? 'used' : ''}`}
                    style={{ color: isUsed ? 'var(--mdui-color-outline)' : 'var(--color-accent)' }}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (isPlayMode) setUsedDots(prev => (prev ? 0 : 1));
                    }}
                ></mdui-icon>
            );
        }
        if (activity.uses && activity.uses > 1) {
            return (
                <div className="resource-dots" key="dots" style={{ gridTemplateColumns: `repeat(${resourceDotsPerRow(activity.uses)}, auto)` }}>
                    {Array(activity.uses).fill(0).map((_, j) => (
                        <mdui-icon
                            key={j}
                            name={j < usedDots ? 'square' : 'crop_square'}
                            class={`icon-small icon-rotated ${isPlayMode ? 'resource-dot-interactive' : ''} ${j < usedDots ? 'used' : ''}`}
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
                {activity.time && <GridValue text={activity.time} type="time" />}
                {activity.range && <GridValue text={activity.range} type="range" />}
                {activity.duration && <GridValue text={activity.duration} type="duration" />}
            </div>
            <div className="card-content">
                {variant === 'static' ? <AutoFitContent>{content}</AutoFitContent> : content}
            </div>
        </>
    );

    if (variant === 'static') {
        return (
            <mdui-card variant="outlined" class="card-container static-card">
                {headerContent}
                {bodyContent}
            </mdui-card>
        );
    }

    return (
        <mdui-collapse-item mdui-card class="card-container pseudo-card">
            {headerContent}
            {bodyContent}
        </mdui-collapse-item>
    );
}

/** An activity as a card: collapsible in play, fixed-size (`static`) on printed sheets. */
export const ActivityCard = memo(({ activity, variant = 'collapsible', char }) => (
    activity ? <ActivityCardContent activity={activity} variant={variant} char={char} /> : null
));
