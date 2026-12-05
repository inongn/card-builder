import type { CSSProperties } from 'react';

/** `collapsible` cards fold open in play; `static` cards are fixed-size (printed sheets). */
export type CardVariant = 'collapsible' | 'static';

/** The `mdui-card` attribute on a collapse item (a marker of the pseudo-card; mdui's typings do not know it). */
export const MDUI_CARD_ATTR = { 'mdui-card': true };

/** Columns of a resource's use tracker, as the `--dots-per-row` custom property read by `.resource-dots`. */
export const dotsPerRowStyle = (perRow: number): CSSProperties => ({ '--dots-per-row': perRow } as CSSProperties);

/** Print restyles accent-coloured icons by matching this inline value (`print.css`: `mdui-icon[style*="var(--color-accent)"]`), so it must stay inline. */
export const ACCENT_STYLE: CSSProperties = { color: 'var(--color-accent)' };
