import { describe, expect, it } from 'vitest';

import { sansLExpediteur } from '@/lib/sis/courrier';

describe('personne ne s’avise soi-même (2 nov.)', () => {
  it('l’auteur destinataire de son avis le perd ; la classe en copie le garde', () => {
    expect(sansLExpediteur({ destinataire: 'Prof@mpstar.ma', copiesCachees: ['e1@mpstar.ma', 'e2@mpstar.ma'] }, 'prof@mpstar.ma')).toEqual({ copiesCachees: ['e1@mpstar.ma', 'e2@mpstar.ma'] });
  });
  it('l’auteur en copie cachée la quitte aussi', () => {
    expect(sansLExpediteur({ copiesCachees: ['prof@mpstar.ma', 'e1@mpstar.ma'] }, 'prof@mpstar.ma')).toEqual({ copiesCachees: ['e1@mpstar.ma'] });
  });
  it('un autre destinataire reste', () => {
    expect(sansLExpediteur({ destinataire: 'eleve@mpstar.ma' }, 'prof@mpstar.ma')).toEqual({ destinataire: 'eleve@mpstar.ma', copiesCachees: [] });
  });
  it('sans personne d’autre, rien ne reste', () => {
    expect(sansLExpediteur({ destinataire: 'prof@mpstar.ma', copiesCachees: [] }, 'prof@mpstar.ma')).toEqual({ copiesCachees: [] });
  });
});
