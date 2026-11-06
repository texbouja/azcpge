import { rangDuJour } from '@/lib/sis/recurrence';
import { valeurTypst } from '@/lib/sis/typst-valeur';
import { enNewcommand, PREAMBULE_PAR_DEFAUT, type Commande } from '@/lib/lms/preambule';
import type { Taille } from '@/lib/sis/inclusions';
import { caseDuFormat, FORMAT_PAR_DEFAUT, type FormatDesPlanches } from '@/lib/sis/format-des-planches';
import { blocsParSens } from '@/lib/sis/blocs-par-sens';

/**
 * **La source Typst d'une planche de colle** (chantier 0.22, lot 6) — le
 * deuxième étage de la chaîne (voir `typst/LISEZMOI.md`) : le style vient du
 * paquet du centre (`feuille`, `bandeau`), les données arrivent en littéral
 * (`valeurTypst`), les énoncés en Markdown.
 *
 * **Les énoncés passent par cmarker, `raw-typst: false`** (journal, 26 sept.) :
 * un commentaire `<!--raw-typst … -->` y serait exécuté sinon. Une planche ne
 * compose que ce que le colleur a écrit. Les formules `$…$` passent par
 * mitex ; les images Markdown ne lisent rien (pas de `scope` d'image).
 *
 * **Le préambule du centre** (0.32.11) entre en tête de chaque formule, en
 * `\newcommand` — mitex les lit. Chaque source le reçoit en dernier
 * argument (`lePreambuleDuCentre`) ; à défaut, celui par défaut.
 *
 * Pur : la composition (`composer`) est ailleurs.
 */
export interface EnteteDePlanche {
  matiere: string;
  colleur: string;
  classe: string;
  /** Le jour et l'heure, tels qu'on les lit : « lundi 28/09 · 12:00–13:00 ». */
  creneau: string;
  salle: string | null;
  groupe: string | null;
  /** La planche est celle d'un élève : chacun a son sujet. */
  eleve: string;
  programme: string | null;
  /** `2026-2027`. */
  annee: string;
}

/**
 * **Les normes appariées** (6 nov. 2026) — mitex rend `\|X\|` et `\Vert X\Vert`
 * en `|| X ||` : pour Typst, deux ‖ isolés, espacés comme des opérateurs
 * (« ‖ X ‖ »). Dans une formule, les `\|` et `\Vert` vont par paires : le
 * premier devient `\left\|`, le second `\right\|` — une paire délimitée
 * (`lr`), serrée contre son contenu, comme en LaTeX. (`\lVert`/`\rVert`
 * dessineraient deux barres simples, pas ‖.) Les `\left\|` déjà écrits
 * restent ; un nombre impair (un « est parallèle à ») laisse la formule
 * telle quelle.
 */
const NORMES = String.raw`#let normes(it) = if type(it) != str { it } else {
  let vus = it.matches(regex("\\\\(left|right)\\\\\\||\\\\(left|right)\\\\Vert\\b|\\\\\\||\\\\Vert\\b"))
  let delimite = m => m.text.starts-with("\\left") or m.text.starts-with("\\right")
  let nus = vus.filter(m => not delimite(m)).len()
  if nus == 0 or calc.odd(nus) { return it }
  let sortie = ""
  let pos = 0
  let k = 0
  for m in vus {
    sortie += it.slice(pos, m.start)
    if delimite(m) { sortie += m.text } else {
      sortie += if calc.even(k) { "\\left\\| " } else { "\\right\\| " }
      k += 1
    }
    pos = m.end
  }
  sortie + it.slice(pos)
}`;

/** Les paquets, et `maths` : mitex, le préambule en tête de chaque formule. */
export function entete(preambule: readonly Commande[]): string {
  return [
    '#import "@local/azcpge:0.1.0": *',
    '#import "@preview/cmarker:0.1.10"',
    '#import "@preview/mitex:0.2.7": mitex',
    NORMES,
    // Le résultat encadré (`[!important]`, 6 nov.) : un filet fin de la couleur d'accent, tout autour, sans titre.
    '#let html-du-centre = (encadre: ("normal", (attrs, body) => block(width: 100%, stroke: 0.6pt + rgb("#16a34a"), radius: 1mm, inset: (x: 3mm, y: 2.2mm), body)))',
    `#let maths(it, block: false) = mitex(${valeurTypst(enNewcommand(preambule))} + normes(it), block: block)`
  ].join('\n');
}

