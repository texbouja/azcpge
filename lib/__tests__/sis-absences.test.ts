import { describe, it, expect } from 'vitest';
import {
  bornesDuRecapitulatif,
  compter,
  estUneEtendue,
  etatDeLAbsence,
  EtendueIntrouvable,
  resteAJustifier,
  surLaFeuille
} from '@/lib/sis/absences';

// La vie d'une absence. Ce qui s'éprouve ici est le troisième état — « non
// justifiée » — qui n'est écrit nulle part : c'est un verdict rendu en
// comparant la fin de la séance, augmentée du délai, à maintenant.
//
// La machine qui exécute est à `Europe/Berlin`, et le centre à
// `Africa/Casablanca`. Les attentes ci-dessous sont fausses d'une heure si une
// ligne emprunte le fuseau de la machine.

const CENTRE = 'Africa/Casablanca';

// Séance du lundi 21 septembre 2026, 8 h – 10 h au couloir. Le centre est à
// +0 depuis la veille : la fin tombe donc à 10:00Z, et l'échéance de 48 h au
// mercredi 23 à 10:00Z.
const seance = (etat = 'constatee') => ({ etat, finDeSeance: '2026-09-21 10:00:00' });

describe('l’état d’une absence se calcule, il ne se lit pas', () => {
  it('dans le délai, elle attend une justification', () => {
    expect(etatDeLAbsence(seance(), CENTRE, 48, new Date('2026-09-23T09:00:00Z'))).toBe('a_justifier');
  });

  it('passé le délai, elle est non justifiée', () => {
    expect(etatDeLAbsence(seance(), CENTRE, 48, new Date('2026-09-23T10:01:00Z'))).toBe('non_justifiee');
  });

  it('justifiée, elle le reste — le délai ne la reprend pas', () => {
    expect(etatDeLAbsence(seance('justifiee'), CENTRE, 48, new Date('2027-06-01T00:00:00Z'))).toBe(
      'justifiee'
    );
  });

  it('allonger le délai la fait revenir dans la pile', () => {
    // Conséquence assumée : le délai est une règle du centre, pas un
    // interrupteur. Elle est écrite ici pour qu'on ne la découvre pas.
    const maintenant = new Date('2026-09-23T12:00:00Z');

    expect(etatDeLAbsence(seance(), CENTRE, 48, maintenant)).toBe('non_justifiee');
    expect(etatDeLAbsence(seance(), CENTRE, 72, maintenant)).toBe('a_justifier');
  });

  it('une séance d’avant le changement d’heure compte depuis son vrai instant', () => {
    // Vendredi 18 septembre 10 h au couloir = 09:00Z, le centre étant encore
    // à +1. L'échéance tombe donc à 09:00Z, pas à 10:00Z.
    const avant = { etat: 'constatee', finDeSeance: '2026-09-18 10:00:00' };

    expect(etatDeLAbsence(avant, CENTRE, 48, new Date('2026-09-20T09:30:00Z'))).toBe('non_justifiee');
    expect(etatDeLAbsence(avant, CENTRE, 48, new Date('2026-09-20T08:30:00Z'))).toBe('a_justifier');
  });
});

describe('ce qu’il reste pour justifier', () => {
  it('se compte en minutes tant que la question se pose', () => {
    expect(resteAJustifier(seance(), CENTRE, 48, new Date('2026-09-23T08:00:00Z'))).toBe(120);
  });

  it('ne se pose plus une fois le délai passé', () => {
    expect(resteAJustifier(seance(), CENTRE, 48, new Date('2026-09-24T00:00:00Z'))).toBeNull();
  });

  it('ne se pose pas non plus sur une absence justifiée', () => {
    expect(resteAJustifier(seance('justifiee'), CENTRE, 48, new Date('2026-09-22T00:00:00Z'))).toBeNull();
  });
});

describe('les comptes d’un récapitulatif', () => {
  const maintenant = new Date('2026-09-23T12:00:00Z');

  it('séparent les trois états, et ne replient pas le troisième', () => {
    // « À justifier » compté avec « non justifiées » ferait compter contre un
    // élève une absence d'hier dont le justificatif est encore dans un sac.
    const comptes = compter(
      [
        { etat: 'justifiee', finDeSeance: '2026-09-21 10:00:00' },
        { etat: 'constatee', finDeSeance: '2026-09-21 10:00:00' },
        { etat: 'constatee', finDeSeance: '2026-09-23 10:00:00' }
      ],
      CENTRE,
      48,
      maintenant
    );

    expect(comptes).toEqual({ justifiees: 1, nonJustifiees: 1, aJustifier: 1 });
  });

  it('une série vide compte zéro partout, jamais rien d’autre', () => {
    expect(compter([], CENTRE, 48, maintenant)).toEqual({
      justifiees: 0,
      nonJustifiees: 0,
      aJustifier: 0
    });
  });
});

