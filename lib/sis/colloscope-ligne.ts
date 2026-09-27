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

    const matiereId = texte(c.matiereId);
    if (!connus.matieres.has(matiereId)) return refus('matiere_inconnue', `creneaux.${i}.matiereId`);

    const colleurId = texte(c.colleurId) || null;
    if (colleurId && !connus.colleurs.get(matiereId)?.has(colleurId)) {
      return refus('colleur_hors_matiere', `creneaux.${i}.colleurId`);
    }

    const jour = c.jour === null || c.jour === undefined || c.jour === '' ? null : Number(c.jour);
    if (jour !== null && !(Number.isInteger(jour) && jour >= 1 && jour <= 7)) return refus('jour_invalide', `creneaux.${i}.jour`);

    const debut = texte(c.debut) || null;
    if (debut !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(debut)) return refus('heure_invalide', `creneaux.${i}.debut`);

    creneaux.push({ id, matiereId, colleurId, jour, debut, salle: texte(c.salle).slice(0, 60) || null });
  }

  return { ok: true, ligne: { rotation, creneaux } };
}
