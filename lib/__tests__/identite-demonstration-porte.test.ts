import { describe, expect, it, vi } from 'vitest';

// 0.22.3 : les comptes de démonstration n'entrent que par *Voir comme*,
// depuis un superStaff ou un admin. La règle se tient là où toute session
// et tout moyen d'entrée naissent.

vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
vi.mock('@/lib/sis/configuration', () => ({ lireLaConfiguration: async () => ({ fuseau: 'UTC' }) }));

const { compteAdmis, sessionAdmise } = await import('@/lib/identite/voir-comme');

const COMPTES: Record<string, { email: string; role: string | null }> = {
  demo: { email: 'demo.scolarite@mpstar.ma', role: 'staff' },
  demoEleve: { email: 'Demo.Eleve@mpstar.ma', role: 'eleve' },
  direction: { email: 'direction@mpstar.ma', role: 'superStaff' },
  sisadmin: { email: 'sisadmin@mpstar.ma', role: 'admin' },
  scolarite: { email: 'scolarite@mpstar.ma', role: 'staff' },
  eleve: { email: 'eleve@mpstar.ma', role: 'eleve' }
};
const lire = async (id: string) => COMPTES[id] ?? null;

describe('la porte des comptes de démonstration', () => {
  it('une session ouverte à son nom, sans regard, se refuse', async () => {
    expect(await sessionAdmise({ userId: 'demo' }, lire)).toBe(false);
    expect(await sessionAdmise({ userId: 'demoEleve', impersonatedBy: null }, lire)).toBe(false);
  });

  it('Voir comme, depuis la direction ou l’admin, passe', async () => {
    expect(await sessionAdmise({ userId: 'demo', impersonatedBy: 'direction' }, lire)).toBe(true);
    expect(await sessionAdmise({ userId: 'demoEleve', impersonatedBy: 'sisadmin' }, lire)).toBe(true);
  });

  it('un regard qui ne peut pas démontrer, ou qui vient d’un compte inconnu, se refuse', async () => {
    expect(await sessionAdmise({ userId: 'demo', impersonatedBy: 'scolarite' }, lire)).toBe(false);
    expect(await sessionAdmise({ userId: 'demo', impersonatedBy: 'eleve' }, lire)).toBe(false);
    expect(await sessionAdmise({ userId: 'demo', impersonatedBy: 'personne' }, lire)).toBe(false);
  });

  it('une démonstration ne regarde pas une autre démonstration', async () => {
    expect(await sessionAdmise({ userId: 'demoEleve', impersonatedBy: 'demo' }, lire)).toBe(false);
  });

  it('les comptes réels ne sont pas concernés', async () => {
    expect(await sessionAdmise({ userId: 'eleve' }, lire)).toBe(true);
    expect(await sessionAdmise({ userId: 'scolarite', impersonatedBy: 'sisadmin' }, lire)).toBe(true);
  });

  it('aucun moyen d’entrer ne s’attache à un compte de démonstration', async () => {
    expect(await compteAdmis({ userId: 'demo' }, lire)).toBe(false);
    expect(await compteAdmis({ userId: 'demoEleve' }, lire)).toBe(false);
    expect(await compteAdmis({ userId: 'scolarite' }, lire)).toBe(true);
  });
});
