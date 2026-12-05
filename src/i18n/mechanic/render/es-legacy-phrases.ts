/** Regex translation of English mechanic phrases into Spanish. Legacy: step 3b replaces it with explicit
 * entries in locales/es/mechanic.json and deletes this file. */
export function cleanEnglishPhrasesEs(text: string | null | undefined): string {
  if (!text || typeof text !== 'string') return text || '';
  return text
    // Multiattack patterns
    .replace(/\bmake (?:one|1) (.*?) attack against that creature\b/gi, (_m: string, atk: string) => {
      const dict: Record<string, string> = { 'slam': 'Golpe' };
      return `realiza un ataque de ${dict[atk.trim().toLowerCase()] || atk} contra esa criatura`;
    })
    .replace(/\bMake two Bestial Strikes\b/gi, 'Realiza dos Golpes Bestiales')
    .replace(/\bmake one Bestial Strike\b/gi, 'realiza un Golpe Bestial')
    .replace(/\bMake (\d+|one|two|three) (.*?) attacks?\b/gi, (_match: string, count: string, atk: string) => {
      const c = count === 'one' ? 'un' : count === 'two' ? 'dos' : count === 'three' ? 'tres' : count;
      const dict: Record<string, string> = {
        'rotting claw': 'Garra Podrida',
        'eye ray': 'Rayo Ocular',
        'psychic slam': 'Golpe Psiónico',
        'claw': 'Garra',
        'crystal strike': 'Golpe de Cristal',
        'ectoplasmic splash': 'Salpicadura Ectoplásmica',
        'ephemeral ray': 'Rayo Efímero',
        'rend': 'Desgarrar',
        'slam': 'Golpe',
        'fey blade': 'Espada Feérica',
        'deathly touch': 'Toque Mortal',
        'grave bolt': 'Proyectil Funesto',
        'bestial strike': 'Golpe Bestial',
        'bestial strikes': 'Golpes Bestiales'
      };
      const translatedAtk = dict[atk.trim().toLowerCase()] || atk.trim();
      const atkWord = (c === 'un' || c === '1') ? 'ataque' : 'ataques';
      return `Realiza ${c} ${atkWord} de ${translatedAtk}`;
    })
    // Condition checks & riders
    .replace(/\bif the target has the (\w+) condition, it has the (\w+) condition\b/gi, (_m: string, c1: string, c2: string) => {
      const cDict: Record<string, string> = { poisoned: 'Envenenado', paralyzed: 'Paralizado', prone: 'Derribado' };
      return `si el objetivo sufre la condición de ${cDict[c1.toLowerCase()] || c1}, sufre la condición de ${cDict[c2.toLowerCase()] || c2}`;
    })
    .replace(/\bthe target has the (\w+) condition\b/gi, (_m: string, c: string) => {
      const cDict: Record<string, string> = { prone: 'Derribado', grappled: 'Agarrado', restrained: 'Apresado', frightened: 'Asustado' };
      return `el objetivo sufre la condición de ${cDict[c.toLowerCase()] || c}`;
    })
    .replace(/\bhas the (\w+) condition\b/gi, (_m: string, c: string) => {
      const cDict: Record<string, string> = { prone: 'Derribado', grappled: 'Agarrado', restrained: 'Apresado', frightened: 'Asustado' };
      return `sufre la condición de ${cDict[c.toLowerCase()] || c}`;
    })
    // Attack roll advantage & restrictions
    .replace(/\bthe attack roll has advantage if the target doesn't have all its hit points\b/gi, 'la tirada de ataque tiene Ventaja si el objetivo no tiene todos sus Puntos de Golpe')
    .replace(/\bthe attack roll has advantage\b/gi, 'la tirada de ataque tiene Ventaja')
    .replace(/\bhas disadvantage on attack rolls\b/gi, 'tiene Desventaja en las tiradas de ataque')
    .replace(/\bhas advantage on attack rolls\b/gi, 'tiene Ventaja en las tiradas de ataque')
    .replace(/\bthe target can't take Opportunity Attacks\b/gi, 'el objetivo no puede realizar Ataques de Oportunidad')
    .replace(/\bcan't take Opportunity Attacks\b/gi, 'no puede realizar Ataques de Oportunidad')
    .replace(/\buntil the start of the spirit's next turn\b/gi, 'hasta el inicio del siguiente turno del espíritu')
    .replace(/\bbefore the end of this turn\b/gi, 'antes del final de este turno')
    // Charge & movement
    .replace(/\bif the beast moved at least (\d+) pies straight toward el objetivo before the hit\b/gi, 'si la bestia se movió al menos $1 pies en línea recta hacia el objetivo antes del impacto')
    .replace(/\bif the beast moved at least (\d+) feet straight toward the target before the hit\b/gi, 'si la bestia se movió al menos $1 pies en línea recta hacia el objetivo antes del impacto')
    .replace(/\bif you moved at least (\d+) pies straight toward el objetivo immediately before the hit\b/gi, 'si te moviste al menos $1 pies en línea recta hacia el objetivo inmediatamente antes del impacto')
    .replace(/\bif you moved at least (\d+) feet straight toward the target immediately before the hit\b/gi, 'si te moviste al menos $1 pies en línea recta hacia el objetivo inmediatamente antes del impacto')
    .replace(/\bthe target takes an extra (\d+d\d+) damage of the del mismo tipo\b/gi, 'el objetivo recibe $1 de daño adicional del mismo tipo')
    .replace(/\bthe target takes an extra (\d+d\d+) damage of the same type\b/gi, 'el objetivo recibe $1 de daño adicional del mismo tipo')
    .replace(/\bit takes an extra (.*?) damage\b/gi, 'recibe $1 de daño adicional')
    .replace(/\bif it is a Large or smaller creature\b/gi, 'si es una criatura Grande o menor')
    .replace(/\bif it is Large o smaller\b/gi, 'si es de tamaño Grande o menor')
    .replace(/\bif it is Large or smaller\b/gi, 'si es de tamaño Grande o menor')
    // Triggers and special actions
    .replace(/\bYou take damage while underwater\b/gi, 'Recibes daño mientras estás bajo el agua')
    .replace(/\bThe spirit takes damage from a creature within (\d+) (?:feet|pies)\b/gi, 'El espíritu recibe daño de una criatura a $1 pies de él')
    .replace(/\ba creature the defender can see within (\d+) (?:feet|pies) of it makes an attack roll targeting a different creature\b/gi, 'una criatura que el defensor pueda ver a $1 pies de él realiza una tirada de ataque contra una criatura distinta')
    .replace(/\bThe spirit is hit by a melee attack roll\b/gi, 'El espíritu es impactado por una tirada de ataque cuerpo a cuerpo')
    .replace(/\bthe spirit halves the damage \(round down\) it takes from that attack\b/gi, 'el espíritu reduce a la mitad el daño (redondeando hacia abajo) que recibe de ese ataque')
    .replace(/\bThe defender, or one Construct or object it can see within (\d+) (?:feet|pies) of it\b/gi, 'El defensor, o un Autómata u objeto que pueda ver a $1 pies de él')
    .replace(/\bRelease ink that fills a (\d+)-(?:foot|pie) Cube, and move up to your Swim (?:Speed|velocidad) without provoking Opportunity Attacks\b/gi, 'Libera tinta que llena un cubo de $1 pies y te mueves hasta tu velocidad de nado sin provocar Ataques de Oportunidad')
    .replace(/\brelease ink that fills a (\d+)-(?:foot|pie) Cube, and move up to your Swim (?:Speed|velocidad) without provoking Opportunity Attacks\b/gi, 'libera tinta que llena un cubo de $1 pies y te mueves hasta tu velocidad de nado sin provocar Ataques de Oportunidad')
    .replace(/\bthe area is Heavily Obscured for (\d+) minute\b/gi, 'el área queda Fuertemente Oscurecida durante $1 minuto')
    .replace(/\bmagical darkness\b/gi, 'oscuridad mágica')
    .replace(/\balong with its rider, to un espacio desocupado of your choice\b/gi, 'junto con su jinete, a un espacio desocupado que elijas')
    .replace(/\balong with its rider, to an unoccupied space of your choice\b/gi, 'junto con su jinete, a un espacio desocupado que elijas')
    .replace(/\balong with your rider, to un espacio desocupado of your choice\b/gi, 'junto con tu jinete, a un espacio desocupado que elijas')
    .replace(/\balong with your rider, to an unoccupied space of your choice\b/gi, 'junto con tu jinete, a un espacio desocupado que elijas')
    .replace(/\bif you and the vestige are within (\d+) pies of each other, you both teleport, swapping places\b/gi, 'si tú y el vestigio estáis a $1 pies o menos el uno del otro, ambos os teletransportáis, intercambiando posiciones')
    .replace(/\bif you y the vestige are within (\d+) pies of each other, you both teleport, swapping places\b/gi, 'si tú y el vestigio estáis a $1 pies o menos el uno del otro, ambos os teletransportáis, intercambiando posiciones')
    .replace(/\bThe vestige places a curse on a creature you can see within (\d+) pies of the vestige for (\d+) minute; while cursed, el objetivo has Disadvantage on attack rolls against you y the vestige\b/gi, 'El vestigio maldice a una criatura que puedas ver a $1 pies de él durante $2 minuto; mientras esté maldecida, el objetivo tiene Desventaja en las tiradas de ataque contra ti y el vestigio')
    .replace(/\bThe vestige places a curse on a creature you can see within (\d+) pies of the vestige for (\d+) minute; while cursed, the target has Disadvantage on attack rolls against you and the vestige\b/gi, 'El vestigio maldice a una criatura que puedas ver a $1 pies de él durante $2 minuto; mientras esté maldecida, el objetivo tiene Desventaja en las tiradas de ataque contra ti y el vestigio')
    .replace(/\bUn creature you have grappled\b/gi, 'Una criatura que tengas agarrada')
    .replace(/\ba creature you have grappled\b/gi, 'una criatura que tengas agarrada')
    .replace(/\bWhen you have a creature grappled, fly up to half your Fly velocidad sin provocar Ataques de Oportunidad y drop that creature\b/gi, 'Cuando tengas a una criatura agarrada, vuela hasta la mitad de tu velocidad de vuelo sin provocar Ataques de Oportunidad y suelta a esa criatura')
    .replace(/\bImmediately after you deal damage to a creature that is Bloodied, move up to half your velocidad y make one Bestial Strike\b/gi, 'Inmediatamente después de infligir daño a una criatura que esté Herida, muévete hasta la mitad de tu velocidad y realiza un Golpe Bestial')
    .replace(/\bYou moved at least (\d+) pies underground y emerged within (\d+) pies of a creature on this turn\b/gi, 'Te moviste al menos $1 pies bajo tierra y emergiste a $2 pies de una criatura en este turno')
    .replace(/\bTake the Disengage o Hide Acción\b/gi, 'Realiza la Acción de Desengancharse o Esconderse')
    .replace(/\bTake the Disengage or Hide Action\b/gi, 'Realiza la Acción de Desengancharse o Esconderse')
    .replace(/\bper level of the spell slot expended\b/gi, 'por nivel del espacio de conjuro gastado')
    .replace(/\bYou expend a level 1\+ spell slot and can move up to (.*?) sin provocar Ataques de Oportunidad while emitting a cloud of healing pollen\. When you move within 5 pies of another creature during this movement, you can restore a number of Puntos de Golpe equal to (.*?) \(once per turn per creature\)\b/gi, 'Gastas un espacio de conjuro de nivel 1+ y puedes moverte hasta $1 sin provocar Ataques de Oportunidad mientras emites una nube de polen curativo. Cuando te muevas a 5 pies de otra criatura durante este movimiento, puedes restaurar una cantidad de Puntos de Golpe igual a $2 (una vez por turno por criatura)')
    .replace(/\bYou expend a level 1\+ spell slot\b/gi, 'Gastas un espacio de conjuro de nivel 1+')
    .replace(/\bthe target gains no benefit from cover for this save\b/gi, 'el objetivo no obtiene ningún beneficio de la cobertura para esta salvación')
    .replace(/\bthe target cannot regain hit points\b/gi, 'el objetivo no puede recuperar Puntos de Golpe')
    .replace(/\bcannot regain hit points\b/gi, 'no puede recuperar Puntos de Golpe')
    .replace(/\bcan't regain hit points\b/gi, 'no puede recuperar Puntos de Golpe')
    .replace(/\bif the target is missing any of its hit points\b/gi, 'si el objetivo ha perdido alguno de sus Puntos de Golpe')
    .replace(/\bif it is missing any of its hit points\b/gi, 'si ha perdido alguno de sus Puntos de Golpe')
    .replace(/\bit instead takes\b/gi, 'en su lugar recibe')
    .replace(/\binstead takes\b/gi, 'en su lugar recibe')
    .replace(/\buntil the end of your next turn\b/gi, 'hasta el final de tu siguiente turno')
    .replace(/\buntil the end of its next turn\b/gi, 'hasta el final de su siguiente turno')
    .replace(/\buntil the end of next turn\b/gi, 'hasta el final del siguiente turno')
    .replace(/\buntil the start of your next turn\b/gi, 'hasta el inicio de tu siguiente turno')
    .replace(/\buntil the start of its next turn\b/gi, 'hasta el inicio de su siguiente turno')
    .replace(/\bat the start of each of its turns\b/gi, 'al inicio de cada uno de sus turnos')
    .replace(/\bat start of each of its turns\b/gi, 'al inicio de cada uno de sus turnos')
    .replace(/\bat the end of each of its turns\b/gi, 'al final de cada uno de sus turnos')
    .replace(/\bat end of each of its turns\b/gi, 'al final de cada uno de sus turnos')
    .replace(/\bat the start of your next turn\b/gi, 'al inicio de tu siguiente turno')
    .replace(/\bat the end of your next turn\b/gi, 'al final de tu siguiente turno')
    .replace(/\bat start of its turn\b/gi, 'al inicio de su turno')
    .replace(/\bon each of your subsequent turns\b/gi, 'en cada uno de tus turnos posteriores')
    .replace(/\bon each of your turns\b/gi, 'en cada uno de tus turnos')
    .replace(/\bon each of its turns\b/gi, 'en cada uno de sus turnos')
    .replace(/\bon its next turn\b/gi, 'en su siguiente turno')
    .replace(/\bon a hit\b/gi, 'al impactar')
    .replace(/\bon a miss\b/gi, 'al fallar')
    .replace(/\bfor the duration\b/gi, 'durante la duración')
    .replace(/\bthe target repeats the save\b/gi, 'el objetivo repite la tirada de salvación')
    .replace(/\brepeats the save\b/gi, 'repite la tirada de salvación')
    .replace(/\brepeating the save\b/gi, 'repitiendo la salvación')
    .replace(/\bwhenever it takes damage\b/gi, 'siempre que reciba daño')
    .replace(/\bthe target cannot make Opportunity Attacks\b/gi, 'el objetivo no puede realizar Ataques de Oportunidad')
    .replace(/\bcannot make Opportunity Attacks\b/gi, 'no puede realizar Ataques de Oportunidad')
    .replace(/\bcan't make Opportunity Attacks\b/gi, 'no puede realizar Ataques de Oportunidad')
    .replace(/\bcannot take reactions\b/gi, 'no puede realizar Reacciones')
    .replace(/\bcan't take reactions\b/gi, 'no puede realizar Reacciones')
    .replace(/\bcannot use reactions\b/gi, 'no puede usar Reacciones')
    .replace(/\bcan't use reactions\b/gi, 'no puede usar Reacciones')
    .replace(/\bcan't make reactions\b/gi, 'no puede realizar Reacciones')
    .replace(/\bcan't benefit from the Invisible condition\b/gi, 'no puede beneficiarse de la condición de Invisible')
    .replace(/\bcannot benefit from the Invisible condition\b/gi, 'no puede beneficiarse de la condición de Invisible')
    .replace(/\b(?:emits|sheds)\s+Dim Light in a (\d+)-(?:foot|pie) radius\b/gi, 'emite Luz Tenue en un radio de $1 pies')
    .replace(/\b(?:emits|sheds)\s+Bright Light in a (\d+)-(?:foot|pie) radius\b/gi, 'emite Luz Brillante en un radio de $1 pies')
    .replace(/\bthe target must immediately use its reaction, if available, to move as far away from you as its speed allows\b/gi, 'el objetivo debe usar inmediatamente su Reacción, si está disponible, para alejarse tanto de ti como su velocidad lo permita')
    .replace(/\bto deal (\d+d\d+)\s+Lightning damage to the target automatically\b/gi, 'para infligir $1 de daño de relámpago al objetivo automáticamente')
    .replace(/\bSpeed is halved\b/gi, 'su velocidad se reduce a la mitad')
    .replace(/\bSpeed is doubled\b/gi, 'su velocidad se duplica')
    .replace(/\bhas -2 to Dex saves\b/gi, 'tiene un penalizador de -2 a las salvaciones de Destreza')
    .replace(/\bgains Advantage on Dex saves\b/gi, 'gana Ventaja en las salvaciones de Destreza')
    .replace(/\btake both (?:an )?action and Bonus Action on a turn\b/gi, 'realizar tanto una Acción como una Acción Adicional en un turno')
    .replace(/\bplus its Dexterity modifier\b/gi, 'más su modificador de Destreza')
    .replace(/\bplus your Dexterity modifier\b/gi, 'más tu modificador de Destreza')
    .replace(/\bplus your spellcasting ability modifier\b/gi, 'más tu modificador de característica para el lanzamiento de conjuros')
    .replace(/\bgains?\s+a\s+\+?(\d+)\s+bonus\s+to\s+your\s+AC\b/gi, 'ganas un bonificador de +$1 a tu CA')
    .replace(/\bgains?\s+a\s+\+?(\d+)\s+bonus\s+to\s+(?:its\s+)?AC\b/gi, 'gana un bonificador de +$1 a su CA')
    .replace(/\byou\s+can\s+take\s+a\s+Bonus\s+Action\b/gi, 'puedes realizar una Acción Adicional')
    .replace(/\byou\s+can\s+use\s+a\s+Bonus\s+Action\b/gi, 'puedes realizar una Acción Adicional')
    .replace(/\ba\s+creature\s+can\s+use\s+a\s+Bonus\s+Action\b/gi, 'una criatura puede realizar una Acción Adicional')
    .replace(/\btakes?\s+no\s+damage\s+from\s+Magic\s+Missile\b/gi, 'no recibes daño de Proyectil Mágico')
    .replace(/\bincluding against the triggering attack\b/gi, 'incluyendo contra el ataque desencadenante')
    .replace(/\ban unoccupied space you can see\b/gi, 'un espacio desocupado que puedas ver')
    .replace(/\ban unoccupied space\b/gi, 'un espacio desocupado')
    .replace(/\bDifficult Terrain\b/gi, 'Terreno Difícil')
    .replace(/\bAcid\s+damage\b/gi, 'de daño de ácido')
    .replace(/\bBludgeoning\s+damage\b/gi, 'de daño contundente')
    .replace(/\bCold\s+damage\b/gi, 'de daño de frío')
    .replace(/\bFire\s+damage\b/gi, 'de daño de fuego')
    .replace(/\bForce\s+damage\b/gi, 'de daño de fuerza')
    .replace(/\bLightning\s+damage\b/gi, 'de daño de relámpago')
    .replace(/\bNecrotic\s+damage\b/gi, 'de daño necrótico')
    .replace(/\bPiercing\s+damage\b/gi, 'de daño perforante')
    .replace(/\bPoison\s+damage\b/gi, 'de daño de veneno')
    .replace(/\bPsychic\s+damage\b/gi, 'de daño psíquico')
    .replace(/\bRadiant\s+damage\b/gi, 'de daño radiante')
    .replace(/\bSlashing\s+damage\b/gi, 'de daño cortante')
    .replace(/\bThunder\s+damage\b/gi, 'de daño de trueno')
    .replace(/\btemporary hit points\b/gi, 'Puntos de Golpe Temporales')
    .replace(/\btemp hit points\b/gi, 'Puntos de Golpe Temporales')
    .replace(/\bhit points\b/gi, 'Puntos de Golpe')
    .replace(/\bhit point\b/gi, 'Punto de Golpe')
    .replace(/\bthe target takes\b/gi, 'el objetivo recibe')
    .replace(/\bthe target\b/gi, 'el objetivo')
    .replace(/\bfeet\b/gi, 'pies')
    .replace(/\bfoot\b/gi, 'pie')
    .replace(/\bBonus Action\b/gi, 'Acción Adicional')
    .replace(/\bReaction\b/gi, 'Reacción')
    .replace(/\bAction\b/gi, 'Acción')
    .replace(/\bwithout provoking Opportunity Attacks\b/gi, 'sin provocar Ataques de Oportunidad')
    .replace(/\b,\s*and\b/gi, ', y')
    .replace(/\band\b/gi, 'y')
    .replace(/\bor\s+(?:realizar|take)\b/gi, 'ni realizar')
    .replace(/\btarget can't knowingly tell a lie\b/gi, 'el objetivo no puede decir una mentira deliberadamente')
    .replace(/\bthe target can't knowingly tell a lie\b/gi, 'el objetivo no puede decir una mentira deliberadamente')
    .replace(/\bsame type\b/gi, 'del mismo tipo')
    .replace(/\bchoose one of the following additional effects:?\b/gi, 'elige uno de los siguientes efectos adicionales:')
    .replace(/\bchoose one of the following:?\b/gi, 'elige una de las siguientes opciones:')
    .replace(/\bla mitad de daño\b/gi, 'la mitad del daño')
    .replace(/\b,\s*or\b/gi, ', o')
    .replace(/\bor\b/gi, 'o');
;
}
