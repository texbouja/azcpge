import { describe, it, expect } from 'vitest';
import {
  bornesDeLAnnee,
  comparer,
  dureeIso,
  evenementDeSeance,
  evenementsDEcheance,
  SeanceIntraduisible,
  titreDeSeance,
  uidDeSeance,
  type EvenementEnLigne,
  type SeanceAPousser
} from '@/lib/sis/calendrier';

// La traduction d'une séance en événement de calendrier. Ce qui s'éprouve ici
// est ce que les téléphones liront — et surtout ce qui ne doit jamais s'y
// glisser : un instant. L'heure du centre est murale d'un bout à l'autre.

const seance = (s: Partial<SeanceAPousser> = {}): SeanceAPousser => ({
  id: 's1',
  type: 'cours',
  debut: '2026-09-15 08:00:00',
  fin: '2026-09-15 10:00:00',
  salle: null,
  groupe: null,
  matiere: 'Mathématiques',
  libellePeriode: null,
  ...s
});

describe('l’heure reste murale jusque dans le calendrier', () => {
  it('le fuseau est explicitement nul, jamais absent', () => {
    const e = evenementDeSeance(seance());

    expect(e.timeZone).toBeNull();
    expect('timeZone' in e).toBe(true);
  });

  it('le début se recopie au caractère, sans décalage ni suffixe Z', () => {
    const e = evenementDeSeance(seance({ debut: '2027-03-30 14:30:00', fin: '2027-03-30 16:30:00' }));

    expect(e.start).toBe('2027-03-30T14:30:00');
    expect(e.start).not.toContain('Z');
    expect(e.start).not.toContain('+');
  });

  it('une séance du changement d’heure sort à l’heure qu’elle porte', () => {
    // Le Maroc quitte l'heure d'été le 20 sept. 2026 ; la machine qui pousse
    // peut être ailleurs. Une séance du 21 se lit « huit heures » quand même.
    const e = evenementDeSeance(seance({ debut: '2026-09-21 08:00:00', fin: '2026-09-21 10:00:00' }));

    expect(e.start).toBe('2026-09-21T08:00:00');
  });
});

describe('la durée se compte sur les chiffres de l’heure', () => {
  it('deux heures pleines', () => {
    expect(dureeIso('2026-09-15 08:00:00', '2026-09-15 10:00:00')).toBe('PT2H');
  });

  it('une heure et demie', () => {
    expect(dureeIso('2026-09-15 08:00:00', '2026-09-15 09:30:00')).toBe('PT1H30M');
  });

  it('moins d’une heure', () => {
    expect(dureeIso('2026-09-15 08:00:00', '2026-09-15 08:45:00')).toBe('PT45M');
  });

  it('une séance à cheval sur minuit se refuse en se nommant', () => {
    expect(() => dureeIso('2026-09-15 23:00:00', '2026-09-16 01:00:00')).toThrow(SeanceIntraduisible);

    try {
      dureeIso('2026-09-15 23:00:00', '2026-09-16 01:00:00');
    } catch (e) {
      expect((e as SeanceIntraduisible).code).toBe('seance_a_cheval');
    }
  });

  it('une fin qui précède son début se refuse', () => {
    try {
      dureeIso('2026-09-15 10:00:00', '2026-09-15 08:00:00');
      expect.unreachable();
    } catch (e) {
      expect((e as SeanceIntraduisible).code).toBe('heures_inversees');
    }
  });
});

