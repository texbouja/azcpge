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

  it('le professeur voit ses cours et son cahier de textes, puis ses espaces communs', () => {
    const cours = [c('2026-2027', 'MP1', 'MP', 'Maths'), c('2026-2027', 'MP2', 'MP', 'Maths')];
    const donnees: DonneesLms = { ...base, annees: ['2026-2027'], publier: true, cours, espaces: espacesDuProfesseur(cours) };
    const s = monterLaBarre(donnees, '2026-2027', libelles);
    expect(s.map((x) => x.titre)).toEqual(['Mes cours', 'Espaces communs']);
    expect(s[0].entrees.map((e) => e.libelle)).toEqual(['MP1 · Maths', 'MP2 · Maths', 'Cahier de textes']);
    expect(s[0].entrees[2].href).toBe('/lms/cahier');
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

describe('la démonstration (0.16)', () => {
  const cours = (demonstration: boolean) => ({ annee: '2026-2027', classeId: 'k', classe: 'DÉMO', niveau: 'MP', matiereId: 'm', matiere: 'Maths', rang: 1, demonstration });

  it('un cours de démonstration n’ouvre aucun espace commun du centre', () => {
    expect(espacesDuProfesseur([cours(true)])).toEqual([]);
  });

  it('un vrai cours garde les siens', () => {
    expect(espacesDuProfesseur([cours(false)]).map((e) => e.id)).toContain('profs');
  });
});
