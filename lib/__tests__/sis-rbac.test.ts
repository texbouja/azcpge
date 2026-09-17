import { describe, it, expect, vi, beforeEach } from 'vitest';

// Le RBAC d'écran, côté repli : la table est (rôle × écran × action × accès),
// et c'est cette forme-là que la session doit rendre. Un repli par écran
// ferait d'un `superStaff` qui consulte ET écrit un seul verdict « écriture »,
// et le garde d'écriture du lot 4 n'aurait plus rien à interroger.
//
// Pas de base ici : ce fichier éprouve le pliage, pas le SQL.

interface Ligne {
  role: string;
  ecran: string;
  action: string;
  acces: string;
}

const etat = { lignes: [] as Ligne[] };

vi.mock('@/db/client', () => ({
  baseSis: () => ({
    select: () => ({ from: () => ({ where: async () => etat.lignes }) }),
    selectDistinct: () => ({
      from: async () => [...new Set(etat.lignes.map((l) => l.role))].map((role) => ({ role }))
    })
  })
}));

const { ecransPourRoles, accesA, peutEcrire, rolesConnus } = await import('@/lib/sis/rbac');

describe('RBAC d’écran — le pliage garde l’action', () => {
  beforeEach(() => {
    etat.lignes = [];
  });

  it('garde chaque action de chaque écran', async () => {
    etat.lignes = [
      { role: 'superStaff', ecran: 'inscriptions', action: 'consulter', acces: 'lecture' },
      { role: 'superStaff', ecran: 'inscriptions', action: 'ecrire', acces: 'ecriture' }
    ];

    expect(await ecransPourRoles(['superStaff'])).toEqual({
      inscriptions: { consulter: 'lecture', ecrire: 'ecriture' }
    });
  });

  it('prend le plus large du cumul, action par action', async () => {
    // Un compte qui porte deux rôles : l'écriture d'un rôle ne doit pas être
    // rabotée par la lecture de l'autre, ni l'inverse.
    etat.lignes = [
      { role: 'staff', ecran: 'inscriptions', action: 'consulter', acces: 'lecture' },
      { role: 'admin', ecran: 'inscriptions', action: 'consulter', acces: 'ecriture' },
      { role: 'admin', ecran: 'inscriptions', action: 'ecrire', acces: 'ecriture' }
    ];

    expect(await ecransPourRoles(['staff', 'admin'])).toEqual({
      inscriptions: { consulter: 'ecriture', ecrire: 'ecriture' }
    });
  });

  it('n’ouvre rien sur une ligne « aucun », et ne referme rien non plus', async () => {
    etat.lignes = [
      { role: 'eleve', ecran: 'import', action: 'consulter', acces: 'aucun' },
      { role: 'tutor', ecran: 'fiche', action: 'consulter', acces: 'lecture' },
      { role: 'eleve', ecran: 'fiche', action: 'consulter', acces: 'aucun' }
    ];

    const ecrans = await ecransPourRoles(['eleve', 'tutor']);

    expect(ecrans.import).toBeUndefined();
    expect(ecrans.fiche).toEqual({ consulter: 'lecture' });
  });

  it('ne demande rien à la base pour un compte sans rôle maison', async () => {
    etat.lignes = [{ role: 'admin', ecran: 'fiche', action: 'ecrire', acces: 'ecriture' }];

    expect(await ecransPourRoles([])).toEqual({});
  });

  it('rend le vocabulaire des rôles que la table connaît', async () => {
    etat.lignes = [
      { role: 'eleve', ecran: 'fiche', action: 'consulter', acces: 'lecture' },
      { role: 'admin', ecran: 'fiche', action: 'ecrire', acces: 'ecriture' }
    ];

    expect(await rolesConnus()).toEqual(new Set(['eleve', 'admin']));
  });
});

describe('RBAC d’écran — ce que les routes ont le droit de lire', () => {
  const ecrans = { inscriptions: { consulter: 'lecture', ecrire: 'ecriture' } } as const;

  it('rend l’accès d’une action nommée', () => {
    expect(accesA(ecrans, 'inscriptions', 'consulter')).toBe('lecture');
    expect(accesA(ecrans, 'inscriptions', 'ecrire')).toBe('ecriture');
  });

  it('refuse ce que la table ne nomme pas — liste blanche', () => {
    expect(accesA(ecrans, 'inscriptions', 'supprimer')).toBeUndefined();
    expect(accesA(ecrans, 'import', 'ecrire')).toBeUndefined();
    expect(peutEcrire(ecrans, 'import', 'ecrire')).toBe(false);
  });

  it('ne confond jamais la lecture avec l’écriture', () => {
    expect(peutEcrire(ecrans, 'inscriptions', 'consulter')).toBe(false);
    expect(peutEcrire(ecrans, 'inscriptions', 'ecrire')).toBe(true);
  });
});