describe('le titre dit ce qui a lieu, et pour qui', () => {
  it('un cours porte sa matière, sans mention de nature', () => {
    expect(titreDeSeance(seance())).toBe('Mathématiques');
  });

  it('un TD nomme sa nature, parce qu’elle distingue', () => {
    expect(titreDeSeance(seance({ type: 'td' }))).toBe('Mathématiques (TD)');
  });

  it('un groupe s’ajoute, parce qu’une demi-classe n’est pas concernée', () => {
    expect(titreDeSeance(seance({ type: 'tp', groupe: 'G1' }))).toBe('Mathématiques (TP) — G1');
  });

  it('une colle nomme son groupe et son colleur (0.22)', () => {
    expect(titreDeSeance(seance({ type: 'colle', groupe: 'G3', colleur: 'TAIBI' }))).toBe('Mathématiques (Colle) — G3 · TAIBI');
  });

  it('une séance descendue d’une période porte le libellé de la période', () => {
    expect(
      titreDeSeance(seance({ type: 'concours', matiere: null, libellePeriode: 'Concours blanc n°1' }))
    ).toBe('Concours blanc n°1');
  });

  it('une période sans libellé se dit au moins par sa nature', () => {
    // Le cas qui donnait une case vide : ni matière, ni nom. Mieux vaut
    // « Devoir surveillé » que rien du tout.
    expect(titreDeSeance(seance({ type: 'devoir', matiere: null, libellePeriode: null }))).toBe(
      'Devoir surveillé'
    );
  });

  it('la classe n’est jamais dans le titre — le calendrier est le sien', () => {
    expect(titreDeSeance(seance({ groupe: 'G2' }))).not.toContain('MPSI');
  });
});

describe('la salle voyage comme un lieu, pas comme un bout de titre', () => {
  it('une salle devient une localisation', () => {
    const e = evenementDeSeance(seance({ salle: 'B12' }));

    expect(e.locations).toEqual({ salle: { '@type': 'Location', name: 'B12' } });
    expect(e.title).not.toContain('B12');
  });

  it('sans salle, la localisation s’efface explicitement', () => {
    // `null` et non « absent » : sur une correction, l'absence laisserait
    // l'ancienne salle en place.
    expect(evenementDeSeance(seance()).locations).toBeNull();
  });
});

describe('l’identifiant d’une séance la suit dans le calendrier', () => {
  it('il se déduit de l’identifiant de la séance', () => {
    expect(uidDeSeance('abc')).toBe('azcpge-seance-abc');
  });

  it('deux poussées de la même séance donnent le même identifiant', () => {
    expect(evenementDeSeance(seance()).uid).toBe(evenementDeSeance(seance()).uid);
  });
});

const enLigne = (e: Partial<EvenementEnLigne> & { id: string }): EvenementEnLigne => ({
  uid: uidDeSeance('s1'),
  title: 'Mathématiques',
  start: '2026-09-15T08:00:00',
  duration: 'PT2H',
  locations: null,
  ...e
});

describe('l’écart entre le calendrier et l’emploi du temps', () => {
  it('une séance absente du calendrier se pose', () => {
    const ecart = comparer([], [seance()]);

    expect(ecart.aCreer).toHaveLength(1);
    expect(ecart.aCorriger).toHaveLength(0);
    expect(ecart.aRetirer).toHaveLength(0);
  });

  it('une séance inchangée ne se réécrit pas', () => {
    // Republier à l'identique fait sonner deux cents téléphones pour rien.
    const ecart = comparer([enLigne({ id: 'x' })], [seance()]);

    expect(ecart.aCreer).toHaveLength(0);
    expect(ecart.aCorriger).toHaveLength(0);
    expect(ecart.aRetirer).toHaveLength(0);
  });

  it('une heure qui bouge se corrige, elle ne se double pas', () => {
    const ecart = comparer(
      [enLigne({ id: 'x' })],
      [seance({ debut: '2026-09-15 10:00:00', fin: '2026-09-15 12:00:00' })]
    );

    expect(ecart.aCreer).toHaveLength(0);
    expect(ecart.aCorriger).toEqual([expect.objectContaining({ id: 'x' })]);
    expect(ecart.aCorriger[0].corps.start).toBe('2026-09-15T10:00:00');
  });

  it('une salle qui change suffit à corriger', () => {
    const ecart = comparer([enLigne({ id: 'x' })], [seance({ salle: 'B12' })]);

    expect(ecart.aCorriger).toHaveLength(1);
  });

  it('une salle qui disparaît suffit aussi', () => {
    const ecart = comparer(
      [enLigne({ id: 'x', locations: { salle: { name: 'B12' } } })],
      [seance({ salle: null })]
    );

    expect(ecart.aCorriger).toHaveLength(1);
    expect(ecart.aCorriger[0].corps.locations).toBeNull();
  });

  it('une séance retirée de l’emploi du temps quitte le calendrier', () => {
    const ecart = comparer([enLigne({ id: 'x' })], []);

    expect(ecart.aRetirer).toEqual(['x']);
  });

  it('ce que nous n’avons pas posé ne se détruit jamais', () => {
    // Un calendrier de groupe n'est pas à nous : un professeur peut y avoir
    // mis une réunion, et un ménage aveugle l'effacerait.
    const ecart = comparer(
      [enLigne({ id: 'x' }), { id: 'y', uid: 'reunion-de-rentree', title: 'Réunion' }],
      []
    );

    expect(ecart.aRetirer).toEqual(['x']);
  });

  it('un événement sans identifiant stable est ignoré, pas détruit', () => {
    const ecart = comparer([{ id: 'z', uid: null, title: 'Sans uid' }], []);

    expect(ecart.aRetirer).toHaveLength(0);
  });
});

