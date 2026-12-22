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
        const out = html(processDiceInChildren('Deal 2d6+3 damage, or +5 to hit', true, 'Smite'));
        expect(out).toContain('dice-roller');
        expect(out).toContain('title="Roll Smite (2d6+3)"');
        expect(out).toContain('title="Roll Smite (+5)"');
        expect(out).toContain('Deal ');
    });

    it('leaves a bare d20 and plain text alone', () => {
        expect(html(processDiceInChildren('Roll a d20', true))).toBe('<p>Roll a d20</p>');
        expect(html(processDiceInChildren('No dice here', true))).toBe('<p>No dice here</p>');
    });

    it('returns the children untouched when not interactive', () => {
        expect(processDiceInChildren('1d8', false)).toBe('1d8');
    });

    it('keeps the flat numbers of the plain clause as text, but not its dice', () => {
        const target = html(processDiceInChildren(' +1 Humanoid target.', true, 'Hold Person', true, '+1 Humanoid target'));
        expect(target).toBe('<p> +1 Humanoid target.</p>');
        const dice = html(processDiceInChildren(' +1d6 Cold damage.', true, 'Ice Knife', true, '+1d6 Cold damage'));
        expect(dice).toContain('title="Roll Ice Knife (1d6)"');
        const both = html(processDiceInChildren('+5 to hit. +1 target', true, 'X', true, '+1 target'));
        expect(both.match(/class="dice-roller /g)).toHaveLength(1);
    });

    it('descends into elements and arrays', () => {
        const node = processDiceInChildren([createElement('em', { key: 'a' }, '1d4'), ' and 1d6'], true);
        expect(html(node).match(/class="dice-roller /g)).toHaveLength(2);
    });
});