/**
 * **Un fichier du dépôt**, posé à la racine du document par `composer` : un
 * PDF (`pages` : son nombre de pages ; `page` : une seule, `![[sujet.pdf#2]]`),
 * ou une image (`pages` nul).
 */
export interface Depot {
  chemin: string;
  pages: number | null;
  page?: number | null;
  /** La taille d'Obsidian, en pixels (0.32.12) : 1 px vaut 0,75 pt. */
  taille?: Taille | null;
  /** Une page de PDF recadrée sur son encre (0.22.13) : elle garde sa taille, comme une image. */
  recadre?: boolean;
}

/**
 * **Un énoncé, en pièces** (0.22.9) : le texte, les fichiers du dépôt à
 * leur place, et les noms qui ne se résolvent pas — visibles, en rouge.
 */
export type PieceTypst = { texte: string } | { depot: Depot } | { introuvable: string };
/** Une chaîne : un texte seul ; un `Depot` : un fichier seul ; sinon, les pièces. */
export type EnoncesDePlanche = string | Depot | PieceTypst[];

/**
 * Les pièces d'un énoncé, chaque texte coupé là où son sens d'écriture
 * change (6 nov. 2026) : cmarker rend un texte d'un seul tenant, et Typst ne
 * compose de droite à gauche qu'un paragraphe en `dir: rtl`.
 */
type PieceOrientee = PieceTypst | { texte: string; sens: 'rtl' | 'ltr' | null };
const enPieces = (e: EnoncesDePlanche): PieceOrientee[] =>
  (typeof e === 'string' ? [{ texte: e }] : Array.isArray(e) ? e : [{ depot: e }]).flatMap((p): PieceOrientee[] => ('texte' in p ? blocsParSens(p.texte) : [p]));

/** Ce qui va dans la variable `d.enonces` : une chaîne par pièce (le texte, ou le nom introuvable). */
export const textesDesEnonces = (e: EnoncesDePlanche | null): string[] =>
  e === null ? [] : enPieces(e).map((p) => ('texte' in p ? p.texte : 'introuvable' in p ? p.introuvable : ''));

/**
 * Les énoncés : chaque pièce à sa place. Le texte se compose par cmarker
 * (lu dans `d.enonces`, une chaîne par pièce) ; un fichier, par `image()`,
 * qu'écrit le socle et jamais le colleur. Le rapport de colle s'en sert
 * aussi.
 */
export function enoncesEnTypst(enonces: EnoncesDePlanche, continu: false | 'zone', variable = 'd.enonces'): string {
  return enPieces(enonces)
    .map((p, k) => {
      if ('texte' in p) {
        const rendu = `#cmarker.render(${variable}.at(${k}), math: maths, html: html-du-centre, raw-typst: false, set-document-title: false)`;
        // Un bloc arabe : de droite à gauche, ses puces et son retrait compris.
        return 'sens' in p && p.sens === 'rtl' ? `#[\n#set text(dir: rtl, lang: "ar")\n${rendu}\n]` : rendu;
      }
      if ('introuvable' in p) return `#text(fill: rgb("#c0392b"))[⟦introuvable : #${variable}.at(${k})⟧]`;
      return depotEnTypst(p.depot, continu);
    })
    .join('\n#v(2mm)\n');
}

/** La hauteur d'une page de PDF dans une zone du rapport : elle tient sous l'intitulé, et l'évaluation après elle. */
const HAUTEUR_D_UNE_PAGE_INCLUSE = '160mm';

