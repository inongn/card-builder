import type { CSSProperties } from 'react';

/** Columns of a resource's use tracker, as the `--resource-dots-per-row` custom property read by `.resource-dots`. */
export const dotsPerRowStyle = (perRow: number): CSSProperties => ({ '--resource-dots-per-row': perRow } as CSSProperties);
