/**
 * **Les programmes officiels, lus en entrées** (chantier 0.25.1) — ce que
 * le cahier de textes propose quand le professeur écrit le contenu du jour.
 *
 * Le corpus est celui d'azprose, copié tel quel dans `data/programmes/`
 * (`scripts/importer-programmes.sh`). Sa forme est normée par son guide :
 * un front matter (`id`, `filiere`, `matiere`, `niveau`), des chapitres
 * (`##`), des paragraphes (`###`), **une puce de premier niveau par notion**,
 * ses capacités indentées dessous, et des intitulés en gras qui la bornent.
 *
 * Ce qu'on en retient (Sadik, 1ᵉʳ oct.) :
 * - les **titres** de chapitres et de paragraphes, et les **notions** ;
 * - **jamais ce qui est hors programme** — et c'est le corpus qui le
 *   garantit : un `**Hors programme.**` ne retranche que **ce qu'il énonce**
 *   (« la démonstration du théorème de d'Alembert-Gauss »), jamais la notion
 *   qui le précède, qui reste au programme (guide du corpus, § 5). Le hors
 *   programme ne vit que dans les intitulés, qui ne se proposent pas ;
 * - une notion assortie d'une limite ou non exigible garde sa mention.
 *
 * La lecture est pure ; le chargement, mis en cache, lit le dossier une fois.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Programme {
  id: string;
  /** Les classes telles que les nomment les enseignants : `MPSI`, `MP`… */
  filiere: string[];
  /** L'identifiant de la matière dans le SIS. */
  matiereId: string;
  /** 1, 2, ou nul quand le programme couvre les deux années. */
  niveau: number | null;
}

export type MentionDeNotion = 'limite' | 'non_exigible';

export interface EntreeDuProgramme {
  programme: string;
  genre: 'titre' | 'notion';
  /** Tel qu'écrit dans le programme, formules `$…$` comprises. */
  texte: string;
  /** Le chapitre, puis le paragraphe, où elle se trouve. */
  chemin: string[];
  mention: MentionDeNotion | null;
}

/** La matière du corpus, en identifiant du SIS. */
const MATIERES: Record<string, string> = {
  'sciences industrielles': 'sciences_de_l_ingenieur'
};

/** Ce qui n'est pas du programme : la légende du fichier. */
const SECTIONS_ECARTEES = new Set(['Comment lire ce document']);

function lireLeFrontMatter(lignes: string[]): { programme: Programme | null; fin: number } {
  if (lignes[0]?.trim() !== '---') return { programme: null, fin: 0 };
  const fin = lignes.indexOf('---', 1);
  if (fin < 0) return { programme: null, fin: 0 };
  const champs = new Map<string, string>();
  for (const l of lignes.slice(1, fin)) {
    const m = /^([a-z_]+):\s*(.*?)\s*(#.*)?$/.exec(l);
    if (m) champs.set(m[1], m[2].replace(/^"(.*)"$/, '$1'));
  }
  const id = champs.get('id');
  const matiere = champs.get('matiere');
  if (!id || !matiere) return { programme: null, fin: fin + 1 };
  const filiere = (champs.get('filiere') ?? '')
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);
  const niveau = Number(champs.get('niveau'));
  return {
    programme: { id, filiere, matiereId: MATIERES[matiere] ?? matiere, niveau: Number.isFinite(niveau) && niveau > 0 ? niveau : null },
    fin: fin + 1
  };
}

const MENTION = /^\s*\*\*(Hors programme|Limite|Non exigible)\.\*\*/;