describe('les bornes de l’année scolaire', () => {
  it('« 2026-2027 » va de septembre à août', () => {
    expect(bornesDeLAnnee('2026-2027')).toEqual({ du: '2026-09-01', au: '2027-08-31' });
  });

  it('une année qui ne se lit pas se refuse en se nommant', () => {
    try {
      bornesDeLAnnee('cette année');
      expect.unreachable();
    } catch (e) {
      expect((e as SeanceIntraduisible).code).toBe('annee_illisible');
    }
  });
});

describe('une échéance TIPE devient deux instants (0.90)', () => {
  const echeance = {
    id: 'p1',
    libelle: 'Étape 1',
    sorte: 'concours',
    debutLe: '2027-01-15',
    finLe: '2027-02-05',
    heureDebut: '09:00',
    heureFin: '14:00'
  };

  it('l’ouverture et la clôture, à leur heure murale, sans durée', () => {
    const [ouverture, cloture] = evenementsDEcheance(echeance).map(evenementDeSeance);
    expect(ouverture.start).toBe('2027-01-15T09:00:00');
    expect(cloture.start).toBe('2027-02-05T14:00:00');
    expect(ouverture.duration).toBe('PT0S');
    expect(ouverture.timeZone).toBeNull();
    expect(cloture.title).toBe('TIPE concours · Étape 1 — clôture');
  });

  it('celle du centre ne se dit pas du concours', () => {
    const [ouverture] = evenementsDEcheance({ ...echeance, sorte: 'centre' }).map(evenementDeSeance);
    expect(ouverture.title).toBe('TIPE · Étape 1 — ouverture');
  });

  it('une durée nulle relue autrement ne se réécrit pas', () => {
    const voulues = evenementsDEcheance(echeance);
    const enLigne: EvenementEnLigne[] = voulues.map((v, i) => {
      const e = evenementDeSeance(v);
      return { id: `e${i}`, uid: e.uid, title: e.title, start: e.start, duration: i ? null : 'PT0H', locations: null };
    });
    const ecart = comparer(enLigne, voulues);
    expect(ecart.aCorriger).toEqual([]);
    expect(ecart.aCreer).toEqual([]);
  });

  it('sa description voyage avec l’événement, et se corrige', () => {
    const avec = evenementsDEcheance({ ...echeance, description: '- MCOT\n- Titre' });
    const e = evenementDeSeance(avec[0]);
    expect(e.description).toBe('- MCOT\n- Titre');
    const enLigne: EvenementEnLigne[] = [{ id: 'x', uid: e.uid, title: e.title, start: e.start, duration: e.duration, locations: null, description: null }];
    expect(comparer(enLigne, [avec[0]]).aCorriger).toHaveLength(1);
  });

  it('une séance sans description ne se réécrit pas pour autant', () => {
    const s = seance();
    const e = evenementDeSeance(s);
    expect('description' in e).toBe(false);
    expect(comparer([{ id: 'x', uid: e.uid, title: e.title, start: e.start, duration: e.duration, locations: null, description: null }], [s]).aCorriger).toEqual([]);
  });
});
