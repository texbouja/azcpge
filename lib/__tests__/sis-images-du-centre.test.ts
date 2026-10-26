import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { imagesDuCentre, remiseDesImages } from '@/lib/sis/typst';

describe('les images du centre (0.04.6)', () => {
  it('ne lit que les noms neutres, et passe une absente sans erreur', async () => {
    const d = mkdtempSync(join(tmpdir(), 'marque-'));
    writeFileSync(join(d, 'logo-gauche.svg'), '<svg/>');
    writeFileSync(join(d, 'filigrane.svg'), '<svg/>');
    writeFileSync(join(d, 'azbanner.svg'), '<svg/>');

    expect(Object.keys(await imagesDuCentre(d)).sort()).toEqual(['filigrane.svg', 'logo-gauche.svg']);
    expect(await imagesDuCentre(join(d, 'absent'))).toEqual({});
  });

  it('remet au paquet ce qui est posé, sous son nom neutre', () => {
    expect(remiseDesImages([])).toBe('');
    const remise = remiseDesImages(['logo-gauche.svg', 'logo-droite.svg']);
    expect(remise).toContain('#import "@local/azcpge:0.1.0": poser-les-images');
    expect(remise).toContain('#poser-les-images(logo-gauche: read("/logo-gauche.svg", encoding: none), logo-droite: read("/logo-droite.svg", encoding: none))');
  });
});
