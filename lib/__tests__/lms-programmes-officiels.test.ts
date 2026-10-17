import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ficheDuProgramme, lesProgrammesOfficiels } from '@/lib/lms/programmes-officiels';

const md = (entete: string, titre = '# Programme de mathématiques — MP, MPI') => `---\n${entete}\n---\n\n${titre}\n\n## Comment lire ce document\n`;

describe('les programmes officiels (0.38)', () => {
  it('la fiche : filière du centre, classe, année, matière, titre, source, nom dans Files', () =>
    expect(ficheDuProgramme(md('id: mathematiques-mp-mpi\nfiliere: [MP, MPI]\nmatiere: mathematiques\nniveau: 2\nsource: "Annexe 1 — MESRI 2021"'))).toEqual({
      id: 'mathematiques-mp-mpi',
      filiere: 'MP',
      classe: 'MP',
      niveau: 2,
      matiereId: 'mathematiques',
      matiere: 'Mathématiques',
      titre: 'Programme de mathématiques — MP, MPI',
      source: 'Annexe 1 — MESRI 2021',
      nomDuFichier: 'Mathématiques — MP.md'
    }));
  it('un programme commun à plusieurs filières prend la classe du centre', () => {
    const f = ficheDuProgramme(md('id: inf-1\nfiliere: [MPSI, PCSI, PTSI]\nmatiere: informatique\nniveau: 1', '# Informatique'));
    expect(f).toMatchObject({ filiere: 'MP', classe: 'MPSI', niveau: 1, nomDuFichier: 'Informatique — MPSI.md' });
  });
  it('les sciences industrielles gardent leur identifiant du SIS', () =>
    expect(ficheDuProgramme(md('id: si-mp\nfiliere: [MP]\nmatiere: sciences industrielles\nniveau: 2'))).toMatchObject({ matiereId: 'sciences_de_l_ingenieur', matiere: "Sciences industrielles de l'ingénieur" }));
  it('hors des filières du centre, ou sans en-tête : pas de fiche', () => {
    expect(ficheDuProgramme(md('id: x\nfiliere: [PC]\nmatiere: physique\nniveau: 2'))).toBeNull();
    expect(ficheDuProgramme('# Sans en-tête')).toBeNull();
  });
  it('le corpus du dépôt : dix programmes de la filière MP, deux par matière', () => {
    const p = lesProgrammesOfficiels(join(process.cwd(), 'data', 'programmes'));
    expect(p).toHaveLength(10);
    expect(new Set(p.map((x) => x.fiche.filiere))).toEqual(new Set(['MP']));
    const parMatiere = new Map<string, number[]>();
    for (const x of p) parMatiere.set(x.fiche.matiere, [...(parMatiere.get(x.fiche.matiere) ?? []), x.fiche.niveau]);
    for (const niveaux of parMatiere.values()) expect(niveaux).toEqual([1, 2]);
  });
});

describe('la copie de Files, source (0.61)', () => {
  it('un programme corrigé dans Files remplace celui du dépôt ; son identifiant reste', async () => {
    const { avecLaCopie, lesProgrammesOfficiels } = await import('@/lib/lms/programmes-officiels');
    const ps = lesProgrammesOfficiels();
    const p = ps[0];
    const corrige = p.texte.replace(/^# .+$/m, '# Titre corrigé');
    const lu = avecLaCopie(ps, new Map([[p.fiche.id, corrige]]));
    expect(lu[0].fiche.titre).toBe('Titre corrigé');
    expect(lu[0].fiche.id).toBe(p.fiche.id);
    expect(lu[0].texte).toBe(corrige);
    expect(lu.slice(1)).toEqual(ps.slice(1));
  });
});