function depotEnTypst(depot: Depot, continu: false | 'zone'): string {
  const chemin = valeurTypst(depot.chemin);
  const pages = depot.pages === null ? [null] : depot.page ? [depot.page] : Array.from({ length: depot.pages }, (_, i) => i + 1);
  const image = (page: number | null, taille: string) => `image(${chemin}${page === null ? '' : `, page: ${page}`}, ${taille})`;
  // **Une taille donnée** (`![[x|300]]`, 0.32.12) : en points, bornée par la
  // largeur disponible ; la hauteur, si on l'a donnée, l'image y tient entière.
  const t = depot.taille;
  if (t) {
    const pt = (px: number) => `${Math.round(px * 0.75 * 100) / 100}pt`;
    const dimensions = `width: calc.min(${pt(t.largeur)}, taille.width)${t.hauteur ? `, height: ${pt(t.hauteur)}, fit: "contain"` : ''}`;
    return pages.map((n) => `#align(center, layout(taille => ${image(n, dimensions)}))`).join('\n#v(3mm)\n');
  }
  // Une page recadrée se pose comme une figure : à sa taille, ramenée à la
  // largeur si elle la dépasse. **Dans une zone du rapport, elle tient aussi
  // en hauteur** (6 nov.) : une page A4 presque pleine, une fois recadrée,
  // garde ~290 mm — elle ne tenait jamais sous l'en-tête et partait à la
  // page suivante. Elle se réduit à la hauteur d'une page incluse (160 mm,
  // comme une page non recadrée) ; un exercice court garde sa taille.
  if (depot.recadre) {
    const plafond = continu === 'zone' ? HAUTEUR_D_UNE_PAGE_INCLUSE : null;
    return `#align(center, layout(taille => { let i = image(${chemin}); let m = measure(i); let l = calc.min(m.width, taille.width); ${
      plafond ? `if m.height * (l / m.width) > ${plafond} { image(${chemin}, height: ${plafond}) } else ` : ''
    }{ image(${chemin}, width: l) } }))`;
  }
  // Dans une zone du rapport : chaque page tient sous l'intitulé de la zone,
  // entière et centrée, plutôt que de le laisser seul en bas de page.
  if (continu === 'zone') return pages.map((n) => `#align(center, ${image(n, `height: ${HAUTEUR_D_UNE_PAGE_INCLUSE}, fit: "contain"`)})`).join('\n#v(3mm)\n');
  // **Une image garde sa taille**, ramenée à la largeur si elle la dépasse :
  // une petite figure ne s'étire pas sur toute la page (0.22.9).
  if (depot.pages === null) return `#align(center, layout(taille => { let i = image(${chemin}); if measure(i).width > taille.width { image(${chemin}, width: 100%) } else { i } }))`;
  // Paginé : une page de PDF tient la place qui reste, puis la suivante.
  return pages
    .map((n) => `#grid(rows: (1fr,), align(center, ${image(n, 'width: 100%, height: 100%, fit: "contain"')}))`)
    .join('\n#pagebreak()\n');
}

/**
 * **Une planche, en PDF** : l'en-tête entier, puis les énoncés, paginés.
 * L'écran, lui, la rend en HTML (0.19, `components/lms/planche-html.tsx`).
 */