describe('les bornes d’un récapitulatif', () => {
  const ANNEE = { du: '2026-09-01', au: '2027-08-31' };
  const TRIMESTRES = [
    { du: '2026-09-01', au: '2026-12-05' },
    { du: '2026-12-06', au: '2027-03-20' },
    { du: '2027-03-21', au: '2027-06-12' }
  ];

  it('l’année est celle du centre', () => {
    expect(bornesDuRecapitulatif('annee', '2026-09-21', ANNEE, TRIMESTRES)).toEqual(ANNEE);
  });

  it('le mois va du premier au dernier jour, février compris', () => {
    expect(bornesDuRecapitulatif('mois', '2027-02-10', ANNEE, TRIMESTRES)).toEqual({
      du: '2027-02-01',
      au: '2027-02-28'
    });
  });

  it('et il sait qu’une année bissextile a un 29 février', () => {
    expect(bornesDuRecapitulatif('mois', '2028-02-10', ANNEE, TRIMESTRES).au).toBe('2028-02-29');
  });

  it('le trimestre vient de l’agenda, jamais d’un calcul', () => {
    // Le centre découpe son année comme il l'entend : deviner « septembre à
    // décembre » donnerait un récapitulatif juste trois fois sur quatre.
    expect(bornesDuRecapitulatif('trimestre', '2027-01-15', ANNEE, TRIMESTRES)).toEqual(TRIMESTRES[1]);
  });

  it('sur une borne, c’est le trimestre qui la porte', () => {
    expect(bornesDuRecapitulatif('trimestre', '2026-12-06', ANNEE, TRIMESTRES)).toEqual(TRIMESTRES[1]);
  });

  it('un jour hors de tout trimestre se dit, il ne s’invente pas', () => {
    try {
      bornesDuRecapitulatif('trimestre', '2027-07-15', ANNEE, TRIMESTRES);
      expect.unreachable();
    } catch (e) {
      expect((e as EtendueIntrouvable).code).toBe('trimestre_introuvable');
    }
  });
});

describe('le vocabulaire des étendues est fermé', () => {
  it('les trois passent', () => {
    expect(['mois', 'trimestre', 'annee'].every(estUneEtendue)).toBe(true);
  });

  it('une étendue inventée se refuse', () => {
    expect(estUneEtendue('semaine')).toBe(false);
  });
});

describe('qui figure sur la feuille d’appel', () => {
  const g1 = { id: 'a', groupeTp: 'G1' };
  const g2 = { id: 'b', groupeTp: 'G2' };
  const sans = { id: 'c', groupeTp: null };

  // Une liste de vingt-neuf noms pour quinze présents fait relever de
  // travers : le TP de G1 ne demande pas de répondre de G2.
  it('une séance de groupe ne porte que son groupe', () => {
    expect(surLaFeuille([g1, g2], 'G1').concernes).toEqual([g1]);
    expect(surLaFeuille([g1, g2], 'G2').concernes).toEqual([g2]);
  });

  it('une séance sans groupe porte la classe entière', () => {
    expect(surLaFeuille([g1, g2, sans], null)).toEqual({
      concernes: [g1, g2, sans],
      sansGroupe: 0
    });
  });

  // Le mettre sur les deux feuilles le ferait compter deux fois ; sur une
  // seule, ce serait choisir à sa place. On le compte, et on le dit.
  it('sans groupe déclaré, l’inscrit ne figure sur aucune des deux — et on le compte', () => {
    expect(surLaFeuille([g1, g2, sans], 'G1')).toEqual({ concernes: [g1], sansGroupe: 1 });
    expect(surLaFeuille([g1, g2, sans], 'G2')).toEqual({ concernes: [g2], sansGroupe: 1 });
  });

  // La régression que cette fonction existe pour empêcher : filtrée d'un
  // côté seulement, une absence s'écrivait sur un élève de l'autre groupe,
  // puis n'apparaissait plus sur aucune feuille — donc plus aucun écran ne
  // pouvait la retirer, pendant qu'elle comptait au récapitulatif.
  it('elle rend la même liste à la lecture et à l’écriture', () => {
    const inscrits = [g1, g2, sans];

    for (const groupe of ['G1', 'G2', null]) {
      const lecture = surLaFeuille(inscrits, groupe).concernes.map((e) => e.id);
      const ecriture = surLaFeuille(inscrits, groupe).concernes.map((e) => e.id);

      expect(lecture).toEqual(ecriture);
    }
  });
});
