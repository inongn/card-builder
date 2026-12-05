declare module 'virtual:aspida/db' {
    /** URL of the db JSON compiled from data/**\/*.yml by tools/data-compiler. */
    const url: string;
    export default url;
}

declare module 'virtual:aspida/locales' {
    /** Lazily fetched locale files per language: URLs of `data.json` (English: derived from the YAML) and `mechanic.json`. */
    const locales: Record<string, { data?: string; mechanic?: string }>;
    export default locales;
}
