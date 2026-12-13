import { separerEntete } from '@/lib/lms/entete';

/**
 * **Le contenu de l'espace public** (chantier 0.98) — un dossier hors du
 * dépôt. Une publication est un dossier qui porte un `publication.md`,
 * comme un sujet porte son `Sujet.md` (0.64) : son en-tête est la fiche,
 * son corps le texte *Sur site* ; ses PDF sont les documents que la fiche
 * range.
 *
 * Un document se déclare par le nom de son fichier sans extension
 * (`sujets/suites`) ; il a un format par fichier trouvé —
 * `suites_phone.pdf`, `suites_tablet.pdf`, `suites_print.pdf` —, ou un
 * seul, `suites.pdf`.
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
  /** Le texte *Sur site*, s'il y en a un. */
  texte: string | null;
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

/** Les formats d'un document parmi les PDF du dossier (chemins relatifs, `/`). */
export function formatsDe(fichier: string, pdf: ReadonlySet<string>): Document['formats'] {
  const trouves = FORMATS.filter((f) => pdf.has(`${fichier}_${f.id}.pdf`)).map((f) => ({ format: f.id as Format, chemin: `${fichier}_${f.id}.pdf` }));
  if (trouves.length) return trouves;
  return pdf.has(`${fichier}.pdf`) ? [{ format: 'unique', chemin: `${fichier}.pdf` }] : [];
}

function lireLeDocument(v: unknown, pdf: ReadonlySet<string>, ou: string): Document {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const titre = chaine(d.titre);
  const fichier = chaine(d.fichier);
  if (!titre || !fichier) throw new ErreurDeContenu(`${ou} : un document veut \`titre\` et \`fichier\``);
  if (fichier.includes('..') || fichier.startsWith('/')) throw new ErreurDeContenu(`${ou} : \`${fichier}\` sort du dossier`);
  const formats = formatsDe(fichier, pdf);
  if (!formats.length) throw new ErreurDeContenu(`${ou} : aucun PDF pour \`${fichier}\``);
  return { titre, description: chaine(d.description), fichier, formats };
}

/**
 * **Une publication**, depuis son `publication.md` et la liste des PDF de
 * son dossier. Une erreur nomme la publication : le site ne se construit
 * pas à moitié.
 */
export function lireLaPublication(id: string, source: string, pdf: ReadonlySet<string>): Publication {
  const ou = `${id}/publication.md`;
  if (!ID.test(id)) throw new ErreurDeContenu(`${id} : un nom de dossier en minuscules, chiffres et tirets`);
  const { entete, corps } = separerEntete(source);
  if (!entete?.donnees) throw new ErreurDeContenu(`${ou} : ${entete?.erreur?.message ?? 'pas d’en-tête'}`);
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
      const docs = (Array.isArray(x.documents) ? x.documents : []).map((y) => lireLeDocument(y, pdf, ou));
      sections.push({ titre: t, description: chaine(x.description), documents: docs });
    } else {
      libres.push(lireLeDocument(x, pdf, ou));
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
    texte: corps.trim() ? corps : null,
    sections
  };
}

/** Les publications, par rang puis par titre. */
export function rangerLesPublications(liste: readonly Publication[]): Publication[] {
  return [...liste].sort((a, b) => a.rang - b.rang || a.titre.localeCompare(b.titre, 'fr'));
}
