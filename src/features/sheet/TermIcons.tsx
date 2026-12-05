import type { CSSProperties } from 'react';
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
