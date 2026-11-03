import { describe, expect, it } from 'vitest';
import { candidatsDuCentre, racinesHautes } from '@/lib/files/drive-du-centre';

const DOSSIERS = [
  { cle: 'racine:Programmes', noeud: 'p' },
  { cle: 'racine:Temoignages', noeud: 't' },
  { cle: 'racine:professeurs', noeud: 'profs' },
  { cle: 'professeur:sadik@centre', noeud: 's' },
  { cle: 'professeur:ali@centre', noeud: 'a' },
  { cle: 'espace:maths-mp', noeud: 'e' },
  { cle: 'tipe:eleve@centre:2026-2027', noeud: 'x' },
  { cle: 'porte:direction', noeud: 'd' },
  { cle: 'temoignage:2025/avant-propos', noeud: 'f' }
];

describe('candidatsDuCentre', () => {
  it('la bibliothèque, les espaces, les TIPE et son propre dossier ; rien d’autre', () => {
    expect(candidatsDuCentre(DOSSIERS, 'Sadik@centre').sort()).toEqual(['e', 'p', 's', 't', 'x']);
  });

  it('le dossier d’un collègue n’est pas candidat', () => {
    expect(candidatsDuCentre(DOSSIERS, 'eleve@centre')).not.toContain('a');
  });
});

describe('racinesHautes', () => {
  const tous = [
    { id: 'p', parentId: null },
    { id: 'p1', parentId: 'p' },
    { id: 'e', parentId: 'communs' },
    { id: 'communs', parentId: null }
  ];
  it('une racine sous une autre racine lue cède la place', () => {
    expect(racinesHautes([{ id: 'p', parentId: null }, { id: 'p1', parentId: 'p' }, { id: 'e', parentId: 'communs' }], tous)).toEqual(['p', 'e']);
  });
});
