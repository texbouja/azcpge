import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * **Aucun `@preview` ne se résout par le réseau** (typst/LISEZMOI.md). Un
 * paquet du catalogue n'entre qu'en passant par `scripts/paquets-typst.mjs`,
 * qui le recopie et l'inscrit au verrou : ce test refuse tout le reste.
 */
const RACINE = join(__dirname, '../..');
const PAQUETS = join(RACINE, 'typst/paquets');
const IMPORT = /@preview\/([a-z0-9][a-z0-9-]*):(\d+\.\d+\.\d+)/g;

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n);
    if (n === 'node_modules' || n === '__tests__') return [];
    return statSync(p).isDirectory() ? fichiers(p) : [p];
  });
}

const verrou = JSON.parse(readFileSync(join(PAQUETS, 'verrou.json'), 'utf8')) as Record<string, { sha256: string }>;
const recopies = existsSync(join(PAQUETS, 'preview'))
  ? readdirSync(join(PAQUETS, 'preview')).flatMap((nom) =>
      readdirSync(join(PAQUETS, 'preview', nom)).map((ver) => `preview/${nom}/${ver}`)
    )
  : [];

describe('paquets Typst', () => {
  it('le verrou et les paquets recopiés se répondent', () => {
    expect(recopies.sort()).toEqual(Object.keys(verrou).sort());
  });

  it('tout @preview cité dans le dépôt est recopié', () => {
    const sources = [
      ...fichiers(join(RACINE, 'lib')),
      ...fichiers(join(RACINE, 'app')),
      ...fichiers(PAQUETS),
    ].filter((f) => /\.(ts|tsx|typ)$/.test(f));
    const manquants = new Set<string>();
    for (const f of sources) {
      for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) {
        if (!verrou[`preview/${m[1]}/${m[2]}`]) manquants.add(`${m[1]}:${m[2]} (${f.slice(RACINE.length + 1)})`);
      }
    }
    expect([...manquants]).toEqual([]);
  });
});
