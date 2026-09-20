import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type TableauDesLiens,
  etendueDuLien,
  etendueLaPlusLarge
} from '@/lib/sis/liens';
import {
  etendueSurLaClasse,
  etendueSurLesNotes,
  liensDesCharges,
  type Portee
} from '@/lib/sis/portee';

// Le tableau des liens est le jumeau du tableau des droits : celui-là dit ce
// qu'un rôle peut faire, celui-ci sur qui il le fait. Tout l'intérêt est qu'il
// se **lise** — d'où une épreuve qui lit la migration elle-même, et non une
// copie des lignes faite ici : deux listes finissent toujours par diverger.

const MIGRATION = join(process.cwd(), 'db/migrations/0022-ce-qu-un-lien-ouvre-se-declare.sql');

/** Les lignes telles que la migration les pose. */
function tableauPose(): TableauDesLiens {
  const sql = readFileSync(MIGRATION, 'utf8');
  const bloc = sql.slice(sql.indexOf('INSERT INTO rbac_liens'));

  return [...bloc.matchAll(/\('(\w+)',\s*'(\w+)',\s*'(\w+)',\s*'(\w+)'\)/g)].map((m) => ({
    lien: m[1] as TableauDesLiens[number]['lien'],
    ecran: m[2],
    action: m[3],
    etendue: m[4] as TableauDesLiens[number]['etendue']
  }));
}

const portee = (p: Partial<Portee> = {}): Portee => ({
  personneId: 'p1',
  toutes: false,
  enseigne: false,
  classes: [{ id: 'mp1', nom: 'MP1' }],
  liens: [{ classeId: 'mp1', nature: 'etudie', depuis: null }],
  ...p
});

describe('le tableau posé dit ce que le plan a tranché', () => {
  const tableau = tableauPose();

  it('il tient en une dizaine de lignes — ce sont les natures qui s’y déclarent, pas les classes', () => {
    expect(tableau.length).toBeGreaterThanOrEqual(8);
    expect(tableau.length).toBeLessThanOrEqual(14);
  });

  it('qui enseigne voit toute la classe sur l’emploi du temps', () => {
    expect(etendueDuLien(tableau, 'enseigne', 'edt', 'consulter')).toBe('classe');
  });

  it('qui étudie voit l’emploi du temps de sa classe, mais ses absences à lui', () => {
    expect(etendueDuLien(tableau, 'etudie', 'edt', 'consulter')).toBe('classe');
    expect(etendueDuLien(tableau, 'etudie', 'absences', 'consulter')).toBe('soi');
  });

  it('aucun lien n’ouvre la justification — elle revient à la scolarité, qui tient sa charge et non un lien', () => {
    for (const lien of ['enseigne', 'enseigne_anterieur', 'etudie'] as const) {
      expect(etendueDuLien(tableau, lien, 'absences', 'justifier')).toBeNull();
    }
  });

  it('la clause du remplaçant n’ouvre que les notes, et rien d’autre', () => {
    const siennes = tableau.filter((l) => l.lien === 'enseigne_anterieur');
    expect(siennes.map((l) => l.ecran)).toEqual(['notes']);
  });
});

describe('l’absence de ligne vaut refus', () => {
  const tableau = tableauPose();

  it('un écran inconnu n’ouvre rien', () => {
    expect(etendueDuLien(tableau, 'enseigne', 'bulletins', 'consulter')).toBeNull();
  });

  it('une action inconnue n’ouvre rien', () => {
    expect(etendueDuLien(tableau, 'etudie', 'edt', 'ecrire')).toBeNull();
  });
});

describe('le cumul de liens prend le plus large', () => {
  const tableau = tableauPose();

  it('enseigner et étudier la même classe donne la classe', () => {
    expect(etendueLaPlusLarge(tableau, ['etudie', 'enseigne'], 'absences', 'consulter')).toBe('classe');
  });

  it('sans aucun lien, rien', () => {
    expect(etendueLaPlusLarge(tableau, [], 'absences', 'consulter')).toBeNull();
  });
});

describe('l’étendue se calcule classe par classe', () => {
  const tableau = tableauPose();

  // C'est le défaut que la règle 21 nomme : un droit « d'un seul bloc ». Un
  // professeur dont l'enfant étudie à côté n'a pas à y gagner ce que son
  // enseignement lui donne ailleurs.
  it('le professeur dont l’enfant étudie à côté ne voit pas la classe de l’enfant', () => {
    const lui = portee({
      enseigne: true,
      classes: [
        { id: 'mp1', nom: 'MP1' },
        { id: 'mp2', nom: 'MP2' }
      ],
      liens: [
        { classeId: 'mp1', nature: 'enseigne', depuis: '2026-09-01' },
        { classeId: 'mp2', nature: 'etudie', depuis: null }
      ]
    });

    expect(etendueSurLaClasse(tableau, lui, 'mp1', 'absences', 'consulter')).toBe('classe');
    expect(etendueSurLaClasse(tableau, lui, 'mp2', 'absences', 'consulter')).toBe('soi');
  });

  it('une classe hors portée n’ouvre rien', () => {
    expect(etendueSurLaClasse(tableau, portee(), 'mps', 'absences', 'consulter')).toBeNull();
  });

  it('qui tient le temps voit la classe entière sans qu’aucun lien l’y autorise', () => {
    const scolarite = portee({ toutes: true, classes: [], liens: [] });
    expect(etendueSurLaClasse(tableau, scolarite, 'mps', 'absences', 'consulter')).toBe('classe');
  });
});

