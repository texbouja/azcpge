import { describe, expect, it } from 'vitest';
import { comparerLesPlanches, lireAvantPropos, lesMatieres, leRecueilDeLaMatiere, lesRecueils, lirePlanche, notesDesTemoignages } from '@/lib/lms/temoignages';
import { ANNEES } from '@/lib/__tests__/fixtures/temoignages';

/** **Les témoignages des oraux** (0.39) : le recueil de chaque session, tel que Files le porte (0.62). */
describe('le recueil, lu dans Files (0.62)', () => {
  const recueils = lesRecueils(ANNEES);

  it('un dossier par année, la plus récente en tête ; un dossier qui n’est pas une année ne compte pas', () => {
    expect(recueils.map((r) => r.annee)).toEqual(['2026', '2025']);
  });

  it("l'avant-propos, et chaque fichier qui a l'en-tête d'une planche ; son nœud est son identifiant", () => {
    const r = recueils[0];
    expect(r.avantPropos?.titre).toBe('Retour sur les oraux X–ENS 2026 — Filière MP');
    expect(r.avantPropos?.auteurs).toEqual(['ABOUSSIKINE Mouad']);
    expect(r.planches.map((p) => p.fiche.id)).toEqual(['n26x', 'n26l']);
    expect(recueils[1].avantPropos?.auteurs).toEqual(['Adam Bennaceur', 'Yassine Kamal']);
  });

  it('les matières, dans l’ordre de leurs noms', () => {
    expect(lesMatieres(recueils)).toEqual([
      { id: 'mathematiques', nom: 'Mathématiques' },
      { id: 'physique', nom: 'Physique' },
    ]);
  });

  it('une matière : les années qui en ont, et leurs planches, la plus récente d’abord', () => {
    const maths = leRecueilDeLaMatiere(recueils, 'mathematiques')!;
    expect(maths.annees.map((a) => a.annee)).toEqual(['2026', '2025']);
    expect(maths.planches.map((p) => p.fiche.id)).toEqual(['n26x', 'n26l', 'n4']);
    expect(leRecueilDeLaMatiere(recueils, 'physique')!.annees.map((a) => a.annee)).toEqual(['2025']);
    expect(leRecueilDeLaMatiere(recueils, 'chimie')).toBeNull();
  });
});

describe('une planche', () => {
  it("auteur : un nom, ou une liste de noms", () => {
    expect(lireAvantPropos('---\nauteur:\n  - A\n  - B\n---\nTexte', '2025').auteurs).toEqual(['A', 'B']);
    expect(lireAvantPropos('---\nauteur: A\n---\nTexte', '2025').auteurs).toEqual(['A']);
    expect(lireAvantPropos('Texte', '2025').auteurs).toEqual([]);
  });

  it('ses témoignages se comptent par leur encadré, et leur titre est la note', () => {
    expect(notesDesTemoignages('Énoncé.\n\n> [!temoignage]- 14/20\n> Bien.\n\n> [!temoignage]- 13,6/20\n')).toEqual(['14/20', '13,6/20']);
  });

  it('sans concours ni épreuve, elle n’est pas une planche', () => {
    expect(lirePlanche('x', '---\nnumero: 1\n---\nÉnoncé', '2026')).toBeNull();
  });

  it("l'X d'abord, puis les ENS ; l'épreuve, puis le numéro", () => {
    const f = (concours: string, epreuve: string, numero: number) => ({ id: '', annee: '2026', matiere: 'mathematiques', session: 2026, concours, epreuve, precision: null, numero, chapitres: [], notes: [] });
    const triees = [f('ENS', 'Maths L', 2), f('X', 'Maths X', 10), f('ENS', 'Maths L', 1), f('X', 'Maths X', 2)].sort(comparerLesPlanches);
    expect(triees.map((p) => `${p.epreuve} ${p.numero}`)).toEqual(['Maths X 2', 'Maths X 10', 'Maths L 1', 'Maths L 2']);
  });
});
