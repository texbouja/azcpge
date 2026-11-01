import { describe, it, expect } from 'vitest';
import { COMPORTEMENTS_PAR_DEFAUT, comportementsDe, descendEnSeances, libelleDeLaNature, type NatureDuTemps } from '@/lib/sis/natures';
import { remplaceLesSeances } from '@/lib/sis/temps-calcul';

const nature = (n: Partial<NatureDuTemps> & { id: string }): NatureDuTemps => ({ libelle: n.id, libelleAgenda: null, regle: false, periode: true, comportement: 'rien', intervenant: false, systeme: false, rang: 1, ...n });

describe('les natures du temps, réglées par la direction (0.03.10)', () => {
  it('les comportements d’origine sont ceux de la migration 0164', () => {
    expect([...COMPORTEMENTS_PAR_DEFAUT.interrompent].sort()).toEqual(['concentration', 'concours', 'vacance']);
    expect([...COMPORTEMENTS_PAR_DEFAUT.posent].sort()).toEqual(['atelier', 'conseil', 'devoir']);
  });

  it('une nature neuve qui interrompt s’ajoute aux périodes spéciales ; une qui pose remplace les séances', () => {
    const c = comportementsDe([nature({ id: 'n-1', comportement: 'interrompt' }), nature({ id: 'n-2', comportement: 'pose' })]);
    expect(c.interrompent.has('n-1')).toBe(true);
    expect(descendEnSeances('n-2', c)).toBe(true);
    expect(remplaceLesSeances({ type: 'n-2', etat: 'integree', remplace: true }, c)).toBe(true);
    expect(remplaceLesSeances({ type: 'n-1', etat: 'integree', remplace: true }, c)).toBe(false);
  });

  it('le libellé : celui de la table, de l’Agenda s’il diffère, sinon le mot d’origine', () => {
    const natures = [nature({ id: 'tipe', libelle: 'TIPE', libelleAgenda: 'Échéance TIPE' })];
    expect(libelleDeLaNature(natures, 'tipe')).toBe('TIPE');
    expect(libelleDeLaNature(natures, 'tipe', true)).toBe('Échéance TIPE');
    expect(libelleDeLaNature(null, 'devoir')).toBe('Devoir surveillé');
    expect(libelleDeLaNature(null, 'n-x')).toBe('n-x');
  });
});

describe('ce qui s’efface (0.03.10)', () => {
  it('une nature ajoutée a une clé n-… ; une nature d’origine non', async () => {
    const { estAjoutee } = await import('@/lib/sis/natures');
    expect(estAjoutee('n-1a2b3c4d')).toBe(true);
    for (const id of ['atelier', 'devoir', 'td', 'concours']) expect(estAjoutee(id)).toBe(false);
  });
});

describe('la nature qui remplace (Sadik, 1er nov.)', () => {
  it('écrase ce qui croise ses heures dès qu’elle est posée, sans Intégrer', async () => {
    const { comportementsDe } = await import('@/lib/sis/natures');
    const { occurrencesVoulues, remplaceLesSeances } = await import('@/lib/sis/temps-calcul');
    const c = comportementsDe([nature({ id: 'n-r', comportement: 'remplace' })]);
    const p = { type: 'n-r', etat: 'planifiee', remplace: true, debutLe: '2026-11-05', finLe: '2026-11-05', heureDebut: '18:00', heureFin: '20:00' };
    expect(remplaceLesSeances(p, c)).toBe(true);
    expect(remplaceLesSeances({ ...p, remplace: false }, c)).toBe(false);
    const regle = (heureDebut: string, heureFin: string) => ({ id: 'r', type: 'cours', matiereId: 'm', cohorteId: null, salle: null, debutLe: '2026-11-05', heureDebut, heureFin, rrule: 'FREQ=WEEKLY;BYDAY=TH;UNTIL=20261105', exdates: null, periodesSpeciales: false, intervenantId: null });
    expect(occurrencesVoulues(regle('08:00', '10:00') as never, [], [p] as never)).toHaveLength(1);
    expect(occurrencesVoulues(regle('18:00', '20:00') as never, [], [p] as never)).toHaveLength(0);
  });
});
