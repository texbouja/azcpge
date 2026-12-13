import { separerEntete } from '@/lib/lms/entete';

/**
 * **Le contenu de l'espace public** (chantier 0.98) — un dossier hors du
 * dépôt. Une publication est un dossier qui porte un `publication.md` :
 * son en-tête est la fiche, qui range les documents du dossier.
 *
 * Un document, comme au LMS, est un texte Markdown qui se lit *Sur site*,
 * des PDF, ou les deux. Il se déclare par son fichier :
 *
 * - `presentation.md` : le texte, et les PDF du même nom s'il y en a ;
 * - `sujets/suites` : les PDF seuls — un format par fichier trouvé,
 *   `suites_phone.pdf`, `suites_tablet.pdf`, `suites_print.pdf`, ou un
 *   seul, `suites.pdf`.
 *
 * Pur : ni disque, ni DOM.
 */

export const FORMATS = [
  { id: 'phone', libelle: 'Téléphone' },
  { id: 'tablet', libelle: 'Tablette' },
  { id: 'print', libelle: 'Impression' }
] as const;
export type Format = (typeof FORMATS)[number]['id'] | 'unique';

export interface Document {
  titre: string;
  description: string | null;
  /** Le chemin du fichier, sans format ni extension, depuis le dossier de la publication. */
  fichier: string;
  /** Le texte qui se lit *Sur site* : le chemin du `.md`, s'il y en a un. */
  texte: string | null;
  /** Par format, le chemin du PDF depuis le dossier de la publication, dans l'ordre de `FORMATS`. */
  formats: { format: Format; chemin: string }[];
}

export interface Section {
  titre: string;
  description: string | null;
  documents: Document[];
}

export interface Publication {
  /** Le nom du dossier : l'adresse de la publication. */
  id: string;
  titre: string;
  surtitre: string | null;
  description: string | null;
  rang: number;
  /** Les documents hors section d'abord (une section sans titre), puis les sections. */
  sections: Section[];
}

export interface Site {
  nom: string;
  /** L'adresse de l'accueil. */
  accueil: string;
  langue: string;
  /** La couleur de la barre du navigateur. */
  couleur: string | null;
  /** L'icône de l'onglet, depuis la racine du site. */
  icone: string | null;
}

export class ErreurDeContenu extends Error {}

const chaine = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);

const ID = /^[a-z0-9][a-z0-9-]*$/;

/** `site.yaml`, déjà lu. */
export function lireLeSite(donnees: unknown): Site {
  const d = (donnees && typeof donnees === 'object' ? donnees : {}) as Record<string, unknown>;
  const nom = chaine(d.nom);
  if (!nom) throw new ErreurDeContenu('site.yaml : `nom` manque');
  return { nom, accueil: chaine(d.accueil) ?? '/', langue: chaine(d.langue) ?? 'fr', couleur: chaine(d.couleur), icone: chaine(d.icone) };
}

/** Les formats d'un document parmi les fichiers du dossier (chemins relatifs, `/`). */
export function formatsDe(fichier: string, pdf: ReadonlySet<string>): Document['formats'] {
  const trouves = FORMATS.filter((f) => pdf.has(`${fichier}_${f.id}.pdf`)).map((f) => ({ format: f.id as Format, chemin: `${fichier}_${f.id}.pdf` }));
  if (trouves.length) return trouves;
  return pdf.has(`${fichier}.pdf`) ? [{ format: 'unique', chemin: `${fichier}.pdf` }] : [];
}

function lireLeDocument(v: unknown, fichiers: ReadonlySet<string>, ou: string): Document {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const titre = chaine(d.titre);
  const declare = chaine(d.fichier);
  if (!titre || !declare) throw new ErreurDeContenu(`${ou} : un document veut \`titre\` et \`fichier\``);
  if (declare.includes('..') || declare.startsWith('/')) throw new ErreurDeContenu(`${ou} : \`${declare}\` sort du dossier`);
  const md = /\.md$/i.test(declare);
  if (md && !fichiers.has(declare)) throw new ErreurDeContenu(`${ou} : \`${declare}\` n'existe pas`);
  const fichier = md ? declare.replace(/\.md$/i, '') : declare;
  const formats = formatsDe(fichier, fichiers);
  if (!md && !formats.length) throw new ErreurDeContenu(`${ou} : aucun PDF pour \`${fichier}\``);
  return { titre, description: chaine(d.description), fichier, texte: md ? declare : null, formats };
}

/**
 * **Une publication**, depuis son `publication.md` et la liste des fichiers
 * de son dossier. Une erreur nomme la publication : le site ne se
 * construit pas à moitié.
 */
export function lireLaPublication(id: string, source: string, fichiers: ReadonlySet<string>): Publication {
  const ou = `${id}/publication.md`;
  if (!ID.test(id)) throw new ErreurDeContenu(`${id} : un nom de dossier en minuscules, chiffres et tirets`);
  const { entete, corps } = separerEntete(source);
  if (!entete?.donnees) throw new ErreurDeContenu(`${ou} : ${entete?.erreur?.message ?? 'pas d’en-tête'}`);
  // Un texte se lit Sur site comme document de la publication : la fiche n'en porte pas.
  if (corps.trim()) throw new ErreurDeContenu(`${ou} : la fiche n'a pas de corps ; le texte va dans un document \`.md\``);
  const d = entete.donnees;
  const titre = chaine(d.titre);
  if (!titre) throw new ErreurDeContenu(`${ou} : \`titre\` manque`);

  const sections: Section[] = [];
  const libres: Document[] = [];
  for (const e of Array.isArray(d.documents) ? d.documents : []) {
    const x = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
    if ('section' in x) {
      const t = chaine(x.section);
      if (!t) throw new ErreurDeContenu(`${ou} : une section sans titre`);
      const docs = (Array.isArray(x.documents) ? x.documents : []).map((y) => lireLeDocument(y, fichiers, ou));
      sections.push({ titre: t, description: chaine(x.description), documents: docs });
    } else {
      libres.push(lireLeDocument(x, fichiers, ou));
    }
  }
  if (libres.length) sections.unshift({ titre: '', description: null, documents: libres });

  const rang = Number(d.rang);
  return {
    id,
    titre,
    surtitre: chaine(d.surtitre),
    description: chaine(d.description),
    rang: Number.isFinite(rang) ? rang : 0,
    sections
  };
}

/** Les publications, par rang puis par titre. */
export function rangerLesPublications(liste: readonly Publication[]): Publication[] {
  return [...liste].sort((a, b) => a.rang - b.rang || a.titre.localeCompare(b.titre, 'fr'));
}
