import { describe, expect, it } from 'vitest';
import { formatActivityMechanic, formatActivityMechanicEs } from './resolved';

// Renderer gaps from docs/authoring/open-questions.md section B, in both languages.
const ch = { meta: { level: 5 }, attributes: { prof: 3 }, resources: [], activities: [] };
const names = { steelDefender: { name: 'Steel Defender' }, divineSmite: { name: 'Divine Smite' } };
const act = (mechanic: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: 'x', name: 'X', time: 'action', range: 'self', ...extra, mechanic });
const auto = (payloads: unknown, target: unknown = { type: 'self' }) => act({ pattern: 'automatic', target, payloads });
const en = (a: unknown) => formatActivityMechanic(a as never, ch as never, names as never);
const es = (a: unknown, t: Record<string, unknown> = {}) => formatActivityMechanicEs(a as never, ch as never, t as never);
const trig = (trigger: unknown, time = 'reaction') =>
    act({ pattern: 'automatic', trigger, target: { type: 'self' }, payloads: [{ type: 'text', text: 'do it' }] }, { time });

describe('rollModifier floor and reroll', () => {
    it('floor: treat a low d20 roll as the value', () => {
        const a = auto([{ type: 'rollModifier', mode: 'floor', value: 10, rolls: [{ kind: 'check', ability: 'cha' }] }]);
        expect(en(a)).toBe('**X.** You treat a d20 roll of 9 or lower as a 10 on Charisma checks.');
        expect(es(a)).toBe('**X.** Tratas una tirada de d20 de 9 o menos como un 10 en las pruebas de Carisma.');
        expect(en(a)).not.toContain('Disadvantage');
        expect(es(a)).not.toContain('Desventaja');
    });
    it('floor: third person and a value that needs "an"', () => {
        const a = auto([{ type: 'rollModifier', mode: 'floor', value: 8 }], { type: 'single', range: '30 feet' });
        expect(en(a)).toContain('treats a d20 roll of 7 or lower as an 8');
        expect(en(a)).not.toContain('Disadvantage');
        expect(en(auto([{ type: 'rollModifier', mode: 'floor', value: 8 }]))).toContain('treat a d20 roll of 7 or lower as an 8');
    });
    it('reroll', () => {
        const a = auto([{ type: 'rollModifier', mode: 'reroll', rolls: [{ kind: 'save' }] }]);
        expect(en(a)).toBe('**X.** You reroll the d20 on saving throws, using the new roll.');
        expect(es(a)).toBe('**X.** Vuelves a tirar el d20 en las tiradas de salvación, usando el nuevo resultado.');
        const b = auto([{ type: 'rollModifier', mode: 'reroll', value: 1, rolls: [{ kind: 'd20Test' }] }]);
        expect(en(b)).toContain('when it shows 1 or lower');
        expect(es(b)).toContain('cuando muestra 1 o menos');
    });
});

describe('sentence building', () => {
    it('starts a new sentence when the subject changes a second time', () => {
        const a = auto([
            { type: 'text', text: 'gain a Fly Speed' },
            { type: 'text', text: 'your eyes glow' },
            { type: 'text', text: 'the area is dark' },
        ]);
        expect(en(a)).toBe('**X.** You gain a Fly Speed, and your eyes glow. The area is dark.');
    });
    it('a cone originates from you', () => {
        const cone = { pattern: 'save', save: { ability: 'dex', dc: 12 }, failure: [{ type: 'damage', dice: '1d6', damageType: 'fire' }], target: { type: 'area', aoe: { shape: 'cone', size: 15 }, range: 'self' } };
        expect(en(act(cone))).toContain('15-foot Cone originating from you');
    });
});

