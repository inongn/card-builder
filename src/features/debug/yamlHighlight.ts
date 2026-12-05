/**
 * Syntax and search highlighting for YAML shown with `dangerouslySetInnerHTML`.
 *
 * Both functions return HTML. The input is escaped first (`&`, `<`, `>`), so the only markup in the result is the
 * `<span class="...">` wrappers added here; nothing from the YAML or the search query can inject elements or
 * attributes (quotes need no escaping because the text is only ever placed in element content).
 */

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Escaped HTML of `yaml` with comments, keys, strings, numbers, booleans and nulls wrapped in spans. */
export function highlightYAML(yaml: string): string {
    if (!yaml) return '';
    let html = escapeHtml(yaml);

    // Comments
    html = html.replace(/(^\s*#.*$)/gm, '<span class="yaml-comment">$1</span>');

    // Keys: any text before a colon followed by space or newline
    html = html.replace(/^(\s*)([^:\n]+)(:)(?= \s|\n|$)/gm, (match, space: string, key: string, colon: string) => {
        if (key.includes('class="yaml-comment"')) return match;
        return `${space}<span class="yaml-key">${key}</span><span class="yaml-colon">${colon}</span>`;
    });

    // Quoted strings
    html = html.replace(/(:\s+)(['"].*?['"])(?=\s|\n|$)/gm, (_match, colon: string, value: string) => `${colon}<span class="yaml-string">${value}</span>`);

    // Numbers, booleans, nulls
    html = html.replace(/(:\s+)(true|false|null|\d+(?:\.\d+)?)(?=\s|\n|$)/gm, (_match, colon: string, value: string) => {
        let cls = 'yaml-number';
        if (value === 'true' || value === 'false') cls = 'yaml-boolean';
        if (value === 'null') cls = 'yaml-null';
        return `${colon}<span class="${cls}">${value}</span>`;
    });

    return html;
}

/**
 * Wraps case-insensitive matches of `query` in the text of already-escaped `html`. Tags and character entities
 * (`&lt;`) are left alone, so a match never lands inside markup.
 */
export function highlightSearchMatch(html: string, query: string): string {
    if (!query) return html;
    const regex = new RegExp(`(${query.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi');
    return html
        .split(/(<[^>]+>|&(?:amp|lt|gt);)/g)
        .map(part => (part.startsWith('<') || part.startsWith('&') ? part : part.replace(regex, '<span class="debug-search-match">$1</span>')))
        .join('');
}
