import { rangDuJour } from '@/lib/sis/recurrence';
import { valeurTypst } from '@/lib/sis/typst-valeur';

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

const IMPORTS = [
  '#import "@local/azcpge:0.1.0": *',
  '#import "@preview/cmarker:0.1.10"',
  '#import "@preview/mitex:0.2.7": mitex'
].join('\n');

/**
 * **Un fichier déposé** (mode fichier), posé à la racine du document par
 * `composer` : un PDF, dont chaque page devient une page de la planche, ou
 * une image (`pages` nul).
 */
export interface Depot {
  chemin: string;
  pages: number | null;
}

/**
 * **Le texte et le fichier ensemble** (0.22.8) : les onglets d'une planche se
 * cumulent — le texte (riche puis Markdown), puis le fichier, en figure de
 * fin d'énoncé.
 */
export interface EnoncesComposes {
  texte: string;
  depot: Depot;
}
export type EnoncesDePlanche = string | Depot | EnoncesComposes;

export const estCompose = (e: EnoncesDePlanche): e is EnoncesComposes => typeof e === 'object' && 'depot' in e;
/** Ce qui va dans la variable `d.enonces` : le texte, s'il y en a. */
export const texteDesEnonces = (e: EnoncesDePlanche | null): string => (e === null ? '' : typeof e === 'string' ? e : estCompose(e) ? e.texte : '');

/**
 * Les énoncés : le Markdown du colleur (lu dans `d.enonces`), le fichier
 * déposé — une page par page du PDF, à la place qui reste sous ce qui
 * précède ; en `continu`, empilées à pleine largeur —, ou l'un puis l'autre.
 * Le rapport de colle s'en sert aussi.
 */
export function enoncesEnTypst(enonces: EnoncesDePlanche, continu: boolean | 'zone' | 'colonne', variable = 'd.enonces'): string {
  const texte = `#cmarker.render(${variable}, math: mitex, raw-typst: false, set-document-title: false)`;
  if (typeof enonces === 'string') return texte;
  if (estCompose(enonces)) return `${texte}
#v(3mm)
${depotEnTypst(enonces.depot, continu)}`;
  return depotEnTypst(enonces, continu);
}

function depotEnTypst(enonces: Depot, continu: boolean | 'zone' | 'colonne'): string {
  const chemin = valeurTypst(enonces.chemin);
  const pages = enonces.pages === null ? [null] : Array.from({ length: enonces.pages }, (_, i) => i + 1);
  const image = (page: number | null, taille: string) => `image(${chemin}${page === null ? '' : `, page: ${page}`}, ${taille})`;
  // Dans une zone du rapport : chaque page tient sous l'intitulé de la zone,
  // entière et centrée, plutôt que de le laisser seul en bas de page.
  // Dans la colonne d'un élève (A4 paysage) : chaque page tient sous son nom.
  if (continu === 'colonne') return pages.map((n) => `#align(center, ${image(n, 'height: 100mm, fit: "contain"')})`).join('\n#v(3mm)\n');
  if (continu === 'zone') return pages.map((n) => `#align(center, ${image(n, 'height: 150mm, fit: "contain"')})`).join('\n#v(3mm)\n');
  if (continu) return pages.map((n) => `#${image(n, 'width: 100%')}`).join('\n#v(3mm)\n');
  return pages
    .map((n) => `#grid(rows: (1fr,), align(center, ${image(n, 'width: 100%, height: 100%, fit: "contain"')}))`)
    .join('\n#pagebreak()\n');
}

/** `continu` : une seule page, aussi haute que le contenu — l'aperçu. */
export function sourceDeLaPlanche(e: EnteteDePlanche, enonces: EnoncesDePlanche, continu = false): string {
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
    enonces: texteDesEnonces(enonces)
  });
  return `${IMPORTS}

#let d = ${d}

#show: feuille.with(
  titre: [Planche de colle],
  sous-titre: d.annee,
  pied: d.classe,
  continu: ${continu},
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
${enoncesEnTypst(enonces, continu)}
`;
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Deux heures murales → `lundi 28/09 · 12:00–13:00`, sans passer par `Date`. */
export function creneauAffiche(debut: string, fin: string): string {
  const jour = debut.slice(0, 10);
  return `${JOURS[rangDuJour(jour)]} ${jour.slice(8, 10)}/${jour.slice(5, 7)} · ${debut.slice(11, 16)}–${fin.slice(11, 16)}`;
}

