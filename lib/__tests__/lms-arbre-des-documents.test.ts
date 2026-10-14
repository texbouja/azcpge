import { describe, expect, it } from 'vitest';
import { aDeplier, arbre, dossierDe, gesteDeLaTouche, lignesVisibles, parentDe, type DocumentDuFil } from '@/lib/lms/arbre-des-documents';

/** L'arbre des documents (0.32.10). */
const docs: DocumentDuFil[] = [
  { id: 'c10', nom: 'Chapitre 10.md', chemin: 'Contenu/Cours' },
  { id: 'c2', nom: 'Chapitre 2.md', chemin: 'Contenu/Cours' },
  { id: 'c1', nom: 'chapitre 1.md', chemin: 'Contenu/Cours' },
  { id: 'r', nom: 'Racine.md', chemin: '' },
  { id: 'b', nom: 'Séries.md', chemin: 'Contenu/Banque' },
  { id: 'p', nom: 'Chimie.md', chemin: 'Partagés/lms/Programmes/MP' },
  { id: 'c2', nom: 'Chapitre 2.md', chemin: 'Contenu/Cours' }
];
const racine = arbre(docs);

describe('arbre', () => {
  it('range par dossier, dans l’ordre du serveur : numérique, sans casse', () => {
    const cours = dossierDe(racine, 'Contenu/Cours')!;
    expect(cours.documents.map((d) => d.id)).toEqual(['c1', 'c2', 'c10']);
    expect(racine.dossiers.map((d) => d.nom)).toEqual(['Contenu', 'Partagés']);
    expect(dossierDe(racine, 'Contenu')!.dossiers.map((d) => d.nom)).toEqual(['Banque', 'Cours']);
    expect(racine.documents.map((d) => d.id)).toEqual(['r']);
  });

  it('un document ne paraît qu’une fois', () => {
    expect(dossierDe(racine, 'Contenu/Cours')!.documents.filter((d) => d.id === 'c2')).toHaveLength(1);
  });
});

describe('dossierDe', () => {
  it('rend le dossier demandé, ou rien — jamais un autre', () => {
    expect(dossierDe(racine, '')).toBe(racine);
    expect(dossierDe(racine, 'Partagés/lms/Programmes')!.chemin).toBe('Partagés/lms/Programmes');
    expect(dossierDe(racine, 'Contenu/Disparu')).toBeNull();
  });
});

describe('aDeplier', () => {
  it('les dossiers entre l’ancre et le document', () => {
    expect([...aDeplier('Partagés/lms/Programmes/MP', '')]).toEqual(['Partagés/lms/Programmes/MP', 'Partagés/lms/Programmes', 'Partagés/lms', 'Partagés']);
    expect([...aDeplier('Contenu/Cours', 'Contenu')]).toEqual(['Contenu/Cours']);
    expect(aDeplier('Contenu', 'Contenu').size).toBe(0);
  });

  it('rien hors de l’ancre — `Contenu2` n’est pas sous `Contenu`', () => {
    expect(aDeplier('Contenu2/Cours', 'Contenu').size).toBe(0);
  });

  it('parentDe', () => {
    expect(parentDe('a/b/c')).toBe('a/b');
    expect(parentDe('a')).toBe('');
  });
});

describe('lignesVisibles et le clavier', () => {
  const contenu = dossierDe(racine, 'Contenu')!;
  const fermees = lignesVisibles(contenu, new Set());
  const ouvertes = lignesVisibles(contenu, new Set(['Contenu/Cours']));

  it('les dossiers, puis les documents ; un dossier déplié montre les siens', () => {
    expect(fermees.map((l) => l.nom)).toEqual(['Banque', 'Cours']);
    expect(ouvertes.map((l) => `${l.niveau}:${l.nom}`)).toEqual(['1:Banque', '1:Cours', '2:chapitre 1.md', '2:Chapitre 2.md', '2:Chapitre 10.md']);
  });

  it('↑ ↓ Début Fin', () => {
    expect(gesteDeLaTouche(ouvertes, 0, 'ArrowDown')).toEqual({ genre: 'aller', index: 1 });
    expect(gesteDeLaTouche(ouvertes, 4, 'ArrowDown')).toBeNull();
    expect(gesteDeLaTouche(ouvertes, 0, 'ArrowUp')).toBeNull();
    expect(gesteDeLaTouche(ouvertes, 2, 'End')).toEqual({ genre: 'aller', index: 4 });
    expect(gesteDeLaTouche(ouvertes, 3, 'Home')).toEqual({ genre: 'aller', index: 0 });
  });

  it('→ déplie, puis entre ; ← replie, ou remonte au dossier', () => {
    expect(gesteDeLaTouche(fermees, 1, 'ArrowRight')).toEqual({ genre: 'basculer', chemin: 'Contenu/Cours' });
    expect(gesteDeLaTouche(ouvertes, 1, 'ArrowRight')).toEqual({ genre: 'aller', index: 2 });
    expect(gesteDeLaTouche(ouvertes, 1, 'ArrowLeft')).toEqual({ genre: 'basculer', chemin: 'Contenu/Cours' });
    expect(gesteDeLaTouche(ouvertes, 3, 'ArrowLeft')).toEqual({ genre: 'aller', index: 1 });
    expect(gesteDeLaTouche(ouvertes, 0, 'ArrowLeft')).toBeNull();
    expect(gesteDeLaTouche(ouvertes, 2, 'ArrowRight')).toBeNull();
  });

  it('Entrée ouvre un document, bascule un dossier', () => {
    expect(gesteDeLaTouche(ouvertes, 4, 'Enter')).toEqual({ genre: 'ouvrir', id: 'c10' });
    expect(gesteDeLaTouche(ouvertes, 0, ' ')).toEqual({ genre: 'basculer', chemin: 'Contenu/Banque' });
  });

  it('une liste vide ne fait rien ; un index perdu revient en tête', () => {
    expect(gesteDeLaTouche([], 0, 'ArrowDown')).toBeNull();
    expect(gesteDeLaTouche(ouvertes, 9, 'ArrowDown')).toEqual({ genre: 'aller', index: 0 });
  });
});
