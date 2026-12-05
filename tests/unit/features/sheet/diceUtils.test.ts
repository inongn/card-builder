import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('mdui/functions/snackbar.js', () => ({ snackbar: vi.fn() }));

import { rollFormula } from '../../../../src/features/sheet/diceUtils';

afterEach(() => vi.restoreAllMocks());

describe('rollFormula', () => {
    it('returns null for an empty formula', () => {
        expect(rollFormula('  ')).toBeNull();
    });

    it('treats a bare modifier as a d20 roll', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5); // d20 -> 11
        expect(rollFormula('+4', 'Check')).toEqual({ formula: '+4', total: 15, breakdown: '[11] + 4', label: 'Check' });
        expect(rollFormula('-2')?.total).toBe(9);
    });

    it('adds dice and flat terms', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0); // every die shows 1
        expect(rollFormula('2d6-1')).toMatchObject({ total: 1, breakdown: '[1; 1] - 1' });
        expect(rollFormula('1d8+1d4+2')).toMatchObject({ total: 4, breakdown: '[1] + [1] + 2' });
    });

    it('keeps the higher d20 with advantage and the lower with disadvantage', () => {
        const random = vi.spyOn(Math, 'random');
        random.mockReturnValueOnce(0.0).mockReturnValueOnce(0.9); // 1, 19
        expect(rollFormula('+0', '', { adv: true })).toMatchObject({ total: 19, breakdown: '[1, 19 -> 19 (ADV)] + 0' });
        random.mockReturnValueOnce(0.0).mockReturnValueOnce(0.9);
        expect(rollFormula('+0', '', { dis: true })?.total).toBe(1);
    });

    it('cancels advantage against disadvantage', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        expect(rollFormula('+0', '', { adv: true, dis: true })?.breakdown).toBe('[11] + 0');
    });

    it('raises dice to the minimum', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0); // 1
        expect(rollFormula('1d20', '', { min: 10 })).toMatchObject({ total: 10, breakdown: '[1 -> 10 [min 10]]' });
    });
});
