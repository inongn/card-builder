import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { resolveOptionSummary } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { getSpeciesArtwork, getClassArtwork, getSubclassArtwork, getBackgroundArtwork } from '../../data/artworkData.js';
import { builderActions } from './builderActions';
import { getOptionChips } from './optionChips';
import 'mdui/components/icon.js';

const OptionSummary = React.memo(function OptionSummary({ text }) {
    if (!text) return null;
    if (!/[*_`\\[\]]/.test(text)) {
        return <p style={{ margin: 0 }}>{text}</p>;
    }
    return <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>;
});

export const OptionCard = React.memo(function OptionCard({ option, isSelected, disabled, onClick, characterData }) {
    const onGetProperty = builderActions.getProperty;
    const { localize, t, lang } = useLocale();

    const handleCardClick = () => {
        if (!disabled && onClick) {
            onClick();
        }
    };

    const labels = React.useMemo(() => {
        return getOptionChips(option, onGetProperty, characterData, t, lang);
    }, [option, onGetProperty, characterData, t, lang]);

    const tags = React.useMemo(() => option.tags || [], [option.tags]);
    const artworkUrl = React.useMemo(() => {
        const optionId = (option.id || '').toLowerCase();
        const optionName = (option.name || option.displayName || '').toLowerCase();

        const isSpecies = tags.some(t => t.toLowerCase() === 'species') || optionId.startsWith('species-');
        const isSubclass = tags.some(t => t.toLowerCase().includes('subclass')) || optionId.includes('-subclass-') || optionId.includes('_subclass_');
        const isClass = (tags.some(t => t.toLowerCase() === 'class') || optionId.startsWith('class-')) && !isSubclass;
        const isBackground = tags.some(t => t.toLowerCase() === 'background' || t.toLowerCase() === 'bg') || optionId.startsWith('bg-') || optionId.startsWith('background-');

        if (isSpecies) {
            return getSpeciesArtwork(optionId) || getSpeciesArtwork(optionName);
        }
        if (isSubclass) {
            return getSubclassArtwork(optionId) || getSubclassArtwork(optionName);
        }
        if (isClass) {
            return getClassArtwork(optionId) || getClassArtwork(optionName);
        }
        if (isBackground) {
            return getBackgroundArtwork(optionId) || getBackgroundArtwork(optionName);
        }
        return null;
    }, [option.id, option.name, option.displayName, tags]);

    const fullOpt = React.useMemo(() => {
        let opt = option;
        if (!opt.mechanic && onGetProperty) {
            const fetched = onGetProperty(opt.id);
            if (fetched) opt = { ...opt, ...fetched };
        }
        return opt;
    }, [option, onGetProperty]);

    const evaluatedSummary = React.useMemo(() => {
        const rawSummary = localize(fullOpt.id, 'summary', fullOpt.summary);
        if (rawSummary) {
            return resolveOptionSummary(characterData, rawSummary);
        }

        const rawText = localize(fullOpt.id, 'description', fullOpt.description);
        if (!rawText) return '';

        // Suppress generic "You strike with your X" boilerplate descriptions since the chip line handles weapon summaries
        if (rawText.includes('You strike with your')) return '';

        const evaluated = resolveOptionSummary(characterData, rawText);

        const clean = evaluated;
        const match = clean.match(/^.*?[.!?](?:\s|$)/);
        return match ? match[0].trim() : clean;
    }, [fullOpt, characterData, localize]);

    const displayName = localize(option.id, 'name', option.displayName || option.name);

    const renderRequirementOrSource = () => {
        if (option.isHardcoded && (option.sourceText || option.source)) {
            const sourceName = (option.sourceId && localize(option.sourceId, 'name', option.source))
                || (option.source && localize(option.source.toLowerCase(), 'name', option.source))
                || option.source;

            let text;
            if (sourceName) {
                text = t('builder.fromSource', 'From {name}').replace('{name}', sourceName);
            } else {
                // An empty translation means "show the authored sourceText".
                text = t('builder.referenced', '') || option.sourceText || 'Referenced';
            }

            return (
                <div className="card-vertical__source-text">
                    {text}
                </div>
            );
        }

        const formatRequirementString = (rawText) => {
            if (!rawText) return rawText;
            if (rawText.toLowerCase() === 'prerequisites required') {
                return t('builder.prerequisitesRequired', 'Prerequisites required');
            }
            const match = rawText.match(/^(?:Requires|Prerequisite:?)\s*(.*)$/i);
            if (match) {
                const rawTarget = match[1].trim();
                const targetId = rawTarget.replace(/(?:^\w|[A-Z]|\b\w)/g, (letter, index) => index === 0 ? letter.toLowerCase() : letter.toUpperCase()).replace(/[\s-]+/g, '');
                let localizedTarget = localize(targetId, 'name', null);
                if (!localizedTarget && targetId === 'pactOfTheBlade') {
                    localizedTarget = localize('pactOfTheBladeFolder', 'name', null);
                }
                if (!localizedTarget && targetId === 'pactOfTheChain') {
                    localizedTarget = localize('pactOfTheChainFolder', 'name', null);
                }
                return `${t('builder.requires', 'Requires')} ${localizedTarget || rawTarget}`;
            }
            return rawText;
        };

        if (option.requirementText) {
            const reqText = formatRequirementString(option.requirementText);
            if (option.isRequirementMet) {
                return (
                    <div className="card-vertical__requirement card-vertical__requirement--met">
                        <mdui-icon name="check" class="requirement-check-icon" style={{ fontSize: '1rem', lineHeight: '1', flexShrink: 0 }}></mdui-icon>
                        <span>{reqText}</span>
                    </div>
                );
            } else {
                return (
                    <div className="card-vertical__disabled-reason card-vertical__requirement card-vertical__requirement--unmet">
                        <span>{reqText}</span>
                    </div>
                );
            }
        }

        if (disabled && option.disabledReason) {
            return (
                <div className="card-vertical__disabled-reason">
                    {formatRequirementString(option.disabledReason)}
                </div>
            );
        }

        return null;
    };

    return (
        <mdui-list-item
            active={isSelected ? 'active' : ''}
            disabled={disabled ? 'disabled' : ''}
            clickable={!disabled}
            onClick={handleCardClick}
            className="card-vertical-item"
        >
            <div slot="custom" className={`card-vertical option-card-vertical ${isSelected ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}>
                {artworkUrl ? (
                    <div className="card-vertical__media" style={{ backgroundImage: `url(${artworkUrl})` }}>
                        <div className="card-vertical__media-overlay" />
                        {isSelected && (
                            <div className="card-selected-badge">
                                <mdui-icon name="check_circle" class="icon-primary"></mdui-icon>
                            </div>
                        )}
                        <div className="card-vertical__media-details">
                            <div className="card-vertical__headline">
                                <span>{displayName}</span>
                            </div>
                            {labels.length > 0 && (
                                <div className="card-vertical__subhead">
                                    {labels.join(' • ')}
                                </div>
                            )}
                            {renderRequirementOrSource()}
                            {evaluatedSummary && (
                                <div className="card-vertical__body">
                                    <OptionSummary text={evaluatedSummary} />
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="card-vertical__header-plain">
                        <div className="card-vertical__headline">
                            <span>{displayName}</span>
                            {isSelected && (
                                <mdui-icon name="check_circle" class="icon-primary"></mdui-icon>
                            )}
                        </div>
                        {labels.length > 0 && (
                            <div className="card-vertical__subhead">
                                {labels.join(' • ')}
                            </div>
                        )}
                        {renderRequirementOrSource()}
                        {evaluatedSummary && (
                            <div className="card-vertical__body">
                                <OptionSummary text={evaluatedSummary} />
                            </div>
                        )}
                    </div>
                )}
            </div>
        </mdui-list-item>
    );
});