/** Un programme et ses entrées, lus d'un fichier du corpus. */
export function lireLeProgramme(markdown: string): { programme: Programme; entrees: EntreeDuProgramme[] } | null {
  const lignes = markdown.replace(/\r\n?/g, '\n').split('\n');
  const { programme, fin } = lireLeFrontMatter(lignes);
  if (!programme) return null;

  const entrees: EntreeDuProgramme[] = [];
  let chapitre = '';
  let paragraphe = '';
  let ecarte = false;
  let dansLeCode = false;
  // La notion en cours : son texte s'allonge de ses lignes de suite, ses
  // intitulés se lisent jusqu'à la notion ou au titre suivant.
  let courante: { texte: string[]; mentions: Set<string>; suite: boolean } | null = null;

  const clore = () => {
    if (!courante) return;
    const { texte, mentions } = courante;
    courante = null;
    entrees.push({
      programme: programme.id,
      genre: 'notion',
      texte: texte.join(' ').replace(/\s+/g, ' ').trim(),
      chemin: [chapitre, paragraphe].filter(Boolean),
      mention: mentions.has('Limite') ? 'limite' : mentions.has('Non exigible') ? 'non_exigible' : null
    });
  };

  for (const ligne of lignes.slice(fin)) {
    if (/^\s*```/.test(ligne)) {
      dansLeCode = !dansLeCode;
      continue;
    }
    if (dansLeCode) continue;

    const titre = /^(#{1,3})\s+(.*)$/.exec(ligne);
    if (titre) {
      clore();
      const niveau = titre[1].length;
      const nom = titre[2].trim();
      if (niveau === 1) continue;
      if (niveau === 2) {
        chapitre = nom;
        paragraphe = '';
        ecarte = SECTIONS_ECARTEES.has(nom);
      } else paragraphe = nom;
      if (!ecarte) entrees.push({ programme: programme.id, genre: 'titre', texte: nom, chemin: niveau === 2 ? [] : [chapitre], mention: null });
      continue;
    }
    if (ecarte) continue;

    if (/^- /.test(ligne)) {
      clore();
      courante = { texte: [ligne.slice(2)], mentions: new Set(), suite: true };
      continue;
    }
    if (!courante) continue;
    const mention = MENTION.exec(ligne);
    if (mention) {
      courante.mentions.add(mention[1]);
      courante.suite = false;
      continue;
    }
    // La suite d'une notion : ses lignes en retrait, avant tout blanc, toute
    // capacité, toute citation. Le reste lui appartient sans en être le texte.
    if (!ligne.trim() || /^\s+- /.test(ligne) || /^\s*>/.test(ligne) || /^\s*\|/.test(ligne)) {
      courante.suite = false;
      continue;
    }
    if (courante.suite && /^\s{2,}\S/.test(ligne)) courante.texte.push(ligne.trim());
  }
  clore();
  return { programme, entrees };
}

// ------------------------------------------------------------- le corpus

const DOSSIER = process.env.PROGRAMMES_DIR ?? join(process.cwd(), 'data', 'programmes');
let corpus: Array<{ programme: Programme; entrees: EntreeDuProgramme[] }> | null = null;

/** Le corpus entier, lu une fois. Un fichier illisible est écarté, pas fatal. */
export function lireLeCorpus(dossier = DOSSIER): Array<{ programme: Programme; entrees: EntreeDuProgramme[] }> {
  if (corpus && dossier === DOSSIER) return corpus;
  let fichiers: string[] = [];
  try {
    fichiers = readdirSync(dossier).filter((f) => f.endsWith('.md'));
  } catch {
    fichiers = [];
  }
  const lus = fichiers
    .map((f) => {
      try {
        return lireLeProgramme(readFileSync(join(dossier, f), 'utf8'));
      } catch {
        return null;
      }
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (dossier === DOSSIER) corpus = lus;
  return lus;
}

/**
 * **Le programme d'un cours** : la matière dit le fichier, la classe dit
 * l'année — son niveau (`MP`, `MPSI`) figure parmi les classes du programme.
 * Aucun, pour une classe que le corpus ne couvre pas (ECS).
 */
export function programmesDuCours(matiereId: string, niveauDeLaClasse: string, dossier?: string) {
  return lireLeCorpus(dossier).filter((p) => p.programme.matiereId === matiereId && p.programme.filiere.includes(niveauDeLaClasse));
}
