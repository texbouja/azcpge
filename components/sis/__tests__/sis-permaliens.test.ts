import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ECRANS, THEMES } from '../nomenclature';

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

  it('Mes classes a son entrée, dans Scolarité', () => {
    // Depuis 0.13.2, une seule entrée — plus une par classe.
    const scolarite = THEMES.find((th) => th.id === 'scolarite');

    expect(scolarite?.ecrans.map((e) => e.id)).toContain('classes');
  });

  it('barèmes et grille des colles vivent dans les Réglages, pas dans la barre', () => {
    // Chantier 0.22, lot 2 : ce qui se décide une fois pour l'année va dans
    // Réglages › SIS, avec le délai et le fuseau.
    const ids = ECRANS.map((e) => e.id);

    expect(ids).not.toContain('baremes');
    expect(ids).not.toContain('grille_colles');
    expect(THEMES.map((th) => th.id)).not.toContain('parametres');

    const reglages = fs.readFileSync(path.join(racine, 'settings/sis-settings.tsx'), 'utf8');
    expect(reglages).toContain('<Baremes />');
    expect(reglages).toContain('<GrilleColles />');
  });

  it('l’écran des classes ne prend pas le droit de l’annuaire', () => {
    // **La leçon du 23 sept. 2026.** `classes` avait d'abord emprunté
    // `inscriptions`, pour n'ajouter aucune ligne au RBAC. Donner ce droit au
    // professeur lui a ouvert du même coup tout l'annuaire : la liste de
    // n'importe quelle classe, avec téléphone et adresse personnelle, et la
    // fiche entière de n'importe qui. Une action RBAC ouvre **tout ce qui la
    // nomme**, pas seulement la route qu'on est en train d'écrire.
    const classes = ECRANS.find((e) => e.id === 'classes');

    expect(classes?.droit ?? classes?.id).toBe('classes');
    expect(classes?.droit).not.toBe('inscriptions');
  });
});
