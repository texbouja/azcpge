import type { Acteur } from '@/lib/lms/acces';
import type { Ecrit } from '@/lib/lms/articles';
import { leDocument, lesFiles, lireLeTexte, ContenuRefuse } from '@/lib/lms/contenu';
import { acteurAuNomDe } from '@/lib/lms/documents-publies';

/**
 * **Un article lié à Contenu, à l'écriture** (chantier 0.32.15, lot 5) : le
 * document doit être celui de l'auteur, dans son `Contenu/` ; ses
 * étiquettes se tirent de son texte. Nul s'il n'y est pas. Un article sans
 * document passe tel quel.
 */
export async function avecSonDocument(base: Acteur['base'], auteur: string, ecrit: Ecrit): Promise<Ecrit | null> {
  if (!ecrit.document) return ecrit;
  const acteur = await acteurAuNomDe(base, auteur);
  const f = await lesFiles(acteur);
  try {
    const d = leDocument(f, ecrit.document);
    return { ...ecrit, texteDuDocument: await lireLeTexte(acteur, f, d.id) };
  } catch (e) {
    if (e instanceof ContenuRefuse) return null;
    throw e;
  }
}
