/**
 * **Le bulletin — le document, pas la vue** (chantier 0.04, lot 9, règle 20).
 *
 * Il se **produit**, il ne s'affiche pas : ce que le conseil lit à l'écran est
 * une vue, et elle bouge (règle 16). Ce fichier écrit la source Typst à partir
 * d'un bulletin déjà calculé — il ne calcule rien lui-même, et c'est ce qui
 * garantit que le papier et l'écran disent la même chose.
 *
 * **Le style vit ailleurs**, dans `@local/azcpge`. Ici on ne fait que placer
 * des données dans des fonctions qui savent les montrer.
 */
import type { Bulletin } from '@/lib/sis/conseil-en-base';
import { valeurTypst } from '@/lib/sis/typst-valeur';

export interface Entete {
  /** L'intitulé du conseil, tel que l'agenda le porte. */
  libelle: string;
  annee: string;
  trimestre: number;
  /** Le jour du conseil — c'est lui qui date le document. */
  jour: string;
  /** L'effectif sur lequel les rangs se comptent : les classes du conseil (règle 15). */
  effectif: number;
  /**
   * **Le quorum de clôture**, quand il y en a un. Un bulletin clos à 67 % ne se
   * lit pas comme un bulletin clos à 100 %, et **cela ne doit pas se deviner**
   * (règle 18). Aucun autre bulletin ne le dit ; le nôtre le peut.
   */
  quorum: number | null;
}

/**
 * **En syntaxe Typst, pas en HTML.** `<sup>` n'est pas du balisage que Typst
 * interprète : il l'imprime tel quel, lettre à lettre, dans le titre du
 * document. La bonne forme est l'appel `#super[…]`, valide à l'intérieur
 * d'un bloc de contenu `[...]` comme celui qui reçoit `titre`.
 */
const ORDINAL = ['', '1#super[er]', '2#super[e]', '3#super[e]'];

/**
 * **Le préambule — une fois, quel que soit le nombre de bulletins.**
 *
 * Un lot concatène plusieurs corps de document dans **une seule source**,
 * donc **un seul appel** à Typst : c'est ce qui évite de payer, cinquante
 * fois, le coût fixe d'un nouveau processus. L'import ne peut alors figurer
 * qu'une fois — Typst ne s'en offusque pas s'il apparaissait deux fois, mais
 * la répétition n'apporterait rien.
 */
const IMPORT = '#import "@local/azcpge:0.1.0": *\n';

/**
 * **Le corps d'un bulletin — sans l'import.** Une page complète (ou plus, si
 * le contenu déborde), prête à suivre un `#pagebreak()` ou à clore la source.
 *
 * Les données passent par `valeurTypst` — littéral, jamais du JSON dans une
 * chaîne : les deux syntaxes divergent sur les caractères de contrôle, et une
 * appréciation en porterait un jour.
 */
