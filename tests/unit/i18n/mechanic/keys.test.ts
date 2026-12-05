import { describe, expect, it } from 'vitest';
import { describeMechanic, formatActivityMechanic, formatActivityMechanicEs } from './resolved';

const base = { id: 'glow', name: 'Glow', time: 'action', range: '30 feet', summary: 'A soft light appears.', description: 'A soft light appears around the target for a while.' };
const ch = { meta: { level: 5 }, attributes: {}, resources: [], activities: [] };

describe('narrative payload', () => {
    const narrative = (source: string) => ({
        ...base,
        mechanic: { pattern: 'automatic', target: { type: 'single', range: '$(range)' }, payloads: [{ type: 'narrative', source }] },
    });
    const es = { glow: { name: 'Brillo', summary: 'Aparece una luz suave.', description: 'Aparece una luz suave alrededor del objetivo.' } };

    it('renders the activity summary in English and the localized summary in Spanish', () => {
        expect(formatActivityMechanic(narrative('summary'), ch)).toBe('**Glow.** A soft light appears. _Range:_ 30 feet.');
        expect(formatActivityMechanicEs(narrative('summary'), ch, es)).toMatch(/^\*\*Brillo\.\*\* Aparece una luz suave\./);
    });

    it('ignores an activity `description`: a narrative payload always stands for the summary', () => {
        expect(formatActivityMechanic(narrative('description'), ch)).not.toContain('around the target');
        expect(formatActivityMechanicEs(narrative('description'), ch, es)).not.toContain('alrededor del objetivo');
        expect(formatActivityMechanic(narrative('description'), ch)).toContain('A soft light appears.');
    });

    it('is a block clause in the IR, not a text payload', () => {
        const ir = describeMechanic(narrative('summary'), ch)!;
        const block = (ir.body as { block: { narrative: unknown; automatic: { payloads: unknown } } }).block;
        expect(block.narrative).toEqual({ source: 'summary', text: 'A soft light appears.' });
        expect(block.automatic.payloads).toBeNull();
    });
});

describe('stable text keys', () => {
    const act = {
        id: 'mark', name: 'Mark', time: 'action', range: 'self',
        mechanic: {
            $k: 'ranger/mark:mechanic', pattern: 'automatic', target: { type: 'self' },
            payloads: [{ $k: 'ranger/mark:mechanic.payloads[0]', type: 'text', text: 'gain a mark' }],
        },
    };
    const texts = (entry: unknown) => ({ $mechanic: { texts: { 'ranger/mark:mechanic.payloads[0].text': entry } } });

    it('carries the key on the Text node', () => {
        const ir = describeMechanic(act, ch)!;
        const p = (ir.body as { block: { automatic: { payloads: Array<{ text: { key: string; raw: string } }> } } }).block.automatic.payloads[0];
        expect(p.text.key).toBe('ranger/mark:mechanic.payloads[0].text');
        expect(p.text.raw).toBe('gain a mark');
    });

    it('translates by key, not by English text', () => {
        expect(formatActivityMechanicEs(act, ch, texts({ text: 'ganas una marca', source: 'x' }))).toMatch(/[Gg]anas una marca/);
        // an entry stored under the English text is ignored
        expect(formatActivityMechanicEs(act, ch, { $mechanic: { texts: { 'gain a mark': { text: 'ganas una marca', source: 'x' } } } }))
            .not.toMatch(/[Gg]anas una marca/);
    });

    it('leaves text without a key untranslated', () => {
        const bare = { ...act, mechanic: { ...act.mechanic, $k: undefined, payloads: [{ type: 'text', text: 'gain a mark' }] } };
        expect(formatActivityMechanicEs(bare, ch, texts({ text: 'ganas una marca', source: 'x' }))).not.toMatch(/[Gg]anas una marca/);
    });
});
