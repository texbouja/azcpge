import { describe, expect, it } from 'vitest';
import { cibleDesQuiz, monterLaBarre, sectionDesQuiz, type DonneesLms } from '@/lib/lms/barre';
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

  it('les quiz ont leur section (0.68.1) : une entrée par cours, puis par activité vivante', () => {
    const cours = [c('2026-2027', 'MP2', 'MP', 'Maths'), c('2026-2027', 'MP2', 'MP', 'Physique'), c('2025-2026', 'MPSI1', 'MPSI', 'Maths')];
    const cohortes = [
      { id: 'k1', nom: 'Renforcement', annee: '2026-2027', finLe: '2026-12-20', quiz: true },
      { id: 'k2', nom: 'Finie', annee: '2026-2027', finLe: '2026-10-01', quiz: true },
      // Un DS, devoir sur table : sans la case, pas de rubrique (0.68.2).
      { id: 'k3', nom: 'DS', annee: '2026-2027', finLe: '2026-12-20', quiz: false },
    ];
    // Les cours ouverts par leur professeur (0.68.2) : la physique ne l'est pas pour le professeur.
    const quizCours = ['MP2-2026-2027|maths', 'MP2-2026-2027|physique'];
    const prof = sectionDesQuiz({ ...base, publier: true, cours, cohortes, aujourdhui: '2026-11-18', quizCours }, 'Quiz');
    expect(prof?.entrees.map((e) => [e.href, e.libelle])).toEqual([
      ['/lms/quiz/cours/MP2-2026-2027/maths', 'MP2 · Maths'],
      ['/lms/quiz/cours/MP2-2026-2027/physique', 'MP2 · Physique'],
      ['/lms/quiz/activite/k1', 'Renforcement'],
    ]);
    const eleve = sectionDesQuiz({ ...base, cours, cohortes, aujourdhui: '2026-11-18', quizCours }, 'Quiz');
    expect(eleve?.entrees.map((e) => e.libelle)).toEqual(['Maths', 'Physique', 'Renforcement']);
    // Un cours fermé n'a pas de rubrique ; rien d'ouvert, pas de section.
    expect(sectionDesQuiz({ ...base, cours, cohortes: [], aujourdhui: '2026-11-18', quizCours: ['MP2-2026-2027|maths'] }, 'Quiz')?.entrees.map((e) => e.libelle)).toEqual(['Maths']);
    expect(sectionDesQuiz({ ...base, cours, cohortes: [cohortes[2]], aujourdhui: '2026-11-18', quizCours: [] }, 'Quiz')).toBeNull();
    // La direction suit la règle commune (0.68.2) : les cours ouverts, nommés avec leur classe.
    expect(sectionDesQuiz({ ...base, tout: true, cours, quizCours: ['MP2-2026-2027|maths'] }, 'Quiz')?.entrees.map((e) => e.libelle)).toEqual(['MP2 · Maths']);
    expect(sectionDesQuiz({ ...base, tout: true, cours }, 'Quiz')).toBeNull();
    expect(sectionDesQuiz({ ...base, cours: [] }, 'Quiz')).toBeNull();
    // Ni Mes cours, ni la classe, ni Cours (la direction) n'ont plus d'entrée Quiz.
    expect(monterLaBarre({ ...base, publier: true, cours }, '2026-2027', libelles)[0].entrees.map((e) => e.libelle)).not.toContain('Quiz');
    expect(monterLaBarre({ ...base, tout: true, cours }, '2026-2027', libelles)[0].entrees.map((e) => e.libelle)).toEqual(['Publications', 'Cahiers de texte']);
  });

  it('l’adresse d’un écran de quiz dit son cours ou son activité', () => {
    expect(cibleDesQuiz('/lms/quiz/cours/c1/mathematiques')).toEqual({ classeId: 'c1', matiereId: 'mathematiques' });
    expect(cibleDesQuiz('/lms/quiz/activite/k1')).toEqual({ cohorteId: 'k1' });
    expect(cibleDesQuiz('/lms/quiz')).toBeNull();
    expect(cibleDesQuiz('/lms/cours/c1/mathematiques')).toBeNull();
  });
});
