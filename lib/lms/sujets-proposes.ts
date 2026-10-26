import { separerEntete } from '@/lib/lms/entete';

/**
 * **Les sujets proposés** (chantier 0.64.1) — un professeur propose un
 * sujet, sisadmin@ le publie ou le renvoie. La proposition désigne des
 * fichiers des Files de son auteur — le `.md` *Sur site*, des PDF — sans les
 * copier ; publiée, elle devient un dossier sous la racine des sujets :
 * `<Matière>/<Concours> <Session> — <Épreuve>/`, son `Sujet.md` et ses PDF.
 *
 * Pur : ni base, ni Files.
 */
export type EtatDeProposition = 'en_attente' | 'publiee' | 'renvoyee' | 'retiree';

export interface FicheProposee {
  matiere: string;
  concours: string;
  filiere: string | null;
  session: number;
  epreuve: string;
  titre: string | null;
  resume: string;
  chapitres: string[];
}

export interface PropositionLue extends FicheProposee {
  /** Le FileNode du `.md`, dans les Files de l'auteur ; nul : des PDF seuls. */
  document: string | null;
  pdfs: Array<{ noeud: string; nom: string }>;
}

const MAX_PDFS = 10;
const chaine = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : null);

/** **Ce que le formulaire envoie**, lu et borné ; les champs fautifs nommés. Pur. */
export function lireLaProposition(corps: Record<string, unknown>): { ok: true; proposition: PropositionLue } | { ok: false; champs: string[] } {
  const matiere = chaine(corps.matiere, 80);
  const concours = chaine(corps.concours, 60);
  const epreuve = chaine(corps.epreuve, 80);
  const session = Number(corps.session);
  // Le résumé garde ses retours à la ligne : quelques lignes, pas un texte.
  const resume = typeof corps.resume === 'string' && corps.resume.trim() ? corps.resume.trim().slice(0, 1200) : null;
  const document = chaine(corps.document, 200);
  const pdfs = Array.isArray(corps.pdfs)
    ? corps.pdfs
        .map((p) => p as Record<string, unknown>)
        .map((p) => ({ noeud: chaine(p?.noeud, 200), nom: chaine(p?.nom, 200) }))
        .filter((p): p is { noeud: string; nom: string } => !!p.noeud && !!p.nom && /\.pdf$/i.test(p.nom))
    : [];
  const champs = [
    !matiere && 'matiere',
    !concours && 'concours',
    !epreuve && 'epreuve',
    !(Number.isInteger(session) && session >= 1900 && session <= 2100) && 'session',
    !resume && 'resume',
    !document && !pdfs.length && 'fichiers',
    pdfs.length > MAX_PDFS && 'pdfs'
  ].filter((c): c is string => !!c);
  if (champs.length) return { ok: false, champs };
  const chapitres = Array.isArray(corps.chapitres) ? [...new Set(corps.chapitres.map((c) => chaine(c, 200)).filter((c): c is string => !!c))].slice(0, 20) : [];
  return {
    ok: true,
    proposition: {
      matiere: matiere!,
      concours: concours!,
      filiere: chaine(corps.filiere, 20),
      session,
      epreuve: epreuve!,
      titre: chaine(corps.titre, 200),
      resume: resume!,
      chapitres,
      document,
      pdfs: [...new Map(pdfs.map((p) => [p.noeud, p])).values()]
    }
  };
}

/** **Le dossier du sujet publié** : `X-ENS 2026 — Maths A`, comme ceux déjà posés ; ni `/` ni `\`. Pur. */
export function dossierDuSujet(f: Pick<FicheProposee, 'concours' | 'session' | 'epreuve'>): string {
  return `${f.concours} ${f.session} — ${f.epreuve}`.replace(/[/\\]/g, '-');
}

/** Une valeur YAML sûre : la forme entre guillemets doubles est celle de JSON. */
const yaml = (v: string) => JSON.stringify(v);

/**
 * **Le `Sujet.md` publié** : l'en-tête écrit depuis la fiche — la seule qui
 * fasse foi, l'auteur ne la reprend pas dans son fichier —, puis le texte de
 * l'auteur, débarrassé de son propre en-tête. Pur.
 */
export function sujetMd(f: FicheProposee, redacteur: string, texte: string): string {
  const lignes = [
    '---',
    `concours: ${yaml(f.concours)}`,
    ...(f.filiere ? [`filiere: ${yaml(f.filiere)}`] : []),
    `session: ${f.session}`,
    `epreuve: ${yaml(f.epreuve)}`,
    ...(f.titre ? [`titre: ${yaml(f.titre)}`] : []),
    `resume: ${yaml(f.resume)}`,
    `redacteur: ${yaml(redacteur)}`,
    ...(f.chapitres.length ? ['chapitres:', ...f.chapitres.map((c) => `  - ${yaml(c)}`)] : []),
    '---'
  ];
  const corps = separerEntete(texte.replace(/\r\n?/g, '\n')).corps.trim();
  return `${lignes.join('\n')}\n${corps ? `\n${corps}\n` : ''}`;
}
