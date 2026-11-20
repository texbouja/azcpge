import type { DroitEntree, PieceEntree } from '@/lib/lms/publications';

/**
 * **Ce que le navigateur envoie, lu sans lui faire confiance.** Les bornes
 * sont celles du métier : un titre se lit sur une ligne, une publication
 * porte quelques pièces, pas une bibliothèque.
 */
export const HEURE_MURALE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export const MAX_PIECES = 20;
/** Les compagnons d'un document (0.32.4) : ses images et son PDF. */
export const MAX_COMPAGNONS = 40;
const MAX_DROITS = 30;

export type Lecture<T> = { ok: true; valeur: T } | { ok: false; erreur: string; champ?: string };

const texte = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
};

export function lirePieces(brut: unknown, maintenant: string): Lecture<PieceEntree[]> {
  if (!Array.isArray(brut)) return { ok: true, valeur: [] };
  if (brut.length > MAX_PIECES) return { ok: false, erreur: 'trop_de_pieces', champ: 'pieces' };
  const pieces: PieceEntree[] = [];
  for (const p of brut as Array<Record<string, unknown>>) {
    const blobId = texte(p?.blobId, 200);
    const nom = texte(p?.nom, 200);
    if (!blobId || !nom) return { ok: false, erreur: 'piece_invalide', champ: 'pieces' };
    const programmeePour = p.programmeePour ? String(p.programmeePour) : null;
    if (programmeePour && (!HEURE_MURALE.test(programmeePour) || programmeePour <= maintenant)) {
      return { ok: false, erreur: 'heure_invalide', champ: 'pieces' };
    }
    const compagnons: NonNullable<PieceEntree['compagnons']> = [];
    if (Array.isArray(p.compagnons)) {
      if (p.compagnons.length > MAX_COMPAGNONS) return { ok: false, erreur: 'trop_de_pieces', champ: 'pieces' };
      for (const c of p.compagnons as Array<Record<string, unknown>>) {
        const cBlob = texte(c?.blobId, 200);
        const cNom = texte(c?.nom, 200);
        if (!cBlob || !cNom) return { ok: false, erreur: 'piece_invalide', champ: 'pieces' };
        compagnons.push({ blobId: cBlob, nom: cNom, type: typeof c.type === 'string' ? c.type : 'application/octet-stream' });
      }
    }
    pieces.push({
      blobId,
      nom,
      type: typeof p.type === 'string' ? p.type : 'application/octet-stream',
      programmeePour,
      ...(compagnons.length ? { compagnons } : {})
    });
  }
  return { ok: true, valeur: pieces };
}

export function lireDroits(brut: unknown, domaine: string): Lecture<DroitEntree[]> {
  if (!Array.isArray(brut)) return { ok: true, valeur: [] };
  if (brut.length > MAX_DROITS) return { ok: false, erreur: 'trop_de_droits', champ: 'droits' };
  const droits: DroitEntree[] = [];
  for (const d of brut as Array<Record<string, unknown>>) {
    const adresse = texte(d?.adresse, 200)?.toLowerCase();
    if (!adresse || !adresse.endsWith(`@${domaine}`)) return { ok: false, erreur: 'adresse_invalide', champ: 'droits' };
    if (d.acces !== 'lecture' && d.acces !== 'ecriture') return { ok: false, erreur: 'acces_invalide', champ: 'droits' };
    droits.push({ adresse, acces: d.acces });
  }
  return { ok: true, valeur: droits };
}

export interface ChampsPublication {
  categorieId: string;
  titre: string;
  description: string | null;
  programmeePour: string | null;
  prevenir: boolean;
  /** Absente : ouverte (0.20.7). */
  directionAccede: boolean;
  /** Absente : montrées (0194). */
  solutions: boolean;
}

export function lireChamps(corps: Record<string, unknown>, maintenant: string): Lecture<ChampsPublication> {
  const categorieId = texte(corps.categorieId, 50);
  if (!categorieId) return { ok: false, erreur: 'categorie_manquante', champ: 'categorieId' };
  const titre = texte(corps.titre, 200);
  if (!titre) return { ok: false, erreur: 'titre_manquant', champ: 'titre' };
  const description =
    typeof corps.description === 'string' && corps.description.trim() ? corps.description.trim().slice(0, 5000) : null;
  const programmeePour = corps.programmeePour ? String(corps.programmeePour) : null;
  if (programmeePour && (!HEURE_MURALE.test(programmeePour) || programmeePour <= maintenant)) {
    return { ok: false, erreur: 'heure_invalide', champ: 'programmeePour' };
  }
  return { ok: true, valeur: { categorieId, titre, description, programmeePour, prevenir: corps.prevenir === true, directionAccede: corps.directionAccede !== false, solutions: corps.solutions !== false } };
}
