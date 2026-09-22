import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ECRANS, ecranDeClasse } from '../nomenclature';

/**
 * **Un écran que le permalien ne résout pas retombe en silence sur un autre.**
 *
 * `sis-app` choisit l'écran actif ainsi :
 *
 * ```
 * const actif = visibles.find((ecran) => ecran.id === demande) ?? visibles[0];
 * ```
 *
 * `visibles` vient de `ECRANS`. Un identifiant absent de cette liste ne
 * provoque donc **aucune erreur** : `find` rend `undefined`, le `??` prend le
 * premier écran permis, et l'utilisateur voit un écran qu'il n'a pas demandé.
 *
 * C'est arrivé au chantier 0.11 : `ecranDeClasse` rendait `id: "classes"`,
 * `ECRANS` ne portait pas cet identifiant, et cliquer une classe rendait
 * *Inscriptions* filtré sur elle — l'ancien tableau, à la place de l'écran
 * neuf. Rien ne le signalait : ni le typage, ni le lint, ni la suite de
 * tests, ni une erreur à l'écran. Seul l'œil, sur le vrai site.
 *
 * Cette épreuve ferme ce trou : tout identifiant que le rendu sait traiter,
 * et tout identifiant qu'une entrée de barre latérale produit, doit être
 * résoluble dans `ECRANS`.
 */
const racine = path.join(__dirname, '..', '..');

/** Les identifiants que le rendu de `sis-app` sait traiter (`actif.id === "…"`). */
function idsDuRendu(): string[] {
  const source = fs.readFileSync(path.join(racine, 'sis/sis-app.tsx'), 'utf8');

  return [...source.matchAll(/actif\.id\s*===\s*["']([\w-]+)["']/g)].map((m) => m[1]);
}

describe('les permaliens du SIS se résolvent', () => {
  it('tout écran que le rendu traite existe dans ECRANS', () => {
    const connus = new Set(ECRANS.map((e) => e.id));
    const traites = idsDuRendu();

    expect(traites.length).toBeGreaterThan(0);

    for (const id of traites) {
      expect(connus, `« ${id} » est rendu par sis-app mais absent d'ECRANS : le permalien retomberait en silence sur un autre écran`).toContain(id);
    }
  });

  it('l’écran d’une classe se résout — il n’a pas d’entrée fixe, mais un identifiant', () => {
    // Une classe n'est pas un écran, c'est une portée : son entrée se fabrique
    // depuis la base. L'écran qu'elle désigne, lui, doit être résoluble.
    const ecran = ecranDeClasse({ id: 'c1', nom: 'MP2', effectif: 30 });

    expect(ECRANS.map((e) => e.id)).toContain(ecran.id);
  });

  it('un écran qui emprunte son droit le nomme, et ce droit n’est pas son identifiant', () => {
    // `droit` existe pour que « classes » s'ouvre sur les droits
    // d'`inscriptions` sans créer une ligne de RBAC de plus (chantier 0.11).
    const classes = ECRANS.find((e) => e.id === 'classes');

    expect(classes?.droit).toBe('inscriptions');
  });
});
