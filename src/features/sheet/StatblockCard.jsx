import { memo, useMemo } from 'react';
import { isWildShape, resolveActivity, resolveStatblock, sortStatblockActions, statblockSenses, statblockSpeeds, statblockStatRows } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { Markdown } from '../../ui/markdown/Markdown';
import { formatStatblockEntry, statblockEntryLabel } from '../../utils/statblockFormatter.js';
import { AutoFitContent } from './AutoFitContent';
import { DiceRoller } from './DiceRoller';
import { processDiceInChildren } from './processDice';

import 'mdui/components/card.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/divider.js';

function StatRow({ row, name, isPlayMode }) {
    const label = row.stat.toUpperCase();
    if (row.kind === 'text') {
        return (
            <div className="statblock-stat-item">
                <strong>{label}</strong>
                <div>{processDiceInChildren(row.value, isPlayMode, `${name} ${label}`)}</div>
            </div>
        );
    }
    return (
        <div className="statblock-stat-item">
            <strong>{label}</strong>
            <div>
                {isPlayMode ? (
                    <span>
                        {row.score} (
                        <DiceRoller formula={row.modText} label={`${name} ${label} check`} interactive={true} showIcon={false}>{row.modText}</DiceRoller>
                        /
                        <DiceRoller formula={row.saveText} label={`${name} ${label} save`} interactive={true} showIcon={false}>{row.saveText}</DiceRoller>
                        )
                    </span>
                ) : (
                    `${row.score} (${row.modText}/${row.saveText})`
                )}
            </div>
        </div>
    );
}

function StatblockCardContent({ statblock, variant, char }) {
    const { t, lang, localize, translations, formatMechanic: describeResolved, term } = useLocale();
    // Statblock entries are synthesized activities: resolve them like any other before describing.
    const formatMechanic = (activity, character) => describeResolved(resolveActivity(activity, { character, localize, lang, translations }), character);
    const isPlayMode = variant !== 'static';
    const { size, classification, ac, hp, movement, senses, actions = [], bonusActions = [], reactions = [] } = statblock;
    const wildShape = isWildShape(statblock);

    const { displayName, traits } = useMemo(
        () => resolveStatblock(statblock, { character: char, localize, lang }),
        [statblock, char, localize, lang],
    );
    const statRows = useMemo(() => statblockStatRows(statblock, char), [statblock, char]);
    const speeds = statblockSpeeds(movement, lang);
    const senseLines = statblockSenses(senses, lang);

    const components = useMemo(() => ({
        p: ({ children }) => <span>{processDiceInChildren(children, isPlayMode, displayName)}</span>,
    }), [isPlayMode, displayName]);

    const headerContent = (
        <div className="card-header" slot={variant === 'collapsible' ? 'header' : undefined}>
            <span className="card-title">{displayName}</span>
            <div className="card-meta">
                <span className="text-secondary">{term('sizes', size?.toLowerCase(), size)} {term('creatureTypes', classification?.toLowerCase(), classification)}</span>
            </div>
        </div>
    );

    const section = (title, entries) => entries.length > 0 && (
        <div>
            <div className="statblock-section-header">
                <span>{title}</span>
                <mdui-divider></mdui-divider>
            </div>
            {entries}
        </div>
    );
    const entryRows = (list, group) => list.map((action, i) => (
        <div key={i}>
            <strong>{statblockEntryLabel(action, lang, localize)}.</strong> <Markdown components={components}>{formatStatblockEntry(action, statblock, char, group, formatMechanic)}</Markdown>
        </div>
    ));

    const bodyContent = (
        <div className="card-content card-description statblock-content">
            <div>
                <div>
                    <strong>{t('statblock.armorClass')}</strong> {ac}
                </div>
                {!wildShape && hp && (
                    <div>
                        <strong>{t('statblock.hitPoints')}</strong> {processDiceInChildren(String(hp || ''), isPlayMode, `${displayName} HP`)}
                    </div>
                )}
                {speeds.length > 0 && (
                    <div>
                        <strong>{t('statblock.speed')}</strong> {speeds.join(', ')}
                    </div>
                )}
            </div>
            <div>
                {senseLines.length > 0 && (
                    <div>
                        <strong>{t('statblock.senses')}</strong> {senseLines.join(', ')}
                    </div>
                )}
            </div>
            <mdui-divider></mdui-divider>

            {statblock.stats && (
                <div className="statblock-stats-row">
                    {statRows.map(row => <StatRow key={row.stat} row={row} name={displayName} isPlayMode={isPlayMode} />)}
                </div>
            )}

            <div>
                {traits.length > 0 && section(t('statblock.traits'), traits.map((trait, i) => (
                    <div key={i}>
                        <strong>{trait.name}.</strong> <Markdown components={components}>{trait.description}</Markdown>
                    </div>
                )))}
                {section(t('statblock.actions'), entryRows(sortStatblockActions(actions), 'actions'))}
                {section(t('statblock.bonusActions'), entryRows(bonusActions, 'bonusActions'))}
                {section(t('statblock.reactions'), entryRows(reactions, 'reactions'))}
            </div>
        </div>
    );

    if (variant === 'static') {
        return (
            <mdui-card variant="outlined" class="card-container static-card statblock-card">
                {headerContent}
                <div className="card-content statblock-content-wrapper">
                    <AutoFitContent minFontSize={0.3} maxFontSize={0.78}>
                        {bodyContent}
                    </AutoFitContent>
                </div>
            </mdui-card>
        );
    }

    return (
        <mdui-collapse-item mdui-card class="card-container pseudo-card statblock-card">
            {headerContent}
            {bodyContent}
        </mdui-collapse-item>
    );
}

/** A statblock (companion, wild shape, summon) as a card: collapsible in play, fixed-size (`static`) when printed. */
export const StatblockCard = memo(({ statblock, variant = 'collapsible', char }) => (
    statblock ? <StatblockCardContent statblock={statblock} variant={variant} char={char} /> : null
));
