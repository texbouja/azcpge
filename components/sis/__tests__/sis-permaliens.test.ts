import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ECRANS, THEMES, ecranDemande, segmentDe } from '../nomenclature';

/**
 * **Un écran que le permalien ne résout pas retombe en silence sur un autre.**
 *
 * `sis-app` choisit l'écran actif ainsi :
 *
 * ```
 * const actif = ecranDemande(visibles, demande); // son adresse, sinon le premier permis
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

  it('chaque entrée se résout par son adresse, sur son propre écran', () => {
    // 0.22, 27 sept. : `/sis/ma-semaine` se cherchait par l'identifiant
    // `ma_semaine`, ne se trouvait pas, et rendait *Mes classes*.
    for (const ecran of THEMES.flatMap((th) => th.ecrans)) {
      const resolu = ecranDemande(ECRANS, segmentDe(ecran));
      expect(resolu?.id, `${ecran.href} se résout sur « ${resolu?.id} »`).toBe(ecran.id);
    }
  });

  it('un professeur qui demande Ma semaine l’obtient, pas Mes classes', () => {
    const duProfesseur = ECRANS.filter((e) => ['classes', 'ma_semaine', 'edt'].includes(e.id));
    expect(ecranDemande(duProfesseur, 'ma-semaine')?.id).toBe('ma_semaine');
  });

  it('Relevés de l’écrit a son entrée, dans Scolarité, à sa place', () => {
    // 0.04.10 : *Mes classes* et *Moyennes* en un écran, deux onglets.
    const scolarite = THEMES.find((th) => th.id === 'scolarite')?.ecrans.map((e) => e.id) ?? [];

    expect(scolarite).not.toContain('classes');
    expect(scolarite).not.toContain('moyennes');
    expect(scolarite.slice(0, 4)).toEqual(['absences', 'saisie', 'releves_ecrit', 'colles']);
  });

  it('les adresses de Mes classes et de Moyennes mènent aux Relevés de l’écrit', () => {
    const releves = ECRANS.find((e) => e.id === 'releves_ecrit')!;
    expect(ecranDemande([ECRANS[0], releves], 'classes').id).toBe('releves_ecrit');
    expect(ecranDemande([ECRANS[0], releves], 'moyennes').id).toBe('releves_ecrit');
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

  it('l’écran des relevés ne prend pas le droit de l’annuaire', () => {
    // **La leçon du 23 sept. 2026.** `classes` avait d'abord emprunté
    // `inscriptions`, pour n'ajouter aucune ligne au RBAC. Donner ce droit au
    // professeur lui a ouvert du même coup tout l'annuaire : la liste de
    // n'importe quelle classe, avec téléphone et adresse personnelle, et la
    // fiche entière de n'importe qui. Une action RBAC ouvre **tout ce qui la
    // nomme**, pas seulement la route qu'on est en train d'écrire.
    const releves = ECRANS.find((e) => e.id === 'releves_ecrit');

    expect(releves?.droit).toBe('notes');
    expect(releves?.droit).not.toBe('inscriptions');
  });
});
