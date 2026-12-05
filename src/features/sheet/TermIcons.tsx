import { splitTerms, termIconProps } from './termIcons';
import 'mdui/components/icon.js';

/** A resource, action or damage term drawn as its icon (the words stay as plain spans). */
export function TermIcons({ text }: { text?: string | readonly string[] | null }) {
    if (!text) return null;
    const str = Array.isArray(text) ? text.join(' / ') : String(text);
    return (
        <>
            {splitTerms(str).map((part, i) => (part.type === 'text'
                ? <span key={i}>{part.content}</span>
                : <mdui-icon key={`icon-${i}`} name={part.info.icon} {...termIconProps(part.info, 'icon-middle')}></mdui-icon>))}
        </>
    );
}