/**
 * **Les énoncés seuls** (0.22, lot 7.2) — sans l'en-tête de la planche : ce
 * que le colleur suit pendant qu'il évalue, dans la modale d'évaluation. Une
 * page aussi haute que le contenu, en SVG ; le style reste celui du centre.
 */
export function sourceDesEnonces(enonces: EnoncesDePlanche): string {
  const d = valeurTypst({ enonces: texteDesEnonces(enonces) });
  return `${IMPORTS}

#let d = ${d}

#set page(width: 130mm, height: auto, margin: (x: 6mm, y: 5mm), fill: white)
#set text(font: police, size: 10pt, lang: "fr", fill: encre)
#set par(leading: 0.62em)

${enoncesEnTypst(enonces, true)}
`;
}

/**
 * **Les planches d'un groupe, à imprimer** (0.22, lot 7.3) — ce qu'on remet
 * aux élèves le jour de la colle : un seul document pour le groupe, en A4
 * paysage, **une colonne par élève**, deux par page (Sadik, 30 sept.).
 *
 * **La feuille se coupe en deux** (0.22.3, Sadik, 5 oct.) : rien ne court
 * sur toute la largeur — ni titre, ni pied. Chaque moitié porte la ligne du
 * centre, puis l'en-tête de sa planche : le nom de l'élève et ce qui dit sa
 * colle — le groupe compris ; puis ses énoncés, rédigés ou importés. Le
 * programme n'y est pas (Sadik, 5 oct.) : l'élève le connaît, et il ne
 * ferait que pousser l'énoncé hors de sa colonne. Le rapport le garde.
 */
export interface PlancheDuGroupe {
  eleve: string;
  enonces: EnoncesDePlanche | null;
}

export function sourceDesPlanchesDuGroupe(e: Omit<EnteteDePlanche, 'eleve'>, planches: PlancheDuGroupe[]): string {
  const d = valeurTypst({
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    salle: e.salle,
    groupe: e.groupe,
    annee: `Année ${e.annee}`,
    eleves: planches.map((p) => p.eleve),
    enonces: planches.map((p) => texteDesEnonces(p.enonces))
  });
  const colonne = (p: PlancheDuGroupe, i: number) => `[
  #tete-de-demi-feuille(droite: d.annee)
  #v(-1mm)
  #line(length: 100%, stroke: 0.4pt + filet)
  #v(1.5mm)
  #text(size: 16pt, weight: "bold")[#d.eleves.at(${i})]
  // Chaque demi-feuille se suffit : remise à l'élève, elle dit sa colle.
  #linebreak()
  #text(size: 8pt, fill: discret)[#d.classe#if d.groupe != none [ · #d.groupe] · #d.matiere · #d.creneau#if d.salle != none [ · #d.salle] · #d.colleur]
  #v(1mm)
  #line(length: 100%, stroke: 0.6pt + bordeaux)
  #v(2mm)
  ${p.enonces === null ? '#text(fill: discret)[—]' : enoncesEnTypst(p.enonces, 'colonne', `d.enonces.at(${i})`)}
]`;
  const pages: string[] = [];
  for (let i = 0; i < planches.length; i += 2) {
    const deux = planches.slice(i, i + 2);
    pages.push(`#grid(columns: (1fr, 1fr), column-gutter: gouttiere-de-coupe,
${deux.map((p, j) => colonne(p, i + j)).join(',\n')}${deux.length === 1 ? ',\n[]' : ''}
)`);
  }
  return `${IMPORTS}

#let d = ${d}

#show: demi-feuilles.with(titre: [Planches de colle])

${pages.join('\n\n#pagebreak()\n\n')}
`;
}