export function sourceDeLaPlanche(e: EnteteDePlanche, enonces: EnoncesDePlanche, preambule: readonly Commande[] = PREAMBULE_PAR_DEFAUT): string {
  const d = valeurTypst({
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    salle: e.salle,
    groupe: e.groupe,
    eleve: e.eleve,
    programme: e.programme,
    annee: `Année ${e.annee}`,
    enonces: textesDesEnonces(enonces)
  });
  return `${entete(preambule)}

#let d = ${d}

#show: feuille.with(
  titre: [Planche de colle],
  sous-titre: d.annee,
  pied: d.classe,
)

#v(4mm)
#bandeau(
  (titre: "Élève", valeur: d.eleve, taille: 13pt, poids: "medium", largeur: 1.4fr),
  (titre: "Matière", valeur: d.matiere),
  (titre: "Colleur", valeur: d.colleur),
  (titre: "Créneau", valeur: d.creneau),
  (titre: "Salle", valeur: if d.salle == none [—] else [#d.salle]),
)

#v(2mm)
#grid(columns: (auto, 1fr), column-gutter: 3mm, row-gutter: 1.5mm,
  ..if d.groupe != none { (cartouche[Groupe], [#d.groupe]) } else { () },
  ..if d.programme != none { (cartouche[Programme], [#d.programme]) } else { () },
)

#v(5mm)
${enoncesEnTypst(enonces, false)}
`;
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Deux heures murales → `lundi 28/09 · 12:00–13:00`, sans passer par `Date`. */
export function creneauAffiche(debut: string, fin: string): string {
  const jour = debut.slice(0, 10);
  return `${JOURS[rangDuJour(jour)]} ${jour.slice(8, 10)}/${jour.slice(5, 7)} · ${debut.slice(11, 16)}–${fin.slice(11, 16)}`;
}

/**
 * **Un document des éditeurs** (0.32) — en A4, au style du centre : son
 * titre, puis son texte, pièce à pièce, comme une planche sans en-tête.
 */
export function sourceDuDocument(titre: string, enonces: EnoncesDePlanche, preambule: readonly Commande[] = PREAMBULE_PAR_DEFAUT): string {
  const d = valeurTypst({ titre, enonces: textesDesEnonces(enonces) });
  return `${entete(preambule)}

#let d = ${d}

#set page(paper: "a4", margin: (x: 20mm, y: 18mm), fill: white, background: filigrane())
#set text(font: police, size: 11pt, lang: "fr", fill: encre)
#set par(leading: 0.65em, justify: true)

#logos(hauteur: 10mm)
#text(size: 9pt, fill: luma(110))[#nom-du-centre]
#v(1mm)
#text(size: 15pt, weight: "bold")[#d.titre]
#v(4mm)
${enoncesEnTypst(enonces, false)}
`;
}

/**
 * **Les planches d'un groupe, à imprimer** (0.22, lot 7.3) — ce qu'on remet
 * aux élèves le jour de la colle : un seul document pour le groupe.
 *
 * **La feuille se coupe** (0.22.4, Sadik, 5 oct.) : chaque planche porte la
 * ligne du centre, puis son en-tête : le nom de l'élève et ce qui dit sa
 * colle — le groupe compris ; puis ses énoncés, rédigés ou importés. Le
 * programme n'y est pas (Sadik, 5 oct.) : l'élève le connaît. Le rapport le
 * garde.
 *
 * **Le format se choisit** (0.22.10, Sadik, 28 oct.) : une planche de
 * physique ne tient pas dans une demi-feuille A5. Les planches se composent
 * à la taille d'une case (`caseDuFormat`), chacune sur sa page, et coulent
 * sur la suivante si elles débordent ; `sourceDeLImposition` pose ensuite
 * les cases sur la feuille.
 */
export interface PlancheDuGroupe {
  eleve: string;
  enonces: EnoncesDePlanche | null;
}

const mm = (n: number) => `${Math.round(n * 100) / 100}mm`;

export function sourceDesPlanchesDuGroupe(
  e: Omit<EnteteDePlanche, 'eleve'>,
  planches: PlancheDuGroupe[],
  preambule: readonly Commande[] = PREAMBULE_PAR_DEFAUT,
  format: FormatDesPlanches = FORMAT_PAR_DEFAUT
): string {
  const d = valeurTypst({
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    salle: e.salle,
    groupe: e.groupe,
    annee: `Année ${e.annee}`,
    eleves: planches.map((p) => p.eleve),
    enonces: planches.map((p) => textesDesEnonces(p.enonces))
  });
  // La suite d'une planche longue, sur la case d'après, porte le nom de
  // l'élève : coupée, elle se rend encore à qui elle appartient.
  const planche = (p: PlancheDuGroupe, i: number) => `#set page(header: context if here().page() > locate(<planche-${i}>).page() {
  text(size: 7.5pt, fill: discret)[#d.eleves.at(${i}) · #d.matiere]
})
#metadata(none) <planche-${i}>
#tete-de-planche(droite: d.annee)
#v(-1mm)
#line(length: 100%, stroke: 0.4pt + filet)
#v(1.5mm)
#text(size: 16pt, weight: "bold")[#d.eleves.at(${i})]
// Chaque planche se suffit : remise à l'élève, elle dit sa colle.
#linebreak()
#text(size: 8pt, fill: discret)[#d.classe#if d.groupe != none [ · #d.groupe] · #d.matiere · #d.creneau#if d.salle != none [ · #d.salle] · #d.colleur]
#v(1mm)
#line(length: 100%, stroke: 0.6pt + bordeaux)
#v(2mm)
${p.enonces === null ? '#text(fill: discret)[—]' : enoncesEnTypst(p.enonces, false, `d.enonces.at(${i})`)}`;
  const [largeur, hauteur] = caseDuFormat(format).case;
  return `${entete(preambule)}

#let d = ${d}

#show: planches.with(titre: [Planches de colle], largeur: ${mm(largeur)}, hauteur: ${mm(hauteur)})

${planches.map(planche).join('\n\n')}
`;
}

/** **La feuille imposée** : les `pages` cases de `fichier` (à la racine du document), posées selon le format. */
export function sourceDeLImposition(fichier: string, pages: number, format: FormatDesPlanches): string {
  const { feuille, colonnes, lignes } = caseDuFormat(format);
  return `#import "@local/azcpge:0.1.0": imposition

#imposition(read(${valeurTypst(fichier)}, encoding: none), ${pages}, largeur: ${mm(feuille[0])}, hauteur: ${mm(feuille[1])}, colonnes: ${colonnes}, lignes: ${lignes}, titre: [Planches de colle])
`;
}
