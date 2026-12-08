import { describe, expect, it } from 'vitest';
import { shortenMechanic } from '../../../../src/i18n/mechanic/short';

describe('shortenMechanic (print labels)', () => {
  it('shortens English attack, save, duration and units', () => {
    expect(shortenMechanic('**Greatsword.** _Melee Attack Roll:_ +7, reach 5 feet. _Hit:_ 2d6+4 Slashing damage. _Miss:_ 4 damage.', 'en'))
      .toBe('**Greatsword.** _Melee_ +7, reach 5 ft. _Hit_ 2d6+4 Slashing. _Miss_ 4 damage.');
    expect(shortenMechanic('_Dexterity Saving Throw:_ DC 13, each creature in a 15-foot Cone. _Failure:_ 2d10 Acid damage. _Success:_ Half damage.', 'en'))
      .toBe('_DEX save_ DC 13, each creature in a 15-ft Cone. _Failure_ 2d10 Acid. _Success_ Half.');
    expect(shortenMechanic('Regain 1d12 Hit Points. _Concentration:_ Up to 1 minute. _Duration:_ 8 hours. _Ritual_.', 'en'))
      .toBe('Regain 1d12 HP. _Conc._ 1 min. _Dur._ 8 hr. _Ritual_.');
    expect(shortenMechanic('_Range:_ 10 feet. _Duration:_ Up to 1 hour.', 'en')).toBe('_Range_ 10 ft. _Dur._ 1 hr.');
  });

  it('shortens Spanish labels', () => {
    expect(shortenMechanic('_Salvada de Destreza:_ CD 17, una criatura a 60 pies. _Fallo:_ 2d8 de daño radiante. _Éxito:_ La mitad del daño.', 'es'))
      .toBe('_Salv. DES_ CD 17, una criatura a 60 pies. _Fallo_ 2d8 de daño radiante. _Éxito_ Mitad.');
    expect(shortenMechanic('_Ataque Cuerpo a Cuerpo:_ +3, alcance de 5 pies. _Concentración:_ Hasta 1 minuto. _Duración:_ Hasta 1 hora.', 'es'))
      .toBe('_Cuerpo a cuerpo_ +3, alcance de 5 pies. _Conc._ 1 min. _Dur._ 1 h.');
  });

  it('leaves other languages and plain text alone', () => {
    expect(shortenMechanic('_Hit:_ 5 feet', 'fr')).toBe('_Hit:_ 5 feet');
    expect(shortenMechanic('', 'en')).toBe('');
  });
});
