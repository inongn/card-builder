import React from 'react';
import { Markdown } from '../../ui/markdown/Markdown';
import type { Character } from '../../engine/build';
import { resolveOptionSummary } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { builderActions } from './builderActions';
import { getOptionChips } from './optionChips';
import { artworkUrlOf } from './optionArtwork';
import type { Opt } from './optionLists';
import 'mdui/components/icon.js';

const OptionSummary = React.memo(function OptionSummary({ text }: { text: string }) {
    if (!text) return null;
    if (!/[*_`\\[\]]/.test(text)) {
        return <p className="option-summary-text">{text}</p>;
    }
    return <Markdown>{text}</Markdown>;
});

export interface OptionCardProps {
    option: Opt;
    isSelected: boolean;
    disabled: boolean;
    onClick?: () => void;
    characterData: Character;
}

export const OptionCard = React.memo(function OptionCard({ option, isSelected, disabled, onClick, characterData }: OptionCardProps) {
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

    const artworkUrl = React.useMemo(() => artworkUrlOf(option), [option]);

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

        // An Activity shows its summary only (its mechanic is on the sheet; weapons have the chip line); `description` is not used on activities.
        if (fullOpt.type === 'Activity') return '';

        // Other nodes (features, traits, species...) fall back to the first sentence of their description.
        const rawText = localize(fullOpt.id, 'description', fullOpt.description);
        if (!rawText) return '';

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

        const formatRequirementString = (rawText: string | null | undefined): string | null | undefined => {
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
                        <mdui-icon name="check" className="requirement-check-icon"></mdui-icon>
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
            active={isSelected}
            disabled={disabled}
            onClick={handleCardClick}
            className="card-vertical-item"
        >
            <div slot="custom" className={`card-vertical option-card-vertical ${isSelected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''}`}>
                {artworkUrl ? (
                    <div className="card-vertical__media" style={{ '--card-vertical-artwork': `url(${artworkUrl})` } as React.CSSProperties}>
                        <div className="card-vertical__media-overlay" />
                        {isSelected && (
                            <div className="card-selected-badge">
                                <mdui-icon name="check_circle" className="icon-primary"></mdui-icon>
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
                                <mdui-icon name="check_circle" className="icon-primary"></mdui-icon>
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
