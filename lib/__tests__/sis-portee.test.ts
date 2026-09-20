import { describe, it, expect } from 'vitest';
import { dansLaPortee, type Portee } from '@/lib/sis/portee';

// La portée dit *ce qu'on voit*, là où le RBAC dit *quel écran s'ouvre*. Un
// professeur et un élève ont tous deux `edt: lecture` et n'ont rien à y lire
// de commun.
//
// `dansLaPortee` est le garde : tout ce qui accepte un identifiant de classe
// venu de l'écran passe par lui. Sans lui, un élève lirait l'emploi du temps
// d'à côté avec une requête à la main — un écran ne garde rien.

const portee = (p: Partial<Portee> = {}): Portee => ({
  personneId: 'p1',
  toutes: false,
  enseigne: false,
  classes: [{ id: 'mpsi1', nom: 'MPSI1' }],
  liens: [{ classeId: 'mpsi1', nature: 'etudie' as const, depuis: null }],
  ...p
});

describe('la portée borne ce qu’un compte peut demander', () => {
  it('sa classe passe', () => {
    expect(dansLaPortee(portee(), 'mpsi1')).toBe(true);
  });

  it('la classe d’à côté ne passe pas', () => {
    expect(dansLaPortee(portee(), 'mpsi2')).toBe(false);
  });

  it('qui tient le temps passe partout — c’est lui qui pose les grilles', () => {
    expect(dansLaPortee(portee({ toutes: true, classes: [] }), 'mpsi2')).toBe(true);
  });

  it('un professeur passe sur chacune de ses classes', () => {
    const prof = portee({
      enseigne: true,
      classes: [
        { id: 'mp1', nom: 'MP1' },
        { id: 'mp2', nom: 'MP2' }
      ]
    });

    expect(dansLaPortee(prof, 'mp1')).toBe(true);
    expect(dansLaPortee(prof, 'mp2')).toBe(true);
    expect(dansLaPortee(prof, 'mps')).toBe(false);
  });

  it('sans classe et sans pouvoir sur le temps, rien ne passe', () => {
    // Le cas d'un compte sans fiche : on refuse, on ne rend pas tout.
    expect(dansLaPortee(portee({ personneId: null, classes: [] }), 'mpsi1')).toBe(false);
  });

  it('une chaîne vide n’est pas un laissez-passer', () => {
    expect(dansLaPortee(portee(), '')).toBe(false);
  });
});
