import { describe, expect, it } from 'vitest';
import { peutExporterLesNotes } from '@/lib/sis/export-des-notes';

/** **Qui exporte des notes** (27 nov. 2026) : qui tient le temps ; jamais un professeur. */
describe('peutExporterLesNotes', () => {
  it('la scolarité et la direction, qui écrivent l’emploi du temps', () => {
    expect(peutExporterLesNotes({ edt: { ecrire: 'ecriture' }, notes: { consulter: 'lecture' } })).toBe(true);
  });
  it('un professeur, qui lit les notes et l’emploi du temps : non', () => {
    expect(peutExporterLesNotes({ edt: { consulter: 'lecture' }, notes: { consulter: 'lecture', saisir: 'ecriture' } })).toBe(false);
    expect(peutExporterLesNotes(null)).toBe(false);
  });
});
