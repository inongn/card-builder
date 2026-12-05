import type { ExprContext } from '../expr';
import type { Prop } from './collect';
import { conditionHolds } from './effects';
import { evalOrText } from './expand';
import type { Character, Obj } from './types';
import { DiagnosticSink } from './types';

interface Transformation extends Obj {
    saves: Record<string, Obj>;
    skills: Record<string, Obj>;
    attributes: { resistances: unknown[]; immunities: unknown[]; melee?: Obj };
    activities: unknown[];
    extras: unknown[];
}

/** Supported effect targets inside a form; anything else yields a warning instead of being ignored silently. */
export const FORM_EFFECT_TARGETS = ['saves.<id>.<field>', 'skills.<id>.<field>', 'attributes.resistances', 'attributes.immunities', 'attributes.melee.bonus'];

/** Applies form-scoped properties to `character.transformations` (legacy "Process Form Transformations"). */
export function applyForms(char: Character, ctx: ExprContext, formProps: Prop[], diag: DiagnosticSink): void {
    for (const [formId, t] of Object.entries(char.transformations)) {
        const trans = t as Transformation;
        for (const p of formProps.filter(fp => fp.node.form === formId)) {
            const prop = p.node;
            if (p.conds.length > 0 && !conditionHolds(p.conds, ctx, p.variables)) continue;

            if (prop.type === 'Effect') {
                const target = (prop.target as string) || '';
                const val = evalOrText(prop.value, ctx, p.variables, diag, prop.id, 'value');
                if (target.startsWith('saves.')) {
                    const [, saveKey, field] = target.split('.');
                    if (!trans.saves[saveKey]) trans.saves[saveKey] = {};
                    trans.saves[saveKey][field] = val;
                } else if (target.startsWith('skills.')) {
                    const [, skillKey, field] = target.split('.');
                    if (!trans.skills[skillKey]) trans.skills[skillKey] = {};
                    trans.skills[skillKey][field] = val;
                    const skill = char.skills[skillKey] as Obj | undefined;
                    if (field === 'stat' && skill) {
                        const statMod = ((char.stats[val as string] as Obj | undefined)?.mod as number) || 0;
                        const profBonus = ((char.attributes.prof as number) || 0) * ((skill.proficiency as number) || 0);
                        trans.skills[skillKey].bonus = Math.floor(statMod + profBonus);
                    }
                } else if (target === 'attributes.resistances' || target === 'attributes.immunities') {
                    const list = target === 'attributes.resistances' ? trans.attributes.resistances : trans.attributes.immunities;
                    if (Array.isArray(val)) list.push(...val);
                    else if (val) list.push(val);
                } else if (target === 'attributes.melee.bonus') {
                    trans.attributes.melee = trans.attributes.melee || {};
                    trans.attributes.melee.bonus = typeof val === 'number' ? val : parseInt(val as string, 10) || 0;
                } else {
                    diag.add({ severity: 'warning', code: 'form-target-unsupported', message: `Form effect target "${target}" is not supported (supported: ${FORM_EFFECT_TARGETS.join(', ')})`, nodeId: prop.id, field: 'target' });
                }
            } else if (prop.type === 'Activity') {
                trans.activities.push({ id: prop.id, name: evalOrText(prop.name, ctx, p.variables), form: formId });
            } else {
                diag.add({ severity: 'warning', code: 'form-type-unsupported', message: `Form-scoped ${String(prop.type)} nodes are not supported`, nodeId: prop.id });
            }
        }
    }
}
