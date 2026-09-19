/**
 * **L'expansion d'une règle, éprouvée — y compris contre le réel.**
 *
 * Une règle mal engendrée ne se voit pas : elle donne une séance de trop ou de
 * moins quelque part dans l'année, et le défaut se découvre à la feuille
 * d'appel vide d'un mardi de février. Les 133 règles reprises de mpstar
 * donnent un étalon que rien d'autre ne donne — elles sont livrées **avec**
 * leurs séances, donc on sait ce que l'expansion doit rendre.
 */
import { describe, it, expect } from 'vitest';
import {
  RecurrenceIncomprise,
  ecrireLaRecurrence,
  engendrerLesOccurrences,
  jourDecale,
  joursEcartes,
  lireLaRecurrence
} from '@/lib/sis/recurrence';

describe('la lecture d’une récurrence', () => {
  it('lit la forme que le centre emploie', () => {
    expect(lireLaRecurrence('FREQ=WEEKLY;BYDAY=TU;UNTIL=20270314')).toEqual({
      jour: 'TU',
      jusquAu: '2027-03-14'
    });
  });

  it('s’écrit et se relit à l’identique', () => {
    const rrule = ecrireLaRecurrence('TH', '2027-06-13');

    expect(rrule).toBe('FREQ=WEEKLY;BYDAY=TH;UNTIL=20270613');
    expect(lireLaRecurrence(rrule)).toEqual({ jour: 'TH', jusquAu: '2027-06-13' });
  });

  /**
   * Le refus est bruyant **par choix**. Une récurrence mensuelle acceptée puis
   * engendrée comme hebdomadaire donnerait quatre fois trop de séances, sans un
   * mot — alors qu'un refus nomme la règle fautive à l'écran de saisie.
   */
  it('refuse ce qu’elle n’engendre pas, plutôt que de deviner', () => {
    for (const rrule of [
      'FREQ=MONTHLY;BYDAY=TU;UNTIL=20270314',
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20270314',
      'FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270314',
      'FREQ=WEEKLY;BYDAY=TU',
      'n’importe quoi'
    ]) {
      expect(() => lireLaRecurrence(rrule), rrule).toThrow(RecurrenceIncomprise);
    }
  });

  /** Une `UNTIL` avec heure serait un instant : seule la date est lue. */
  it('ne retient que la date d’une borne qui porterait une heure', () => {
    expect(lireLaRecurrence('FREQ=WEEKLY;BYDAY=MO;UNTIL=20270613T235959Z').jusquAu).toBe(
      '2027-06-13'
    );
  });
});

describe('les jours écartés', () => {
  /** La colonne a été **remplie** en JSON par l'import, quoi qu'en dise son commentaire. */
  it('lit le tableau JSON que portent les 133 règles reprises', () => {
    expect([...joursEcartes('["2026-10-19", "2026-10-20"]')]).toEqual(['2026-10-19', '2026-10-20']);
  });

  it('lit aussi la liste séparée par des virgules', () => {
    expect([...joursEcartes('2026-10-19,2026-10-20')]).toEqual(['2026-10-19', '2026-10-20']);
  });

  it('n’écarte rien quand la colonne est vide ou illisible', () => {
    expect(joursEcartes(null).size).toBe(0);
    expect(joursEcartes('').size).toBe(0);
    expect(joursEcartes('[pas du json').size).toBe(0);
  });
});

describe('l’expansion d’une règle', () => {
  const regle = {
    debutLe: '2026-09-07',
    heureDebut: '08:00',
    heureFin: '10:00',
    rrule: 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20260929'
  };

  it('rend les heures murales, telles quelles', () => {
    expect(engendrerLesOccurrences(regle)[0]).toEqual({
      debut: '2026-09-08 08:00:00',
      fin: '2026-09-08 10:00:00'
    });
  });

  /**
   * `debutLe` est un lundi et la règle vise le mardi : la série commence le
   * lendemain, pas le jour même. Sans ce recalage la première séance tomberait
   * un lundi et l'appel l'attendrait un mardi.
   */
  it('recale sur le bon jour de semaine', () => {
    expect(engendrerLesOccurrences(regle).map((o) => o.debut.slice(0, 10))).toEqual([
      '2026-09-08',
      '2026-09-15',
      '2026-09-22',
      '2026-09-29'
    ]);
  });

  it('inclut la borne UNTIL, comme la RFC le veut', () => {
    const dernier = engendrerLesOccurrences(regle).at(-1);

    expect(dernier?.debut.slice(0, 10)).toBe('2026-09-29');
  });

  it('retire les jours écartés', () => {
    const avecVacances = { ...regle, exdates: '["2026-09-15", "2026-09-22"]' };

    expect(engendrerLesOccurrences(avecVacances).map((o) => o.debut.slice(0, 10))).toEqual([
      '2026-09-08',
      '2026-09-29'
    ]);
  });

  /**
   * **Le retour du Maroc au GMT, le 20 septembre 2026.** Une arithmétique faite
   * sur un `Date` local y perdrait ou gagnerait une heure : la séance du 22
   * sortirait à sept ou neuf heures. Ici elle sort à huit, parce qu'il n'y a
   * aucun instant dans le calcul.
   */
  it('traverse le changement d’heure sans décaler une séance', () => {
    const heures = engendrerLesOccurrences(regle).map((o) => o.debut.slice(11, 16));

    expect(new Set(heures)).toEqual(new Set(['08:00']));
  });

  it('rend une série vide quand la borne précède le début', () => {
    expect(
      engendrerLesOccurrences({ ...regle, rrule: 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20260901' })
    ).toEqual([]);
  });

  /** Une borne lointaine saisie par distraction ne remplit pas la table en silence. */
  it('refuse une série démesurée plutôt que de l’écrire', () => {
    expect(() =>
      engendrerLesOccurrences({ ...regle, rrule: 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20460101' })
    ).toThrow(RecurrenceIncomprise);
  });
});

describe('le décalage d’un jour', () => {
  it('franchit les mois, les années et un 29 février', () => {
    expect(jourDecale('2026-12-31', 1)).toBe('2027-01-01');
    expect(jourDecale('2024-02-28', 1)).toBe('2024-02-29');
    expect(jourDecale('2026-09-22', -7)).toBe('2026-09-15');
  });
});
