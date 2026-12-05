import React from 'react';
import { triggerDiceRoll } from './diceUtils';
import 'mdui/components/icon.js';

export const DiceRoller = ({ formula, label, children, interactive = true, showIcon = true, className = '', rollOptions = null }) => {
    if (!interactive) {
        return <span className={className}>{children || formula}</span>;
    }

    const handleClick = (e) => {
        e.stopPropagation();
        triggerDiceRoll(formula, label, rollOptions);
    };

    return (
        <span
            className={`dice-roller ${!showIcon ? 'minimal' : ''} ${className}`}
            onClick={handleClick}
            title={`Roll ${label ? `${label} (${formula})` : formula}`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    handleClick(e);
                }
            }}
        >
            <span className="dice-roller-text">{children || formula}</span>
            {showIcon && <mdui-icon name="casino" class="icon-xsmall dice-icon"></mdui-icon>}
        </span>
    );
};