describe('rules details of attacks, areas and healing', () => {
    const attack = (extra: object, hit: unknown[] = []) => act({
        pattern: 'attack', attack: { classification: 'ranged', type: 'weapon', bonus: 5, ...extra }, target: { type: 'single', range: '80 feet' },
        hit: [{ type: 'damage', dice: '1d6', damageType: 'piercing' }, ...hit],
    });
    it('a ranged weapon states its long range', () => {
        expect(en(attack({ longRange: 320 }))).toContain('range 80/320 feet.');
        expect(es(attack({ longRange: 320 }))).toContain('alcance de 80/320 pies.');
    });
    it('Vex: your next attack roll, not everybody\'s', () => {
        const vex = attack({}, [{ type: 'rollModifier', modifierType: 'advantage', targetRolls: 'attack', recipient: 'self', against: 'target', scope: 'next', end: 'end_of_your_next_turn' }]);
        expect(en(vex)).toContain('and you have Advantage on your next attack roll against the target before the end of your next turn.');
        expect(es(vex)).toContain('tienes Ventaja en tu siguiente tirada de ataque contra el objetivo antes del final de tu siguiente turno.');
    });
    it('Guiding Bolt: the next attack roll, whoever makes it', () => {
        const bolt = attack({}, [{ type: 'rollModifier', modifierType: 'attacksAgainstAdvantage', targetRolls: 'attack', scope: 'next', end: 'end_of_your_next_turn' }]);
        expect(en(bolt)).toContain('and the next attack roll against the target before the end of your next turn has Advantage.');
        expect(es(bolt)).toMatch(/la siguiente tirada de ataque contra el objetivo antes del final de tu siguiente turno tiene Ventaja\./i);
    });
    it('a cube cast from yourself originates from you', () => {
        const cube = { pattern: 'save', save: { ability: 'con', dc: 12 }, failure: [{ type: 'damage', dice: '2d8', damageType: 'thunder' }], target: { type: 'area', aoe: { shape: 'cube', size: 15 }, range: 'self' } };
        expect(en(act(cube))).toContain('15-foot Cube originating from you');
        expect(es(act(cube))).toContain('que se origina en ti');
    });
    it('healing per charge can have a limit', () => {
        const a = act({ pattern: 'healing', target: { type: 'single', range: '60 feet' }, healing: { type: 'hitPoints', dice: '1d6', perCharge: true, maxCharges: 4 } });
        expect(en(a)).toContain('1d6 Hit Points per charge expended (up to 4).');
        expect(es(a)).toContain('por cada carga gastada (hasta 4).');
    });
});

describe('healing payload in an automatic block', () => {
    it('prints a verb', () => {
        const temp = auto([{ type: 'healing', healing: { type: 'tempHitPoints', dice: '1d6+2' } }]);
        expect(en(temp)).toBe('**X.** You gain 1d6+2 Temporary Hit Points.');
        expect(es(temp)).toBe('**X.** Ganas 1d6+2 Puntos de Golpe Temporales.');
        const hp = auto([{ type: 'healing', healing: { dice: '1d6+2' } }]);
        expect(en(hp)).toBe('**X.** You regain 1d6+2 Hit Points.');
        expect(es(hp)).toBe('**X.** Recuperas 1d6+2 Puntos de Golpe.');
    });
    it('conjugates for another creature', () => {
        const a = auto([{ type: 'healing', healing: { dice: '2d4' } }], { type: 'single', range: '30 feet' });
        expect(en(a)).toContain('regains 2d4 Hit Points');
        expect(es(a)).toContain('recupera 2d4 Puntos de Golpe');
    });
});

describe('extra damage rider', () => {
    it('has a verb and a subject', () => {
        const a = act({
            pattern: 'automatic', trigger: { event: 'hit_with_attack' }, target: { inherit: 'trigger' },
            payloads: [{ type: 'damage', dice: '2d6', damageType: 'radiant', extra: true }],
        });
        expect(en(a)).toBe('**X.** When you hit a creature with an attack, the target takes an extra 2d6 Radiant damage.');
        expect(es(a)).toContain('el objetivo recibe 2d6 de daño radiante adicional');
    });
    it('same type damage', () => {
        const a = auto([{ type: 'damage', dice: '1d6', damageType: 'same type' }]);
        expect(en(a)).toBe('**X.** You deal 1d6 damage of the same type.');
        expect(es(a)).toBe('**X.** Infliges 1d6 de daño del mismo tipo.');
    });
});

describe('numeric ranges are distances in feet', () => {
    it('within 60 feet', () => {
        const a = act({
            pattern: 'save', save: { ability: 'dex', dc: 15 }, target: { type: 'multiple', range: 60, count: 3 },
            failure: { type: 'damage', dice: '2d6', damageType: 'fire' },
        });
        expect(en(a)).toContain('up to 3 targets within 60 feet');
        expect(es(a)).toContain('hasta 3 objetivos a 60 pies');
    });
    it('area centered on a point', () => {
        const b = act({
            pattern: 'save', save: { ability: 'dex', dc: 15 }, target: { aoe: { shape: 'sphere', size: 20 }, range: 60 },
            failure: { type: 'damage', dice: '2d6', damageType: 'fire' },
        });
        expect(en(b)).toContain('centered on a point within 60 feet');
        expect(es(b)).toContain('centrada en un punto a 60 pies');
    });
});