describe('la clause fait naître un lien, elle n’en élargit pas un', () => {
  const tableau = tableauPose();

  it('sans clause, un seul lien — enseigner', () => {
    const liens = liensDesCharges([{ id: 'mp1', depuis: '2026-09-01', anterieures: false }], []);
    expect(liens.map((l) => l.nature)).toEqual(['enseigne']);
  });

  it('avec clause, deux liens sur la même classe', () => {
    const liens = liensDesCharges([{ id: 'mp1', depuis: '2026-01-12', anterieures: true }], []);
    expect(liens.map((l) => l.nature)).toEqual(['enseigne', 'enseigne_anterieur']);
  });

  // Ce que la clause ouvre, et rien de plus. Lui donner l'agenda « tant qu'on
  // y est » serait exactement le défaut que la règle 21 reproche à l'ancien
  // mécanisme : donner sans qu'on le demande.
  it('elle n’ouvre que les notes', () => {
    const liens = liensDesCharges([{ id: 'mp1', depuis: '2026-01-12', anterieures: true }], []);
    const portee: Portee = {
      personneId: 'p1',
      toutes: false,
      enseigne: true,
      classes: [{ id: 'mp1', nom: 'MP1' }],
      liens
    };

    expect(etendueSurLaClasse(tableau, portee, 'mp1', 'notes', 'consulter')).toBe('classe');
    expect(etendueSurLaClasse(tableau, portee, 'mp1', 'absences', 'justifier')).toBeNull();
  });

  it('deux matières dans la même classe : la plus ancienne prise de charge vaut', () => {
    const liens = liensDesCharges(
      [
        { id: 'mp1', depuis: '2026-01-12', anterieures: false },
        { id: 'mp1', depuis: '2026-09-01', anterieures: false }
      ],
      []
    );

    expect(liens).toHaveLength(1);
    expect(liens[0].depuis).toBe('2026-01-12');
  });

  it('la clause de l’une suffit à ouvrir la classe', () => {
    const liens = liensDesCharges(
      [
        { id: 'mp1', depuis: '2026-09-01', anterieures: false },
        { id: 'mp1', depuis: '2026-01-12', anterieures: true }
      ],
      []
    );

    expect(liens.map((l) => l.nature)).toEqual(['enseigne', 'enseigne_anterieur']);
  });

  it('une inscription n’a pas de prise de charge — on ne reprend pas une scolarité', () => {
    const liens = liensDesCharges([], ['mp2', 'mp2']);
    expect(liens).toEqual([{ classeId: 'mp2', nature: 'etudie', depuis: null }]);
  });
});

describe('un remplaçant ne voit pas d’office ce qui précède son arrivée', () => {
  const tableau = tableauPose();

  /** Arrivé le 12 janvier, sans clause. */
  const remplacant = (anterieures: boolean): Portee => ({
    personneId: 'p9',
    toutes: false,
    enseigne: true,
    classes: [{ id: 'mp1', nom: 'MP1' }],
    liens: liensDesCharges([{ id: 'mp1', depuis: '2027-01-12', anterieures }], [])
  });

  it('il voit les devoirs qui suivent sa prise de charge', () => {
    expect(etendueSurLesNotes(tableau, remplacant(false), 'mp1', '2027-01-12')).toBe('classe');
    expect(etendueSurLesNotes(tableau, remplacant(false), 'mp1', '2027-03-06')).toBe('classe');
  });

  // C'est tout ce que la frontière protège : sans elle, l'accès suivrait le
  // transfert rétroactivement.
  it('il ne voit pas ceux d’avant', () => {
    expect(etendueSurLesNotes(tableau, remplacant(false), 'mp1', '2026-09-12')).toBeNull();
    expect(etendueSurLesNotes(tableau, remplacant(false), 'mp1', '2027-01-11')).toBeNull();
  });

  it('la clause fait sauter la frontière, et c’est son seul effet', () => {
    expect(etendueSurLesNotes(tableau, remplacant(true), 'mp1', '2026-09-12')).toBe('classe');
  });

  it('qui tient le temps voit tout, quelle que soit la date', () => {
    const scolarite: Portee = { personneId: 'p1', toutes: true, enseigne: false, classes: [], liens: [] };
    expect(etendueSurLesNotes(tableau, scolarite, 'mp1', '2026-09-12')).toBe('classe');
  });

  it('un élève voit les siennes, sans frontière de date', () => {
    const eleve: Portee = {
      personneId: 'e1',
      toutes: false,
      enseigne: false,
      classes: [{ id: 'mp1', nom: 'MP1' }],
      liens: liensDesCharges([], ['mp1'])
    };

    expect(etendueSurLesNotes(tableau, eleve, 'mp1', '2026-09-12')).toBe('soi');
  });

  it('une classe qu’on ne tient pas n’ouvre rien, même après la date', () => {
    expect(etendueSurLesNotes(tableau, remplacant(true), 'mp2', '2027-03-06')).toBeNull();
  });
});
