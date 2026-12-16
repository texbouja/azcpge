import { describe, expect, it } from 'vitest';
import { cleDeGroupes, examinerLaMatiere, identifiantNeuf, type Matiere } from '@/lib/sis/matieres';
import { espacesDuProfesseur, type Cours } from '@/lib/lms/cours';

const centre: Matiere[] = [
  { id: 'mathematiques', nom: 'Mathématiques', nomCourt: 'Maths', cle: null },
  { id: 'physique', nom: 'Physique', nomCourt: 'Physique', cle: null },
  { id: 'culture_generale', nom: 'Culture générale', nomCourt: 'Culture G.', cle: 'Culture G' }
];

describe('examinerLaMatiere', () => {
  it('nettoie les espaces', () => {
    expect(examinerLaMatiere(centre, { nom: '  Sciences   industrielles ', nomCourt: ' SII ' })).toEqual({ ok: true, nom: 'Sciences industrielles', nomCourt: 'SII' });
  });

  it('refuse un nom ou un nom court déjà pris, sans égard à la casse', () => {
    expect(examinerLaMatiere(centre, { nom: 'physique', nomCourt: 'Phy' })).toEqual({ ok: false, refus: 'nom_pris' });
    expect(examinerLaMatiere(centre, { nom: 'Mécanique', nomCourt: 'maths' })).toEqual({ ok: false, refus: 'nom_court_pris' });
  });

  it('laisse une matière garder ses propres noms', () => {
    expect(examinerLaMatiere(centre, { id: 'physique', nom: 'Physique', nomCourt: 'Phys.' }).ok).toBe(true);
  });

  it('refuse à une matière neuve la clé de groupes d’une autre', () => {
    expect(examinerLaMatiere(centre, { nom: 'Culture gé', nomCourt: 'culture-g' })).toEqual({ ok: false, refus: 'cle_prise' });
  });

  it('refuse le vide et le trop long', () => {
    expect(examinerLaMatiere(centre, { nom: ' ', nomCourt: 'X' })).toEqual({ ok: false, refus: 'nom_vide' });
    expect(examinerLaMatiere(centre, { nom: 'Chimie', nomCourt: '…' })).toEqual({ ok: false, refus: 'nom_court_vide' });
    expect(examinerLaMatiere(centre, { nom: 'Chimie', nomCourt: 'x'.repeat(17) })).toEqual({ ok: false, refus: 'nom_court_long' });
  });
});

describe('identifiantNeuf', () => {
  it('tire l’identifiant du nom, sans collision', () => {
    expect(identifiantNeuf(centre, "Sciences de l'ingénieur")).toBe('sciences_de_l_ingenieur');
    expect(identifiantNeuf(centre, 'Physique')).toBe('physique_2');
  });
});

describe('la clé de groupes survit au renommage', () => {
  it('se fige sur le nom court d’avant', () => {
    expect(cleDeGroupes({ cle: null, nomCourt: 'Maths' })).toBe('Maths');
    expect(cleDeGroupes({ cle: 'Maths', nomCourt: 'Math.' })).toBe('Maths');
  });

  it('nomme l’espace commun par la clé, l’affiche par le nom court', () => {
    const cours: Cours[] = [{ annee: '2026-2027', classeId: 'c', classe: 'MPSI 1', niveau: 'MPSI', matiereId: 'mathematiques', matiere: 'Math.', matiereCle: 'Maths', rang: 10 }];
    expect(espacesDuProfesseur(cours)[0]).toEqual({ id: 'maths-mpsi', matiere: 'Math.', niveau: 'MPSI' });
  });
});
