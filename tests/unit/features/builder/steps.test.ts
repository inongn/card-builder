import { describe, expect, it } from 'vitest';
import { buildCharacter } from '../../../../src/engine/build';
import type { TreeNode } from '../../../../src/engine/build';
import { createLibrary } from '../../../../src/engine/library';
import { collectRenderableNodes } from '../../../../src/features/builder/nodes';
import {
  INPUT_STEPS,
  MATCHING_ORDER,
  SLOT_STEPS,
  STEP_DEFINITIONS,
  buildStepItems,
  categorizeNode,
  getAvailableCategories,
  getCategoryStats,
  isBuilderComplete,
  stepOfText,
} from '../../../../src/features/builder/steps';
import { db } from '../../engine/support/data';
import { mini } from '../../engine/build/helpers';

type Raw = Record<string, any>;
const library = createLibrary(structuredClone(db) as never);

function nodesOfType(type: string): Raw[] {
  const out: Raw[] = [];
  const walk = (n: Raw): void => {
    if (n.type === type) out.push(n);
    (n.children ?? []).forEach(walk);
  };
  library.all().forEach(n => walk(n as Raw));
  return out;
}

/** The step the former text heuristic gave a slot: target + name + id against the step terms. */
function heuristicSlotStep(slot: Raw): string | null {
  const target = Array.isArray(slot.target) ? slot.target.join(' ') : String(slot.target || '');
  const text = `${target.toLowerCase()} ${(slot.name || '').toLowerCase()} ${(slot.id || '').toLowerCase()}`;
  return MATCHING_ORDER.find(step => STEP_DEFINITIONS[step].terms.some(term => text.includes(term))) ?? null;
}

describe('step table', () => {
  const slots = nodesOfType('Slot');
  const inputs = nodesOfType('Input');

  it('has data to check', () => {
    expect(slots.length).toBeGreaterThan(100);
    expect(inputs.length).toBeGreaterThan(20);
  });

  it('classifies every Slot in the data (a new slot must be added to SLOT_STEPS)', () => {
    const missing = [...new Set(slots.map(s => s.id as string))].filter(id => !(id in SLOT_STEPS));
    expect(missing).toEqual([]);
  });

  it('classifies every Input in the data (a new input must be added to INPUT_STEPS)', () => {
    const missing = [...new Set(inputs.map(i => i.id as string))].filter(id => !(id in INPUT_STEPS));
    expect(missing).toEqual([]);
  });

  it('has no stale entries', () => {
    const slotIds = new Set(slots.map(s => s.id));
    const inputIds = new Set(inputs.map(i => i.id));
    expect(Object.keys(SLOT_STEPS).filter(id => !slotIds.has(id))).toEqual([]);
    expect(Object.keys(INPUT_STEPS).filter(id => !inputIds.has(id))).toEqual([]);
  });

  it('still equals what the former heuristic produced for every slot and input', () => {
    for (const slot of slots) expect([slot.id, SLOT_STEPS[slot.id]]).toEqual([slot.id, heuristicSlotStep(slot)]);
    for (const input of inputs) expect([input.id, INPUT_STEPS[input.id]]).toEqual([input.id, stepOfText(input as TreeNode)]);
  });

  it('only names defined steps', () => {
    for (const step of [...Object.values(SLOT_STEPS), ...Object.values(INPUT_STEPS)]) expect(STEP_DEFINITIONS).toHaveProperty(step);
  });

  it('classifies slots and inputs by table and any other node by text', () => {
    expect(categorizeNode({ type: 'Slot', node: { id: 'wizardCantrips', name: 'Cantrips', children: [], variables: {} } as TreeNode })).toBe('spellcasting');
    expect(categorizeNode({ type: 'Slot', node: { id: 'brandNewSlot', name: 'Spell slot', target: 'spell', children: [], variables: {} } as TreeNode })).toBeNull();
    expect(categorizeNode({ type: 'Input', node: { id: 'asi_str', name: 'asi_str', children: [], variables: {} } as TreeNode })).toBe('stats');
    expect(categorizeNode({ id: 'spellSaveBonus', name: 'x', type: 'Effect', tags: ['spell'], children: [], variables: {} } as TreeNode)).toBe('spellcasting');
    expect(categorizeNode(null)).toBeNull();
  });
});

describe('step items', () => {
  const lib = mini([
    { id: 'name', type: 'Input', name: 'Name' },
    { id: 'species', type: 'Slot', name: 'Species', target: 'species' },
    { id: 'skillProficiencies', type: 'Slot', name: 'Skills', target: 'skill', quantity: 2 },
    { id: 'wizardCantrips', type: 'Slot', name: 'Cantrips', target: 'cantrip' },
    { id: 'familiarType', type: 'Slot', name: 'Familiar', target: 'familiar' },
    { id: 'familiarName', type: 'Input', name: 'Familiar Name' },
    { id: 'allocated_str', type: 'Input', name: 'allocated_str' },
    { id: 'elvenLineage', type: 'Slot', name: 'Lineage', target: 'lineage', quantity: 2 },
  ]);
  const { tree, character } = buildCharacter(lib, { inputs: [], slots: [] });
  const renderable = collectRenderableNodes(tree, character);
  const items = buildStepItems(renderable);

  it('lists steps in definition order with merged, group and ally entries', () => {
    expect(items.map(i => [i.type, i.step, i.category])).toEqual([
      ['Input', 'name', 'origin'],
      ['Slot', 'species', 'origin'],
      ['Group', 'lineage', 'origin'],
      ['Abilities', 'stats', 'abilities'],
      ['MergedCategory', 'skills', 'abilities'],
      ['MergedCategory', 'spellcasting', 'arsenal'],
      ['Ally', 'familiar', 'arsenal'],
    ]);
  });

  it('merges all slots of a step and keeps repeated slots of other steps as a group', () => {
    const skills = items.find(i => i.step === 'skills')!;
    expect(skills.items).toHaveLength(2);
    expect(items.find(i => i.type === 'Group')!.items).toHaveLength(2);
    expect(items.find(i => i.type === 'Ally')!.items).toHaveLength(2);
  });

  it('computes available categories and statistics from the renderable nodes', () => {
    expect(getAvailableCategories(renderable).sort()).toEqual(['abilities', 'arsenal', 'origin']);
    const stats = getCategoryStats(renderable, character);
    expect(stats.skills).toEqual({ pending: 2, isComplete: false });
    expect(stats.abilities).toEqual({ pending: 2, isComplete: false }); // the two skill slots; no ability pools in this library
    expect(stats.name).toEqual({ pending: 0, isComplete: true });
    expect(isBuilderComplete(renderable, character)).toBe(false);
  });
});