function corpsDuBulletin(bulletin: Bulletin, entete: Entete): string {
  const donnees = valeurTypst({
    eleve: bulletin.eleve,
    classe: bulletin.classe,
    moyenne: bulletin.moyenneGenerale,
    rang: bulletin.rangGeneral,
    manquantes: bulletin.manquantes,
    appreciation: bulletin.appreciation,
    absences: bulletin.absences,
    matieres: bulletin.matieres.map((m) => ({
      matiere: m.matiere,
      coefficient: m.coefficient,
      moyenne: m.moyenne,
      rang: m.rang,
      classe: m.moyenneDeClasse,
      min: m.minimale,
      max: m.maximale,
      appreciation: m.appreciation,
      dispense: m.dispense === true,
      reprise: m.reprise ?? null
    }))
  });

  const ordinal = ORDINAL[entete.trimestre] ?? `${entete.trimestre}#super[e]`;

  /**
   * **Le pied porte la date du conseil et son quorum.** C'est la seule place
   * du document où la valeur légale de ce qui précède se lit.
   */
  const pied = valeurTypst(
    entete.quorum === null
      ? `Conseil du ${entete.jour}`
      : `Conseil du ${entete.jour} · clos à ${Math.round(entete.quorum)} % du poids appelé`
  );

  return `
#let d = ${donnees}
#let effectif = ${entete.effectif}

#show: feuille.with(
  titre: [Bulletin — ${ordinal} trimestre],
  sous-titre: ${valeurTypst(`Année ${entete.annee}`)},
  pied: ${pied},
)

#v(4mm)
#bandeau(
  vedette: (titre: "Moyenne générale", valeur: nombre(d.moyenne), taille: 17pt, poids: "semibold"),
  (titre: "Élève", valeur: d.eleve, taille: 13pt, poids: "medium", largeur: 1.6fr),
  (titre: "Classe", valeur: d.classe),
  (titre: "Rang général", valeur: rang(d.rang, effectif)),
)

#v(5mm)
#cartouche[Résultats par matière]
#v(1.5mm)

#table(
  columns: (1fr, 9mm, 13mm, 12mm, 11mm, 11mm, 11mm, 2.3fr),
  align: (left + horizon, center + horizon, center + horizon, center + horizon,
          center + horizon, center + horizon, center + horizon, left + horizon),
  inset: (x: 1.5mm, y: 2mm),
  stroke: (x, y) => (bottom: 0.4pt + filet),
  table.header(
    cartouche[Matière], cartouche[Coef.], cartouche[Moyenne], cartouche[Rang],
    cartouche[Classe], cartouche[Min.], cartouche[Max.], cartouche[Appréciation],
  ),
  ..d.matieres.map(m => (
    text(weight: "medium")[#m.matiere],
    repere[#m.coefficient],
    note(nombre(m.moyenne)),
    rang(m.rang, effectif),
    repere(nombre(m.classe)),
    repere(nombre(m.min)),
    repere(nombre(m.max)),
    // Une matière de l'en-tête que l'élève n'a pas notée se dit sur sa ligne
    // (règle 14) : c'est là qu'on la cherche, pas dans une note de bas de page.
    // Dispensé (0.04.12) : la matière ne compte pas pour lui, ce n'est pas un manque.
    // Reprise (0.04.15) : la moyenne est celle d'une autre matière ; la ligne dit laquelle.
    if m.reprise != none { repere[Dispensé · #m.reprise] }
    else if m.dispense { repere[Dispensé] }
    else if m.moyenne == none { manque[Aucune note saisie ce trimestre.] }
    else { appreciation(m.appreciation) },
  )).flatten()
)

${
  bulletin.manquantes.length > 0
    ? `#v(2.5mm)
#manque[Pas de moyenne générale : #{d.manquantes.join(", ")} #{if d.manquantes.len() > 1 [manquent] else [manque]} à cet élève.]`
    : ''
}

#v(4mm)
#grid(columns: (auto, auto, 1fr), column-gutter: 8mm,
  [ #cartouche[Absences justifiées] #h(2mm) #text(size: 10pt, weight: "medium")[#d.absences.justifiees] ],
  [ #cartouche[Non justifiées] #h(2mm) #text(size: 10pt, weight: "medium")[#d.absences.nonJustifiees] ],
  [])

#v(4mm)
#cartouche[Appréciation du conseil]
#v(1.5mm)
#voix(d.appreciation)

#visa()
`;
}

/**
 * **La source Typst d'un seul bulletin** — ce que la route individuelle
 * compose. Un import, un corps : inchangée depuis avant l'extraction du lot,
 * caractère pour caractère.
 */
export function sourceDuBulletin(bulletin: Bulletin, entete: Entete): string {
  return IMPORT + corpsDuBulletin(bulletin, entete);
}

/**
 * **La source Typst d'un lot de bulletins — un seul appel à Typst, N pages.**
 *
 * `entete` est **partagé** : tous les bulletins d'un même conseil portent le
 * même effectif, la même date, le même quorum. Seul `d`, propre à chaque
 * corps, change de page en page.
 *
 * **Chaque bulletin commence sur sa propre page** (`pagebreak()` entre deux),
 * jamais à la suite d'un précédent qui n'aurait pas rempli la sienne. La
 * numérotation du pied, elle, **reste continue sur tout le lot** — 1/50,
 * 2/50, … — et c'est voulu : un lot se produit pour être imprimé en pile, et
 * une pile qu'on doit trier se compte en continu, pas bulletin par bulletin.
 *
 * Vide sur un lot vide : Typst composerait un document sans page, que
 * `composer()` refuse déjà (`typst_refuse`, sortie non-PDF) — inutile de le
 * refuser une seconde fois ici.
 */
export function sourceDesBulletins(bulletins: Bulletin[], entete: Entete): string {
  return IMPORT + bulletins.map((b) => corpsDuBulletin(b, entete)).join('\n#pagebreak()\n');
}
