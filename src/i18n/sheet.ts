import { pattern } from './terms';

/**
 * Structured activity extra line: "restore `quantity` charges of resource `resourceId`". The build emits this
 * on the short-rest activity; the sheet view model renders it per language.
 */
export interface RestoreChargesLine {
    resourceId: string;
    quantity: number | string;
}

export const isRestoreChargesLine = (line: unknown): line is RestoreChargesLine =>
    typeof line === 'object' && line !== null && typeof (line as RestoreChargesLine).resourceId === 'string' && 'quantity' in line;

/** Renders a structured extra line to the `{ name, description }` shape the cards display. */
export function renderRestoreChargesLine(line: RestoreChargesLine, resourceName: string, lang: string): { name: string; description: string } {
    const one = line.quantity === 1 || line.quantity === '1';
    const all = line.quantity === 'all';
    const description = all
        ? pattern(lang, 'restoreChargeAll', { name: resourceName })
        : one
        ? pattern(lang, 'restoreChargeOne', { name: resourceName })
        : pattern(lang, 'restoreChargeMany', { name: resourceName, quantity: String(line.quantity) });
    return { name: resourceName, description };
}
