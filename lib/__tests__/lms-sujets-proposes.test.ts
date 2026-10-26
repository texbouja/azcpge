import { describe, expect, it } from 'vitest';
import { dossierDuSujet, lireLaProposition, sujetMd } from '@/lib/lms/sujets-proposes';
import { lireLaFiche } from '@/lib/lms/sujets';

/** **Les sujets proposés** (0.64.1) : le formulaire lu, le dossier, le `Sujet.md` publié. */
const FORMULAIRE = {
  matiere: 'Mathématiques',
  concours: 'X-ENS',
  filiere: 'MP',
  session: '2026',
  epreuve: 'Maths A',
  titre: 'Hausdorffien d’une matrice',
  resume: 'Le hausdorffien : « une » ligne,\net une autre.',
  chapitres: ['Réduction', 'Réduction', ''],
  document: 'n-md',
  pdfs: [{ noeud: 'n-1', nom: 'Énoncé.pdf' }, { noeud: 'n-2', nom: 'notes.txt' }]
};

describe('une proposition', () => {
  it('se lit : session en nombre, chapitres sans doublon, seuls les PDF', () => {
    const lu = lireLaProposition(FORMULAIRE);
    expect(lu.ok && lu.proposition).toMatchObject({ session: 2026, chapitres: ['Réduction'], pdfs: [{ noeud: 'n-1', nom: 'Énoncé.pdf' }] });
  });

  it('exige concours, épreuve, session, résumé, et un fichier', () => {
    const lu = lireLaProposition({ matiere: 'Mathématiques', session: '19', document: null, pdfs: [] });
    expect(!lu.ok && lu.champs).toEqual(['concours', 'epreuve', 'session', 'resume', 'fichiers']);
  });
});

describe('le sujet publié', () => {
  it('a son dossier, sans barre oblique', () => {
    expect(dossierDuSujet({ concours: 'CCMP', session: 2025, epreuve: 'Maths 1/2' })).toBe('CCMP 2025 — Maths 1-2');
  });

  it('écrit la fiche en tête, que la lecture des sujets relit telle quelle', () => {
    const lu = lireLaProposition(FORMULAIRE);
    if (!lu.ok) throw new Error('formulaire');
    const md = sujetMd(lu.proposition, 'auteur@mpstar.ma', '---\nconcours: Faux\n---\n\n## Partie A\n');
    const relue = lireLaFiche('d', 'mathematiques', md)!;
    expect(relue.fiche).toMatchObject({ concours: 'X-ENS', filiere: 'MP', session: 2026, epreuve: 'Maths A', titre: 'Hausdorffien d’une matrice', resume: 'Le hausdorffien : « une » ligne,\net une autre.', redacteur: 'auteur@mpstar.ma', chapitres: ['Réduction'] });
    expect(relue.corps).toBe('## Partie A');
  });
});
