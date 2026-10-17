import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { separerEntete } from '@/lib/lms/entete';

/**
 * **Les témoignages des oraux** (chantier 0.39) — le recueil de chaque
 * session, dans `data/temoignages/<année>/` : un avant-propos
 * (`avant-propos.md`), puis une planche par fichier. Le dépôt est la source ;
 * l'écran le lit ici, *Files* en porte une copie.
 */

export interface AvantPropos {
  titre: string;
  /** `auteur:` — un nom, ou une liste de noms. */
  auteurs: string[];
  contributeurs: string[];
  /** Le texte, sans son en-tête. */
  texte: string;
}

export interface FicheDePlanche {
  /** Le nom du fichier, sans `.md` : `maths-x-04`. */
  id: string;
  /** L'année du recueil qui la porte (son dossier) — le filtre *Année* (0.60). */
  annee: string;
  /** La matière (0.60) : `mathematiques`. */
  matiere: string;
  /** La session de l'épreuve : celle du recueil, ou une plus ancienne qu'il reprend. */
  session: number;
  concours: string;
  epreuve: string;
  /** Ce que le recueil dit de plus de l'épreuve (« Maths 1 », « épreuve à préciser »). */
  precision: string | null;
  numero: number;
  chapitres: string[];
  /** La note de chaque témoignage, dans l'ordre : le titre de son encadré. */
  notes: string[];
}

export interface Planche {
  fiche: FicheDePlanche;
  /** Le texte, sans son en-tête : l'énoncé, puis les témoignages. */
  texte: string;
}

export interface Recueil {
  annee: string;
  avantPropos: AvantPropos | null;
  planches: Planche[];
}

const chaine = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);
const liste = (v: unknown): string[] => (Array.isArray(v) ? v.map(chaine).filter((x): x is string => !!x) : []);

/** Le titre de chaque encadré de témoignage : sa note. Pur. */
export function notesDesTemoignages(texte: string): string[] {
  return [...texte.matchAll(/^>\s*\[!temoignage\][+-]?[ \t]*(.*)$/gim)].map((m) => m[1].trim());
}

/** **La fiche d'une planche**, lue dans son en-tête ; nulle s'il manque l'essentiel. Pur. */
export function lirePlanche(id: string, markdown: string, annee: string): Planche | null {
  const { entete, corps } = separerEntete(markdown.replace(/\r\n?/g, '\n'));
  const d = entete?.donnees ?? {};
  const concours = chaine(d.concours);
  const epreuve = chaine(d.epreuve);
  if (!concours || !epreuve) return null;
  const session = Number(d.session);
  const numero = Number(d.numero);
  return {
    fiche: {
      id,
      annee,
      matiere: chaine(d.matiere) ?? 'mathematiques',
      session: Number.isFinite(session) && session > 0 ? session : Number(annee),
      concours,
      epreuve,
      precision: chaine(d.precision),
      numero: Number.isFinite(numero) ? numero : 0,
      chapitres: liste(d.chapitres),
      notes: notesDesTemoignages(corps)
    },
    texte: corps.trim()
  };
}

/** **L'avant-propos d'un recueil** : son titre, ses auteurs, son texte. Pur. */
export function lireAvantPropos(markdown: string, annee: string): AvantPropos {
  const { entete, corps } = separerEntete(markdown.replace(/\r\n?/g, '\n'));
  const d = entete?.donnees ?? {};
  return {
    titre: chaine(d.titre) ?? `Témoignages ${annee}`,
    auteurs: Array.isArray(d.auteur) ? liste(d.auteur) : [chaine(d.auteur)].filter((x): x is string => !!x),
    contributeurs: liste(d.contributeurs),
    texte: corps.trim()
  };
}

/** Les matières, en noms d'affichage. */
const NOMS_DES_MATIERES: Record<string, string> = { mathematiques: 'Mathématiques', physique: 'Physique', chimie: 'Chimie', informatique: 'Informatique' };
export const nomDeLaMatiere = (id: string) => NOMS_DES_MATIERES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

/** L'ordre des planches : l'X, puis les ENS ; l'épreuve, puis le numéro. Pur. */
export function comparerLesPlanches(a: FicheDePlanche, b: FicheDePlanche): number {
  const rang = (c: string) => (c === 'X' ? 0 : 1);
  return rang(a.concours) - rang(b.concours) || a.concours.localeCompare(b.concours, 'fr') || a.epreuve.localeCompare(b.epreuve, 'fr') || a.numero - b.numero;
}

const DOSSIER = process.env.TEMOIGNAGES_DIR ?? join(process.cwd(), 'data', 'temoignages');
const ANNEE = /^\d{4}$/;
const lus = new Map<string, Recueil>();

/** **Les années du recueil**, la plus récente en tête. */
export function lesAnnees(dossier = DOSSIER): string[] {
  try {
    return readdirSync(dossier, { withFileTypes: true })
      .filter((e) => e.isDirectory() && ANNEE.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => b.localeCompare(a));
  } catch {
    return [];
  }
}

