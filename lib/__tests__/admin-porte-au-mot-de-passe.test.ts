import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// B1 (0.15.2) : sous l'identité du socle, le mot de passe partagé n'ouvre plus
// le tableau de bord, même s'il est posé.
describe('isAdminEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const avecUnMotDePasse = async (identite: string | undefined) => {
    const dossier = mkdtempSync(join(tmpdir(), 'porte-'));
    writeFileSync(join(dossier, 'admin.json'), JSON.stringify({ passwordHash: 'scrypt:aa:bb', version: 1 }));
    vi.stubEnv('ADMIN_CONFIG_DIR', dossier);
    vi.stubEnv('ADMIN_PASSWORD', '');
    if (identite) vi.stubEnv('IDENTITE', identite);
    const m = await import('@/lib/admin/password');
    await m.initAdminPassword();
    return m.isAdminEnabled();
  };

  it('le mot de passe posé ouvre la porte hors de l’identité du socle', async () => {
    expect(await avecUnMotDePasse(undefined)).toBe(true);
  });

  it('sous l’identité du socle, la porte reste fermée', async () => {
    expect(await avecUnMotDePasse('socle')).toBe(false);
  });
});
