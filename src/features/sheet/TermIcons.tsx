import type { CSSProperties } from 'react';
import { ACCENT_STYLE } from './cardProps';
import { splitTerms } from './termIcons';
import type { IconInfo } from './termIcons';
import 'mdui/components/icon.js';

/** The icon's colour is one of the `--color-*` tokens named by the term table, so it stays an inline style. */
const iconStyle = (info: IconInfo): CSSProperties => ({ color: `var(--color-${info.color})` });

/** A resource, action or damage term drawn as its icon (the words stay as plain spans). */
export function TermIcons({ text }: { text?: string | readonly string[] | null }) {
    if (!text) return null;
    const str = Array.isArray(text) ? text.join(' / ') : String(text);
    return (
        <>
            {splitTerms(str).map((part, i) => (part.type === 'text'
                ? <span key={i}>{part.content}</span>
                : <mdui-icon key={`icon-${i}`} name={part.info.icon} className="icon-middle" style={iconStyle(part.info)}></mdui-icon>))}
        </>
    );
}

const PRIMARY_ICON: Record<string, string> = { range: 'straighten', duration: 'schedule', time: 'hourglass_top', resource: 'layers' };

export interface GridValueProps {
    text?: string | null;
    type?: 'time' | 'range' | 'duration' | 'resource';
}

/** The chip under an activity card's title: casting time, range or duration, with the icon of the first known term. */
export function GridValue({ text, type = 'range' }: GridValueProps) {
    if (!text) return null;
    const str = String(text).replace(/minutes/gi, 'mins');
    const parts = splitTerms(str);

    // Punctuation and spaces around an icon belong to the icon.
    const cleaned = parts
        .map((p, i) => {
            if (p.type !== 'text') return p;
            let content = p.content;
            if (i > 0 && parts[i - 1].type === 'icon') content = content.replace(/^[,.\s]+/, '');
            if (i < parts.length - 1 && parts[i + 1].type === 'icon') content = content.replace(/[,.\s]+$/, '');
            return { ...p, content: content.trim() };
        })
        .filter(p => p.type !== 'text' || p.content !== '');

    const first = cleaned.find(p => p.type === 'icon');
    if (first && first.type === 'icon') {
        const content = cleaned.map(p => (p.type === 'text' ? p.content : cleaned.length === 1 ? p.info.shortName : '')).join(' ').trim();
        return (
            <div className="grid-value-chip">
                <mdui-icon slot="icon" name={first.info.icon} className="icon-small" style={iconStyle(first.info)}></mdui-icon>
                <span className="text-secondary">{content}</span>
            </div>
        );
    }
    return (
        <div className="grid-value-chip">
            <mdui-icon slot="icon" name={PRIMARY_ICON[type] ?? 'straighten'} className="icon-small" style={ACCENT_STYLE}></mdui-icon>
            <span className="text-secondary">{str}</span>
        </div>
    );
}
