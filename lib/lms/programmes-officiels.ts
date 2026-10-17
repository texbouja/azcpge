import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { separerEntete } from '@/lib/lms/entete';

/**
 * **Les programmes officiels, à lire** (chantier 0.38) — le corpus de
 * `data/programmes/` (0.25.1), vu comme des documents : une fiche par
 * programme (sa filière dans le centre, sa classe, son année, sa matière, son
 * titre, sa source), et son texte tel quel.
 *
 * La filière du centre se déduit des classes que le programme déclare
 * (`filiere: [MP, MPI]`) : MPSI et MP font la filière MP. Un programme
 * d'aucune filière du centre n'a pas de fiche.
 */
export const FILIERES = [
  { nom: 'MP', classes: ['MPSI', 'MP'] },
  { nom: 'ECS', classes: ['ECS1', 'ECS2'] }
] as const;

/** Les matières, telles que le corpus les nomme, en noms d'affichage. */
const MATIERES: Record<string, { id: string; nom: string }> = {
  mathematiques: { id: 'mathematiques', nom: 'Mathématiques' },
  physique: { id: 'physique', nom: 'Physique' },
  chimie: { id: 'chimie', nom: 'Chimie' },
  informatique: { id: 'informatique', nom: 'Informatique' },
  'sciences industrielles': { id: 'sciences_de_l_ingenieur', nom: "Sciences industrielles de l'ingénieur" }
};

export interface FicheDeProgramme {
  id: string;
  filiere: string;
  /** La classe du centre qu'il couvre : `MPSI`, `MP`. */
  classe: string;
  /** 1ʳᵉ ou 2ᵉ année. */
  niveau: number;
  matiereId: string;
  matiere: string;
  /** Le titre du document (`# …`). */
  titre: string;
  source: string | null;
  /** Son nom dans *Files* : `Mathématiques — MPSI.md`. */
  nomDuFichier: string;
}

/** **La fiche d'un programme**, lue dans son en-tête et son titre ; nulle hors du centre. Pur. */
export function ficheDuProgramme(markdown: string): FicheDeProgramme | null {
  const { entete, corps } = separerEntete(markdown.replace(/\r\n?/g, '\n'));
  const d = entete?.donnees;
  if (!d || typeof d.id !== 'string') return null;
  const classes = (Array.isArray(d.filiere) ? d.filiere : [d.filiere]).map((c) => String(c).trim());
  const filiere = FILIERES.find((f) => f.classes.some((c) => classes.includes(c)));
  if (!filiere) return null;
  const classe = filiere.classes.find((c) => classes.includes(c))!;
  const matiere = MATIERES[String(d.matiere ?? '').trim()] ?? { id: String(d.matiere ?? ''), nom: String(d.matiere ?? '') };
  if (!matiere.id) return null;
  const niveau = Number(d.niveau) === 2 ? 2 : Number(d.niveau) === 1 ? 1 : filiere.classes.indexOf(classe as never) + 1;
  const titre = /^#\s+(.+)$/m.exec(corps)?.[1]?.trim() ?? `${matiere.nom} — ${classe}`;
  return {
    id: d.id,
    filiere: filiere.nom,
    classe,
    niveau,
    matiereId: matiere.id,
    matiere: matiere.nom,
    titre,
    source: typeof d.source === 'string' ? d.source : null,
    nomDuFichier: `${matiere.nom} — ${classe}.md`
  };
}

/** Le niveau, en mots : la valeur du filtre et de la carte. Pur. */
export const niveauEnMots = (n: number) => (n === 1 ? '1re année' : '2e année');

export interface ProgrammeOfficiel {
  fiche: FicheDeProgramme;
  texte: string;
}

const DOSSIER = process.env.PROGRAMMES_DIR ?? join(process.cwd(), 'data', 'programmes');
let lus: ProgrammeOfficiel[] | null = null;

/** **Les programmes du centre**, par filière, matière, année ; lus une fois. */
export function lesProgrammesOfficiels(dossier = DOSSIER): ProgrammeOfficiel[] {
  if (lus && dossier === DOSSIER) return lus;
  let fichiers: string[] = [];
  try {
    fichiers = readdirSync(dossier).filter((f) => f.endsWith('.md') && f !== 'README.md');
  } catch {
    fichiers = [];
  }
  const programmes = fichiers
    .flatMap((f) => {
      try {
        const texte = readFileSync(join(dossier, f), 'utf8');
        const fiche = ficheDuProgramme(texte);
        return fiche ? [{ fiche, texte }] : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.fiche.filiere.localeCompare(b.fiche.filiere) || a.fiche.matiere.localeCompare(b.fiche.matiere, 'fr') || a.fiche.niveau - b.fiche.niveau);
  if (dossier === DOSSIER) lus = programmes;
  return programmes;
}

/**
 * **Les programmes, tels que Files les porte** (0.61) — la copie se corrige
 * sur la plateforme et devient la source : chaque texte qu'elle a remplace
 * celui du dépôt, sa fiche relue ; l'identifiant reste celui du dépôt. Pur.
 */
export function avecLaCopie(programmes: readonly ProgrammeOfficiel[], copie: ReadonlyMap<string, string>): ProgrammeOfficiel[] {
  return programmes.map((p) => {
    const texte = copie.get(p.fiche.id);
    const fiche = texte === undefined ? null : ficheDuProgramme(texte);
    return fiche && texte !== undefined ? { fiche: { ...fiche, id: p.fiche.id }, texte } : p;
  });
}
