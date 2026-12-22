import { useMemo } from 'react';
import { Markdown } from '../../ui/markdown/Markdown';
import type { MarkdownComponents } from '../../ui/markdown/Markdown';
import { processDiceInChildren } from './processDice';

export interface ActivityMarkdownProps {
    text: string;
    name: string;
    interactive: boolean;
    lineClass: string;
    extraClass: string;
}

/**
 * The line's Markdown: paragraphs become `lineClass` divs and quoted blocks `extraClass` divs; dice formulas are
 * clickable when `interactive`.
 */
export function ActivityMarkdown({ text, name, interactive, lineClass, extraClass }: ActivityMarkdownProps) {
    const components = useMemo<MarkdownComponents>(() => ({
        p: ({ children }) => <div className={lineClass}>{processDiceInChildren(children, interactive, name)}</div>,
        blockquote: ({ children }) => <div className={extraClass}>{children}</div>,
    }), [lineClass, extraClass, interactive, name]);
    return <Markdown components={components}>{text}</Markdown>;
}
