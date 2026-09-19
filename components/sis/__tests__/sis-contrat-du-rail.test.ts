import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

/**
 * **Le module `sis` tient le même contrat de rail que les modules de Bulwark.**
 *
 * Le symptôme qui a révélé le manque était minuscule — le « + » des
 * applications disparaissait en vue SIS — mais la cause ne l'était pas : le
 * module montait `NavigationRail` sans le contrat qui l'entoure. Ce genre
 * d'écart ne se voit qu'à l'usage, module par module, et la prochaine capacité
 * ajoutée au rail manquerait de la même façon.
 *
 * L'épreuve compare `sis` à un module d'amont plutôt qu'à une liste écrite
 * ici : le jour où l'amont ajoute une prop à ses modules, c'est elle qui le
 * dira.
 */
const racine = path.join(__dirname, '..', '..');

function propsDuRail(fichier: string): Set<string> {
  const source = fs.readFileSync(path.join(racine, fichier), 'utf8');
  const bloc = source.match(/<NavigationRail\b([\s\S]*?)\/>/);

  if (!bloc) return new Set();

  return new Set([
    ...[...bloc[1].matchAll(/(\w+)=/g)].map((m) => m[1]),
    ...[...bloc[1].matchAll(/^\s*(\w+)$/gm)].map((m) => m[1]),
  ]);
}

describe('contrat du rail', () => {
  it('sis passe tout ce que les modules d’amont passent', () => {
    // Contacts est le plus proche du SIS par l'usage : une liste de personnes
    // à gauche, un détail à droite.
    const amont = propsDuRail('contacts/contacts-app.tsx');
    const sis = propsDuRail('sis/sis-app.tsx');

    expect(amont.size).toBeGreaterThan(0);

    const manquantes = [...amont].filter((p) => p !== 'collapsed' && !sis.has(p));
    expect(manquantes, `sis ne passe pas : ${manquantes.join(', ')}`).toEqual([]);
  });

  it('sis monte les pièces qui entourent le rail', () => {
    const source = fs.readFileSync(path.join(racine, 'sis/sis-app.tsx'), 'utf8');

    // Sans elles, le « + » ouvre un vide et une application choisie ne
    // s'affiche nulle part.
    for (const piece of ['useSidebarApps', 'SidebarAppsModal', 'InlineAppView']) {
      expect(source, `sis ne monte pas ${piece}`).toContain(piece);
    }
  });
});
