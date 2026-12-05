import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { triggerDiceRoll } from './diceUtils';
import type { RollOptions } from './diceUtils';
import 'mdui/components/icon.js';

export interface DiceRollerProps {
    formula: string;
    label?: string;
    children?: ReactNode;
    /** `false` renders the plain text, without the click-to-roll behaviour. */
    interactive?: boolean;
    showIcon?: boolean;
    className?: string;
    rollOptions?: RollOptions | null;
}

export const DiceRoller = ({ formula, label, children, interactive = true, showIcon = true, className = '', rollOptions = null }: DiceRollerProps) => {
    if (!interactive) {
        return <span className={className}>{children || formula}</span>;
    }

    const handleClick = (e: MouseEvent | KeyboardEvent) => {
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
            {showIcon && <mdui-icon name="casino" className="icon-xsmall dice-icon"></mdui-icon>}
        </span>
    );
};
