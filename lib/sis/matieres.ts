/**
 * **Les matières du centre** (chantier 0.02.11) — ce qui se décide avant
 * d'écrire : un nom, un nom court, sans doublon. Pur.
 *
 * Une matière se renomme partout d'un coup : ses lignes ne portent que son
 * identifiant, et se lisent par jointure. Seule sa **clé de groupes** reste :
 * les groupes Stalwart du LMS (`maths-mpsi`) et les dossiers des espaces
 * communs en dérivent, et un nom court changé les aurait défaits.
 */
import { partieLocale } from '@/lib/lms/groupes';

export const NOM_MAX = 60;
export const NOM_COURT_MAX = 16;

export interface Matiere {
  id: string;
  nom: string;
  nomCourt: string;
  cle: string | null;
}

export type RefusDeMatiere = 'nom_vide' | 'nom_long' | 'nom_court_vide' | 'nom_court_long' | 'nom_pris' | 'nom_court_pris' | 'cle_prise';

const espaces = (s: string) => s.replace(/\s+/g, ' ').trim();
const meme = (a: string, b: string) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr');

/** La clé de groupes d'une matière : figée, ou son nom court tant qu'elle n'a pas été renommée. */
export function cleDeGroupes(m: Pick<Matiere, 'cle' | 'nomCourt'>): string {
  return m.cle ?? m.nomCourt;
}

/**
 * Le nom et le nom court voulus pour `id` (absent : une matière neuve),
 * nettoyés, ou le motif du refus. Une matière neuve ne prend pas une clé de
 * groupes déjà tenue : deux matières se partageraient un groupe.
 */
export function examinerLaMatiere(
  existantes: Matiere[],
  voulue: { id?: string; nom: string; nomCourt: string }
): { ok: true; nom: string; nomCourt: string } | { ok: false; refus: RefusDeMatiere } {
  const nom = espaces(voulue.nom);
  const nomCourt = espaces(voulue.nomCourt);
  if (!nom) return { ok: false, refus: 'nom_vide' };
  if (nom.length > NOM_MAX) return { ok: false, refus: 'nom_long' };
  if (!nomCourt || !partieLocale(nomCourt)) return { ok: false, refus: 'nom_court_vide' };
  if (nomCourt.length > NOM_COURT_MAX) return { ok: false, refus: 'nom_court_long' };
  const autres = existantes.filter((m) => m.id !== voulue.id);
  if (autres.some((m) => meme(m.nom, nom))) return { ok: false, refus: 'nom_pris' };
  if (autres.some((m) => meme(m.nomCourt, nomCourt))) return { ok: false, refus: 'nom_court_pris' };
  if (!voulue.id && autres.some((m) => partieLocale(cleDeGroupes(m)) === partieLocale(nomCourt))) return { ok: false, refus: 'cle_prise' };
  return { ok: true, nom, nomCourt };
}

/** L'identifiant d'une matière neuve, tiré de son nom : `Sciences de l'ingénieur` → `sciences_de_l_ingenieur`. */
export function identifiantNeuf(existantes: Pick<Matiere, 'id'>[], nom: string): string {
  const base = partieLocale(nom).replace(/-/g, '_') || 'matiere';
  const pris = new Set(existantes.map((m) => m.id));
  if (!pris.has(base)) return base;
  for (let i = 2; ; i++) if (!pris.has(`${base}_${i}`)) return `${base}_${i}`;
}