describe('area shapes', () => {
    const area = (shape: string, size: number) => act({
        pattern: 'save', save: { ability: 'dex', dc: 15 }, target: { aoe: { shape, size }, range: 'self' },
        failure: { type: 'damage', dice: '2d6', damageType: 'fire' },
    });
    it('cone, cube and emanation sizes are not radii', () => {
        expect(en(area('cone', 15))).toContain('15-foot Cone');
        expect(en(area('cube', 20))).toContain('20-foot Cube');
        expect(en(area('emanation', 10))).toContain('10-foot Emanation');
        expect(en(area('sphere', 20))).toContain('20-foot-radius Sphere');
        expect(es(area('cone', 15))).toContain('un cono de 15 pies');
        expect(es(area('emanation', 10))).toContain('una emanación de 10 pies');
        expect(es(area('sphere', 20))).toContain('de 20 pies de radio');
    });
});

describe('summon and transform use localized names', () => {
    it('English names', () => {
        expect(en(auto([{ type: 'summon', statblock: 'steelDefender' }]))).toBe('**X.** You summon Steel Defender.');
        expect(en(auto([{ type: 'transform', statblock: ['steelDefender'] }]))).toBe('**X.** You transform into a Steel Defender.');
        expect(en(auto([{ type: 'summon', statblock: 'giantSpider' }]))).toContain('Giant Spider');
    });
    it('Spanish names come from the translations by id', () => {
        const t = { steelDefender: { name: 'Defensor de Acero' } };
        expect(es(auto([{ type: 'summon', statblock: 'steelDefender' }]), t)).toBe('**X.** Invocas a Defensor de Acero.');
        expect(es(auto([{ type: 'transform', statblock: ['steelDefender'] }]), t)).toBe('**X.** Te transformas en Defensor de Acero.');
    });
});

describe('trigger subject and filters', () => {
    it('another creature acts against you (Riposte)', () => {
        const a = trig({ event: 'miss_with_attack', subject: 'creature', attackFilter: { classification: 'melee' } });
        expect(en(a)).toContain('_Trigger:_ When a creature misses you with a melee attack.');
        expect(es(a)).toContain('_Desencadenante:_ Cuando una criatura te falla con un ataque cuerpo a cuerpo.');
    });
    it('the default subject is you', () => {
        const a = trig({ event: 'miss_with_attack' });
        expect(en(a)).toContain('When you miss with an attack.');
        expect(es(a)).toContain('Cuando fallas un ataque.');
        expect(en(trig({ event: 'miss_with_attack', subject: 'you' }))).toContain('When you miss with an attack.');
    });
    it('ally and enemy subjects', () => {
        expect(en(trig({ event: 'hit_with_attack', subject: 'enemy' }))).toContain('When an enemy hits you with an attack.');
        expect(es(trig({ event: 'hit_with_attack', subject: 'enemy' }))).toContain('Cuando un enemigo te impacta con un ataque.');
        expect(en(trig({ event: 'make_attack', subject: 'ally' }))).toContain('When an ally makes an attack.');
        expect(en(trig({ event: 'take_damage', subject: 'creature' }))).toContain('When a creature takes damage.');
    });
    it('attack filter qualifies be_hit, hit and make_attack (Parry, Divine Smite)', () => {
        expect(en(trig({ event: 'be_hit', attackFilter: { classification: 'melee' } }))).toContain('When you are hit by a melee attack.');
        expect(es(trig({ event: 'be_hit', attackFilter: { classification: 'melee' } }))).toContain('Cuando recibes un impacto de un ataque cuerpo a cuerpo.');
        expect(en(trig({ event: 'hit_with_attack', attackFilter: { classification: 'ranged' } }))).toContain('hit a creature with a ranged attack');
        expect(en(trig({ event: 'make_attack', attackFilter: { classification: 'melee', type: 'weapon' } }))).toContain('make a melee weapon attack');
        const smite = trig({ event: 'hit_with_attack', attackFilter: { classification: 'melee', type: 'weaponOrUnarmed' } }, 'bonus_action');
        expect(en(smite)).toContain('When you hit a creature with a melee weapon or Unarmed Strike');
        expect(es(smite)).toContain('con un arma cuerpo a cuerpo o Ataque sin Armas');
    });
    it('spell and save filters', () => {
        expect(en(trig({ event: 'cast_spell', spellFilter: { name: 'divineSmite' } }))).toContain('When you cast Divine Smite.');
        expect(en(trig({ event: 'cast_spell', spellFilter: { school: ['evocation', 'conjuration'] } }))).toContain('When you cast an Evocation or Conjuration spell.');
        expect(en(trig({ event: 'fail_save', saveFilter: { ability: ['dex'] } }))).toContain('fail a Dexterity saving throw');
    });
    it('a trigger on a multi-block mechanic is printed', () => {
        const a = act({
            trigger: { event: 'be_hit' },
            blocks: [
                { pattern: 'automatic', target: { type: 'self' }, payloads: [{ type: 'text', text: 'one' }] },
                { name: 'B', pattern: 'automatic', target: { type: 'self' }, payloads: [{ type: 'text', text: 'two' }] },
            ],
        }, { time: 'reaction' });
        expect(en(a)).toContain('_Trigger:_ When you are hit by an attack. _Response:_');
        expect(es(a)).toContain('_Desencadenante:_ Cuando recibes un impacto de un ataque. _Efecto:_');
    });
});

