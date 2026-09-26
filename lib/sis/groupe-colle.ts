/**
 * **Le nom d'un groupe de colle, conformé** (chantier 0.22, lot 3).
 *
 * Le staff écrit `G2`, `g2`, `G 2` : c'est le même groupe. Le nom se conforme
 * à l'écriture — majuscules, sans espace — pour que l'inscription et la
 * rotation du colloscope se reconnaissent. Vide : pas de groupe.
 */
export function groupeDeColle(brut: string): { ok: true; valeur: string | null } | { ok: false } {
  const valeur = brut.normalize('NFC').replace(/\s+/g, '').toUpperCase();
  if (!valeur) return { ok: true, valeur: null };
  return valeur.length <= 20 ? { ok: true, valeur } : { ok: false };
}
