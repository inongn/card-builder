import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('mdui/components/icon.js', () => ({}));
vi.mock('mdui/functions/snackbar.js', () => ({ snackbar: vi.fn() }));

// The sheet components use the typed <mdui-*> elements.
import type {} from '../../../../src/ui/mdui';
import { processDiceInChildren } from '../../../../src/features/sheet/processDice';

const html = (node: unknown) => renderToStaticMarkup(createElement('p', null, node as never));

describe('processDiceInChildren', () => {
    it('wraps dice formulas and signed modifiers in rollers', () => {
        const out = html(processDiceInChildren([' +5, reach 5 feet. ', 'Deal 2d6+3 damage'], true, 'Smite'));
        expect(out).toContain('dice-roller');
        expect(out).toContain('title="Roll Smite (2d6+3)"');
        expect(out).toContain('title="Roll Smite (+5)"');
        expect(out).toContain('Deal ');
    });

    it('rolls ability modifiers, and leaves bonuses and counts in prose as text', () => {
        const rolls = (text: string) => (html(processDiceInChildren(text, true)).match(/class="dice-roller /g) ?? []).length;
        expect(rolls('+3')).toBe(1);
        expect(rolls('16 (+3)')).toBe(1);
        expect(rolls('You gain a +5 bonus to your AC')).toBe(0);
        expect(rolls(' +1 Humanoid target.')).toBe(0);
        expect(rolls(' +2 bonus (level 3–5 slot), +3 bonus (level 6+ slot).')).toBe(0);
        expect(rolls(' +1d6 Cold damage.')).toBe(1);
    });

    it('leaves a bare d20 and plain text alone', () => {
        expect(html(processDiceInChildren('Roll a d20', true))).toBe('<p>Roll a d20</p>');
        expect(html(processDiceInChildren('No dice here', true))).toBe('<p>No dice here</p>');
    });

    it('returns the children untouched when not interactive', () => {
        expect(processDiceInChildren('1d8', false)).toBe('1d8');
    });

    it('descends into elements and arrays', () => {
        const node = processDiceInChildren([createElement('em', { key: 'a' }, '1d4'), ' and 1d6'], true);
        expect(html(node).match(/class="dice-roller /g)).toHaveLength(2);
    });
});