describe('flat damage reduction', () => {
    it('reads like the structured form', () => {
        expect(en(auto([{ type: 'damageReduction', flat: 3 }]))).toBe('**X.** You reduce the damage taken by 3.');
    });
});

describe('labels, prompts and end rules', () => {
    const save = (failure: unknown, extra: Record<string, unknown> = {}) =>
        ({ pattern: 'save', save: { ability: 'dex', dc: 12 }, target: { type: 'single', range: '30 feet' }, failure, ...extra });
    it('a reaction whose effect opens with its own label takes no Response label', () => {
        const a = act(save([{ type: 'condition', condition: 'prone' }], { trigger: { event: 'cast_spell', subject: 'creature', range: 60 } }), { time: 'reaction' });
        expect(en(a)).toContain('_Trigger:_ When a creature within 60 feet casts a spell. _Dexterity Saving Throw:_');
        expect(es(a)).toContain('_Desencadenante:_ Cuando una criatura a 60 pies lanza un conjuro. _Salvada de Destreza:_');
        expect(en(trig({ event: 'take_damage' }))).toContain('_Response:_');
        expect(es(trig({ event: 'take_damage' }))).toContain('_Efecto:_');
    });
    it('conditions with the same end rule state it once, after the last one', () => {
        const cond = (condition: string, end: string) => ({ type: 'condition', condition, end });
        const same = act(save([cond('frightened', 'take_damage'), cond('incapacitated', 'take_damage')]));
        expect(en(same)).toContain('has the Frightened and Incapacitated conditions (ends if the target takes damage).');
        expect(es(same)).toContain('sufre las condiciones de Asustado e Incapacitado (termina si el objetivo recibe daño).');
        const different = act(save([cond('frightened', 'take_damage'), cond('incapacitated', 'turn_repeat_save')]));
        expect(en(different)).toContain('Frightened condition (ends if the target takes damage)');
    });
    it('listed conditions all apply, unless you choose one', () => {
        const cond = (extra: object) => act(save([{ type: 'condition', condition: ['blinded', 'deafened'], ...extra }]));
        expect(en(cond({}))).toContain('has the Blinded and Deafened conditions');
        expect(en(cond({ chooseOne: true }))).toContain('has the Blinded or Deafened condition');
    });
    it('every condition end code has a phrase', () => {
        const end = (code: string) => en(act(save([{ type: 'condition', condition: 'deafened', end: code }])));
        expect(end('1_minute')).toContain('the Deafened condition for 1 minute.');
        expect(end('break_line_of_sight')).toContain('the Deafened condition (repeats save if the target breaks line of sight).');
    });
    it('the duration goes before a choice prompt, not between the prompt and its options', () => {
        const a = act({
            mode: 'choice',
            blocks: [
                { name: 'A', pattern: 'automatic', target: { type: 'self' }, text: 'You fly' },
                { name: 'B', pattern: 'automatic', target: { type: 'self' }, text: 'You swim' },
            ],
        }, { duration: '1 minute' });
        expect(en(a)).toContain('**X.** _Duration:_ 1 minute. Choose one of the following:\n\n> **A**');
        expect(es(a)).toContain('**X.** _Duración:_ 1 minuto. Elige una de las siguientes opciones:\n\n> **A**');
    });
});
