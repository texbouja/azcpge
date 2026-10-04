/**
 * **Corriger une ligne du colloscope** (chantier 0.22, lot 3.1) — ce qui se
 * lit de la modale, et ce qui se refuse.
 *
 * Une ligne porte sa rotation (un groupe par colonne du cycle) et ses
 * créneaux. Ce qui n'est pas fixé reste nul, comme à l'import : `A DEF`.
 *
 * Pur : rien ici ne touche la base. Les ensembles connus viennent de
 * l'appelant.
 */
import { groupeDeColle } from '@/lib/sis/groupe-colle';

export interface CreneauCorrige {
  /** L'identifiant d'un créneau gardé ; absent pour un créneau ajouté. */
  id: string | null;
  matiereId: string;
  colleurId: string | null;
  /** 1 = lundi … 7 = dimanche. */
  jour: number | null;
  /** Heure murale `HH:MM`. */
  debut: string | null;
  salle: string | null;
}

export interface LigneCorrigee {
  rotation: string[];
  creneaux: CreneauCorrige[];
}

export interface Connus {
  colonnes: number;
  /** Les groupes que portent les élèves de la classe. */
  groupes: ReadonlySet<string>;
  matieres: ReadonlySet<string>;
  /** Par matière, qui peut la coller. */
  colleurs: ReadonlyMap<string, ReadonlySet<string>>;
  /** Les créneaux de cette ligne : un identifiant étranger ne se corrige pas ici. */
  creneaux: ReadonlySet<string>;
}

export type LectureDeLigne = { ok: true; ligne: LigneCorrigee } | { ok: false; error: string; champs: string[] };

/** Trois créneaux se partagent une ligne en 2026-2027 ; quatre laisse la marge. */
export const MAX_CRENEAUX = 4;

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const refus = (error: string, champ: string): LectureDeLigne => ({ ok: false, error, champs: [champ] });

export function lireLaLigne(corps: Record<string, unknown>, connus: Connus): LectureDeLigne {
  const brute = Array.isArray(corps.rotation) ? corps.rotation : [];
  if (brute.length !== connus.colonnes) return refus('rotation_incomplete', 'rotation');

  const rotation: string[] = [];
  for (const [i, g] of brute.entries()) {
    const lu = groupeDeColle(texte(g));
    if (!lu.ok || !lu.valeur || !connus.groupes.has(lu.valeur)) return refus('groupe_colle_inconnu', `rotation.${i}`);
    rotation.push(lu.valeur);
  }

  const bruts = Array.isArray(corps.creneaux) ? corps.creneaux : [];
  if (bruts.length === 0 || bruts.length > MAX_CRENEAUX) return refus('creneaux_nombre', 'creneaux');

  const creneaux: CreneauCorrige[] = [];
  for (const [i, b] of bruts.entries()) {
    const c = (b ?? {}) as Record<string, unknown>;
    const id = texte(c.id) || null;
    if (id && (!connus.creneaux.has(id) || creneaux.some((x) => x.id === id))) return refus('introuvable', `creneaux.${i}`);

    const lu = lireLeCreneau(c, connus, `creneaux.${i}.`);
    if (!lu.ok) return lu;
    creneaux.push({ id, ...lu.creneau });
  }

  return { ok: true, ligne: { rotation, creneaux } };
}

type LectureDeCreneau = { ok: true; creneau: Omit<CreneauCorrige, 'id'> } | { ok: false; error: string; champs: string[] };

/** Un créneau, tel que la modale d'une ligne et celle d'une colle l'envoient. */
function lireLeCreneau(c: Record<string, unknown>, connus: Pick<Connus, 'matieres' | 'colleurs'>, prefixe: string): LectureDeCreneau {
  const non = (error: string, champ: string): LectureDeCreneau => ({ ok: false, error, champs: [`${prefixe}${champ}`] });

  const matiereId = texte(c.matiereId);
  if (!connus.matieres.has(matiereId)) return non('matiere_inconnue', 'matiereId');

  const colleurId = texte(c.colleurId) || null;
  if (colleurId && !connus.colleurs.get(matiereId)?.has(colleurId)) return non('colleur_hors_matiere', 'colleurId');

  const jour = c.jour === null || c.jour === undefined || c.jour === '' ? null : Number(c.jour);
  if (jour !== null && !(Number.isInteger(jour) && jour >= 1 && jour <= 7)) return non('jour_invalide', 'jour');

  const debut = texte(c.debut) || null;
  if (debut !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(debut)) return non('heure_invalide', 'debut');

  return { ok: true, creneau: { matiereId, colleurId, jour, debut, salle: texte(c.salle).slice(0, 60) || null } };
}

// ------------------------------------------------------------ une colle seule

export interface ColleAjoutee {
  /** Le groupe de la première semaine du cycle. */
  groupe: string;
  creneau: Omit<CreneauCorrige, 'id'>;
}

export type LectureDeColle = { ok: true; colle: ColleAjoutee } | { ok: false; error: string; champs: string[] };

/** **Une colle ajoutée à la main** (0.22.3) : un créneau, et le groupe qui l'ouvre. */
export function lireLaColle(corps: Record<string, unknown>, connus: Pick<Connus, 'groupes' | 'matieres' | 'colleurs'>): LectureDeColle {
  const g = groupeDeColle(texte(corps.groupe));
  if (!g.ok || !g.valeur || !connus.groupes.has(g.valeur)) return { ok: false, error: 'groupe_colle_inconnu', champs: ['groupe'] };

  const lu = lireLeCreneau(corps, connus, '');
  return lu.ok ? { ok: true, colle: { groupe: g.valeur, creneau: lu.creneau } } : lu;
}

const numero = (g: string) => Number(/\d+$/.exec(g)?.[0] ?? NaN);

/** Les groupes dans l'ordre de leur numéro : `G2` avant `G10`. */
export function groupesEnOrdre(groupes: Iterable<string>): string[] {
  return [...groupes].sort((a, b) => numero(a) - numero(b) || a.localeCompare(b, 'fr'));
}

/**
 * **La rotation d'une colle qui commence par ce groupe** (0.22.3).
 *
 * Une ligne du colloscope commence déjà par lui : c'est sa rotation, telle
 * que le staff l'a écrite. Sinon, la rotation circulaire — celle de tous
 * les colloscopes du centre — sur les groupes de la classe, dans l'ordre de
 * leur numéro : `G3 G4 … G1 G2`.
 */
export function rotationDeduite(
  groupe: string,
  groupes: Iterable<string>,
  colonnes: number,
  lignes: ReadonlyArray<{ rotation: readonly string[] }>
): { rotation: string[]; ligne: number | null } {
  const i = lignes.findIndex((l) => l.rotation[0] === groupe);
  if (i >= 0) return { rotation: [...lignes[i].rotation], ligne: i };

  const ordre = groupesEnOrdre(groupes);
  const depart = Math.max(0, ordre.indexOf(groupe));
  return { rotation: Array.from({ length: colonnes }, (_, k) => ordre[(depart + k) % ordre.length]), ligne: null };
}
