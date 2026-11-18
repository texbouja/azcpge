import { describe, expect, it } from 'vitest';
import { monterLaBarre, type DonneesLms } from '@/lib/lms/barre';
import { espacesDuProfesseur, rangerLesCours, type Cours } from '@/lib/lms/cours';

const c = (annee: string, classe: string, niveau: string, matiere: string): Cours => ({
  annee,
  classeId: `${classe}-${annee}`,
  classe,
  niveau,
  matiereId: matiere.toLowerCase(),
  matiere,
  rang: 0
});

const libelles = { mesCours: 'Mes cours', cours: 'Cours', publications: 'Publications', cahiers: 'Cahiers de texte', cahier: 'Cahier de textes', espaces: 'Espaces communs', profs: 'Professeurs' };
const base = { anneeCourante: '2026-2027', annees: ['2026-2027', '2025-2026'], espaces: [], tout: false, publier: false };

describe('LMS — la barre latérale selon le rôle', () => {
  it('l’élève voit les matières de sa classe, puis son année passée repliée', () => {
    const donnees: DonneesLms = {
      ...base,
      cours: [c('2026-2027', 'MP2', 'MP', 'Maths'), c('2026-2027', 'MP2', 'MP', 'Physique'), c('2025-2026', 'MPSI1', 'MPSI', 'Maths')]
    };
    const s = monterLaBarre(donnees, '2026-2027', libelles);
    expect(s.map((x) => x.titre)).toEqual(['MP2', '2025-2026']);
    expect(s[0].entrees.map((e) => e.libelle)).toEqual(['Maths', 'Physique']);
    expect(s[1].repliee).toBe(true);
    expect(s[1].entrees[0].href).toBe('/lms/cours/MPSI1-2025-2026/maths');
  });

  it('le professeur voit ses cours, son cahier de textes et sa corbeille, puis ses espaces communs', () => {
    const cours = [c('2026-2027', 'MP1', 'MP', 'Maths'), c('2026-2027', 'MP2', 'MP', 'Maths')];
    const donnees: DonneesLms = { ...base, annees: ['2026-2027'], publier: true, cours, espaces: espacesDuProfesseur(cours) };
    const s = monterLaBarre(donnees, '2026-2027', libelles);
    expect(s.map((x) => x.titre)).toEqual(['Mes cours', 'Espaces communs']);
    expect(s[0].entrees.map((e) => e.libelle).slice(0, 3)).toEqual(['MP1 · Maths', 'MP2 · Maths', 'Cahier de textes']);
    expect(s[0].entrees[2].href).toBe('/lms/cahier');
    // La corbeille (0.42, lot 8), après le cahier.
    expect(s[0].entrees[3].href).toBe('/lms/corbeille');
    expect(s[1].entrees.map((e) => [e.href, e.libelle])).toEqual([
      ['/lms/espace/maths-mp', 'Maths · MP'],
      ['/lms/espace/profs', 'Professeurs']
    ]);
  });

  it('qui voit tout voit Cours : Publications et Cahiers de texte (0.26.1)', () => {
    const donnees: DonneesLms = {
      ...base,
      tout: true,
      cours: [c('2026-2027', 'MP1', 'MP', 'Maths'), c('2026-2027', 'MP1', 'MP', 'Physique'), c('2025-2026', 'MPSI1', 'MPSI', 'Maths')]
    };
    const s = monterLaBarre(donnees, '2026-2027', libelles);
    expect(s.map((x) => x.titre)).toEqual(['Cours']);
    expect(s[0].entrees).toEqual([
      { href: '/lms/publications', libelle: 'Publications' },
      { href: '/lms/cahiers', libelle: 'Cahiers de texte' }
    ]);
    expect(monterLaBarre(donnees, '2024-2025', libelles)).toEqual([]);
  });
});

describe('LMS — les cours rangés', () => {
  it('dédoublonne et met l’année la plus récente d’abord', () => {
    const r = rangerLesCours([c('2025-2026', 'MPSI1', 'MPSI', 'Maths'), c('2026-2027', 'MP1', 'MP', 'Maths'), c('2026-2027', 'MP1', 'MP', 'Maths')]);
    expect(r.map((x) => `${x.annee} ${x.classe}`)).toEqual(['2026-2027 MP1', '2025-2026 MPSI1']);
  });
});

describe('les espaces communs d’un professeur', () => {
  it('un cours ouvre l’espace de tous les professeurs', () => {
    const cours = { annee: '2026-2027', classeId: 'k', classe: 'MP1', niveau: 'MP', matiereId: 'm', matiere: 'Maths', rang: 1 };
    expect(espacesDuProfesseur([cours]).map((e) => e.id)).toContain('profs');
  });

  it('les quiz ont leur entrée (0.68.1) : professeur, élève, direction', () => {
    const avecQuiz = { ...libelles, quiz: 'Quiz' };
    const prof = monterLaBarre({ ...base, publier: true, cours: [c('2026-2027', 'MP2', 'MP', 'Maths')] }, '2026-2027', avecQuiz);
    expect(prof[0].entrees.map((e) => e.libelle)).toEqual(['MP2 · Maths', 'Quiz', 'Cahier de textes', '/lms/corbeille']);
    expect(prof[0].entrees[1].href).toBe('/lms/quiz');
    const eleve = monterLaBarre({ ...base, cours: [c('2026-2027', 'MP2', 'MP', 'Maths'), c('2026-2027', 'MP2', 'MP', 'Physique'), c('2025-2026', 'MPSI1', 'MPSI', 'Maths')] }, '2026-2027', avecQuiz);
    expect(eleve[0].entrees.map((e) => e.libelle)).toEqual(['Maths', 'Physique', 'Quiz']);
    expect(eleve[1].entrees.map((e) => e.libelle)).toEqual(['MPSI1 · Maths']);
    const direction = monterLaBarre({ ...base, tout: true, cours: [c('2026-2027', 'MP2', 'MP', 'Maths')] }, '2026-2027', avecQuiz);
    expect(direction[0].entrees.map((e) => e.libelle)).toEqual(['Publications', 'Quiz', 'Cahiers de texte']);
  });
});
