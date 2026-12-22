import { Children, cloneElement, isValidElement } from 'react';
import type { ReactNode } from 'react';
import { DiceRoller } from './DiceRoller';

/**
 * A flat modifier is a roll when it stands on its own: an attack bonus right after its label (" +5, reach 5 feet"), or an
 * ability modifier ("+3", "16 (+3)"). In prose ("a +5 bonus to AC", "+1 target") it is a number to read.
 */
const isFlatRoll = (text: string, start: number, end: number): boolean =>
    (text[start - 1] === '(' && text[end] === ')') || (text.slice(0, start).trim() === '' && /^\s*(,|$)/.test(text.slice(end)));

/** Wraps every dice formula (`1d8+3`, and `+5` where it is a roll) found in `children` in a clickable roller. */
export function processDiceInChildren(children: ReactNode, interactive = true, defaultLabel = '', showIcon = true): ReactNode {
    if (!interactive || children === null || children === undefined) {
        return children;
    }

    if (typeof children === 'string') {
        const regex = /(?:\b\d*d\d+(?:\s*[+-]\s*(?:\d*d\d+|\d+))*\b)|(?:(?<=^|[\s([{,])[+-]\d+(?=[\s)\]},.]|$))/gi;
        const parts: ReactNode[] = [];
        let lastIndex = 0;
        let match: RegExpExecArray | null;

        while ((match = regex.exec(children)) !== null) {
            const matchIndex = match.index;
            const formula = match[0];

            // Ignore standalone 'd20' or 'D20' as rollable formulas
            if (/^d20$/i.test(formula.trim())) {
                continue;
            }
            if (!/d/i.test(formula) && !isFlatRoll(children, matchIndex, regex.lastIndex)) {
                continue;
            }

            if (matchIndex > lastIndex) {
                parts.push(children.substring(lastIndex, matchIndex));
            }

            parts.push(
                <DiceRoller
                    key={`dice-${matchIndex}-${formula}`}
                    formula={formula}
                    label={defaultLabel}
                    interactive={interactive}
                    showIcon={showIcon}
                >
                    {formula}
                </DiceRoller>
            );

            lastIndex = regex.lastIndex;
        }

        if (lastIndex < children.length) {
            parts.push(children.substring(lastIndex));
        }

        return parts.length > 0 ? parts : children;
    }

    if (Array.isArray(children)) {
        return Children.map(children, child => processDiceInChildren(child, interactive, defaultLabel, showIcon));
    }

    if (isValidElement<{ children?: ReactNode }>(children)) {
        if (children.props && children.props.children) {
            return cloneElement(
                children,
                { ...children.props },
                processDiceInChildren(children.props.children, interactive, defaultLabel, showIcon)
            );
        }
    }

    return children;
}
