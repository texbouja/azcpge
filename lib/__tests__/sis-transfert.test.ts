import { describe, it, expect } from 'vitest';
import { depuisDansLAnnee, fermeture, preparerLeMouvement, rentree } from '@/lib/sis/transfert';

// Le transfert d'une classe (règle 22). Ce qu'il protège n'est pas un confort
// d'écran : une classe n'a qu'un professeur par matière et par année, et la
// base le tient. Donner d'abord la classe au nouveau est refusé tant que
// l'ancien l'a encore — l'ordre naturel ne marche pas, et c'est pour cela que
// le geste doit être un mouvement et non deux.

const ANNEE = '2026-2027';
const AUJOURDHUI = '2026-01-12';

const voulue = (matiereId: string, classeId: string, p: Partial<{ depuis: string | null; notesAnterieures: boolean }> = {}) => ({
  matiereId,
  classeId,
  depuis: p.depuis ?? null,
  notesAnterieures: p.notesAnterieures ?? false
});

const preparer = (e: Partial<Parameters<typeof preparerLeMouvement>[0]> = {}) =>
  preparerLeMouvement({
    voulues: [],
    detenues: [],
    siennes: [],
    personneId: 'nouveau',
    annee: ANNEE,
    aujourdhui: AUJOURDHUI,
    ...e
  });

describe('une classe libre se prend sans rien retirer', () => {
  it('rien à retirer, rien à annoncer', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1')] });

    expect(m.aRetirer).toEqual([]);
    expect(m.reprises).toEqual([]);
    expect(m.aPoser).toHaveLength(1);
  });

  it('elle date de la rentrée — une paire libre n’a pas de passé à border', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1')] });
    expect(m.aPoser[0].depuis).toBe('2026-09-01');
  });
});

describe('une classe tenue par un autre se transfère d’un seul mouvement', () => {
  const detenues = [{ id: 'a1', personneId: 'sortant', matiereId: 'maths', classeId: 'mp1' }];

  it('le retrait du sortant et la remise au nouveau sortent ensemble', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1')], detenues });

    expect(m.aRetirer).toEqual(['a1']);
    expect(m.aPoser).toHaveLength(1);
  });

  it('la reprise se nomme, avec son sortant — l’effet large s’annonce', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1')], detenues });

    expect(m.reprises).toEqual([{ matiereId: 'maths', classeId: 'mp1', sortantId: 'sortant' }]);
  });

  it('elle commence aujourd’hui, et non à la rentrée', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1')], detenues });
    expect(m.aPoser[0].depuis).toBe(AUJOURDHUI);
  });

  it('la date dite par la direction l’emporte sur celle qu’on déduirait', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1', { depuis: '2026-11-03' })], detenues });
    expect(m.aPoser[0].depuis).toBe('2026-11-03');
  });

  // Une autre matière dans la même classe n'est pas la même charge : l'index
  // unique porte sur la paire, pas sur la classe.
  it('la même classe dans une autre matière ne retire rien', () => {
    const m = preparer({ voulues: [voulue('physique', 'mp1')], detenues });

    expect(m.aRetirer).toEqual([]);
    expect(m.reprises).toEqual([]);
  });
});

describe('réécrire l’année ne rajeunit pas une prise de charge', () => {
  // Le corps porte l'état voulu pour l'année entière : la paire qu'on tenait
  // déjà y revient. Lui redonner la rentrée effacerait la frontière d'un
  // remplacement passé, et rouvrirait ce que la clause tenait fermé.
  it('la paire qu’on tenait déjà garde sa date', () => {
    const m = preparer({
      voulues: [voulue('maths', 'mp1')],
      detenues: [{ id: 'a1', personneId: 'nouveau', matiereId: 'maths', classeId: 'mp1' }],
      siennes: [{ matiereId: 'maths', classeId: 'mp1', depuis: '2025-11-20' }]
    });

    expect(m.aRetirer).toEqual([]);
    expect(m.aPoser[0].depuis).toBe('2025-11-20');
  });

  it('mais la direction peut la corriger', () => {
    const m = preparer({
      voulues: [voulue('maths', 'mp1', { depuis: '2026-02-01' })],
      siennes: [{ matiereId: 'maths', classeId: 'mp1', depuis: '2025-11-20' }]
    });

    expect(m.aPoser[0].depuis).toBe('2026-02-01');
  });
});

describe('la clause voyage avec la charge', () => {
  it('elle est fermée quand rien ne la demande', () => {
    expect(preparer({ voulues: [voulue('maths', 'mp1')] }).aPoser[0].notesAnterieures).toBe(false);
  });

  it('elle s’ouvre quand la direction la donne', () => {
    const m = preparer({ voulues: [voulue('maths', 'mp1', { notesAnterieures: true })] });
    expect(m.aPoser[0].notesAnterieures).toBe(true);
  });
});

describe('les bornes de l’année', () => {
  it('la rentrée et la fermeture se lisent de l’année', () => {
    expect(rentree(ANNEE)).toBe('2026-09-01');
    expect(fermeture(ANNEE)).toBe('2027-08-31');
  });

  it('une prise de charge dans l’année passe', () => {
    expect(depuisDansLAnnee('2026-09-01', ANNEE)).toBe(true);
    expect(depuisDansLAnnee('2027-08-31', ANNEE)).toBe(true);
  });

  // Hors de l'année, la frontière qu'ouvre la clause tomberait nulle part.
  it('une prise de charge hors de l’année ne passe pas', () => {
    expect(depuisDansLAnnee('2026-08-31', ANNEE)).toBe(false);
    expect(depuisDansLAnnee('2027-09-01', ANNEE)).toBe(false);
  });
});

describe('plusieurs transferts dans un même geste', () => {
  it('deux classes prises à deux professeurs sortent d’un bloc', () => {
    const m = preparer({
      voulues: [voulue('maths', 'mp1'), voulue('maths', 'mp2')],
      detenues: [
        { id: 'a1', personneId: 'sortant1', matiereId: 'maths', classeId: 'mp1' },
        { id: 'a2', personneId: 'sortant2', matiereId: 'maths', classeId: 'mp2' }
      ]
    });

    expect(m.aRetirer).toEqual(['a1', 'a2']);
    expect(m.reprises.map((r) => r.sortantId)).toEqual(['sortant1', 'sortant2']);
    expect(m.aPoser).toHaveLength(2);
  });
});