/** **Le recueil d'une année** ; lu une fois. `null` pour une année qui n'existe pas. */
export function leRecueil(annee: string, dossier = DOSSIER): Recueil | null {
  if (!ANNEE.test(annee)) return null;
  const cle = `${dossier}\n${annee}`;
  const deja = lus.get(cle);
  if (deja) return deja;
  let fichiers: string[];
  try {
    fichiers = readdirSync(join(dossier, annee)).filter((f) => f.endsWith('.md'));
  } catch {
    return null;
  }
  const lire = (f: string) => {
    try {
      return readFileSync(join(dossier, annee, f), 'utf8');
    } catch {
      return null;
    }
  };
  const texteAvantPropos = fichiers.includes('avant-propos.md') ? lire('avant-propos.md') : null;
  const planches = fichiers
    .filter((f) => f !== 'avant-propos.md' && f !== 'README.md')
    .flatMap((f) => {
      const texte = lire(f);
      const planche = texte === null ? null : lirePlanche(f.replace(/\.md$/, ''), texte, annee);
      return planche ? [planche] : [];
    })
    .sort((a, b) => comparerLesPlanches(a.fiche, b.fiche));
  const recueil = { annee, avantPropos: texteAvantPropos === null ? null : lireAvantPropos(texteAvantPropos, annee), planches };
  lus.set(cle, recueil);
  return recueil;
}

export interface FichierDuRecueil {
  /** Sa clé, stable : `<année>/<fichier sans .md>`. */
  cle: string;
  /** Son nom dans *Files* : `Maths X — 04.md`, `Avant-propos.md`. */
  nom: string;
  /** Le fichier du dépôt, en-tête compris : la copie de *Files* est la source telle quelle. */
  brut: string;
}

/** Le nom d'une planche dans *Files*, par son épreuve et son numéro. Pur. */
export const nomDansFichiers = (f: Pick<FicheDePlanche, 'epreuve' | 'numero'>) => `${f.epreuve} — ${String(f.numero).padStart(2, '0')}.md`;

/** **Les fichiers d'un recueil**, pour leur copie dans *Files* (0.39, lot 5) : l'avant-propos, puis les planches. */
export function lesFichiersDuRecueil(annee: string, dossier = DOSSIER): FichierDuRecueil[] {
  const recueil = leRecueil(annee, dossier);
  if (!recueil) return [];
  const lire = (f: string) => {
    try {
      return readFileSync(join(dossier, annee, f), 'utf8');
    } catch {
      return null;
    }
  };
  const avant = recueil.avantPropos ? lire('avant-propos.md') : null;
  return [
    ...(avant === null ? [] : [{ cle: `${annee}/avant-propos`, nom: 'Avant-propos.md', brut: avant }]),
    ...recueil.planches.flatMap((p) => {
      const brut = lire(`${p.fiche.id}.md`);
      return brut === null ? [] : [{ cle: `${annee}/${p.fiche.id}`, nom: nomDansFichiers(p.fiche), brut }];
    })
  ];
}

export interface RecueilDUneMatiere {
  matiere: { id: string; nom: string };
  /** Une section par année, la plus récente d'abord : l'avant-propos de son recueil. */
  annees: { annee: string; avantPropos: AvantPropos | null }[];
  /** Les planches de la matière, toutes années ensemble : la plus récente d'abord. */
  planches: Planche[];
}

/** **La racine des témoignages dans Files** : sa ligne de `lms_dossiers`. */
export const CLE_RACINE = 'racine:Temoignages';

/** Un fichier d'un dossier d'année, tel que Files le porte. */
export interface FichierDeFiles {
  /** Son nœud : l'identifiant de la planche. */
  id: string;
  nom: string;
  texte: string;
}

const AVANT_PROPOS = /^avant[- _]?propos\.md$/i;

/**
 * **Les recueils, lus dans Files** (0.62) — un dossier par année, son
 * `Avant-propos.md`, une planche par autre fichier Markdown qui en a
 * l'en-tête ; la plus récente d'abord. Pur.
 */
export function lesRecueils(annees: readonly { annee: string; fichiers: readonly FichierDeFiles[] }[]): Recueil[] {
  return annees
    .filter((a) => ANNEE.test(a.annee))
    .map(({ annee, fichiers }) => {
      const md = fichiers.filter((f) => /\.md$/i.test(f.nom));
      const avant = md.find((f) => AVANT_PROPOS.test(f.nom));
      const planches = md
        .filter((f) => f !== avant)
        .flatMap((f) => {
          const p = lirePlanche(f.id, f.texte, annee);
          return p ? [p] : [];
        })
        .sort((a, b) => comparerLesPlanches(a.fiche, b.fiche));
      return { annee, avantPropos: avant ? lireAvantPropos(avant.texte, annee) : null, planches };
    })
    .sort((a, b) => b.annee.localeCompare(a.annee));
}

/** **Les matières des témoignages** (0.60), dans l'ordre de leurs noms. Pur. */
export function lesMatieres(recueils: readonly Recueil[]): { id: string; nom: string }[] {
  const ids = new Set(recueils.flatMap((r) => r.planches.map((p) => p.fiche.matiere)));
  return [...ids].map((id) => ({ id, nom: nomDeLaMatiere(id) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/** **Le recueil d'une matière** (0.60) : chaque année qui en a, et ses planches ; `null` si aucune. Pur. */
export function leRecueilDeLaMatiere(recueils: readonly Recueil[], matiere: string): RecueilDUneMatiere | null {
  const annees: RecueilDUneMatiere['annees'] = [];
  const planches: Planche[] = [];
  for (const r of recueils) {
    const siennes = r.planches.filter((p) => p.fiche.matiere === matiere);
    if (!siennes.length) continue;
    annees.push({ annee: r.annee, avantPropos: r.avantPropos });
    planches.push(...siennes);
  }
  return annees.length ? { matiere: { id: matiere, nom: nomDeLaMatiere(matiere) }, annees, planches } : null;
}
