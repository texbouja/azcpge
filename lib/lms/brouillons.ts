/**
 * **Le brouillon d'un document** (0.32.5) — le texte en cours, gardé par le
 * navigateur tant qu'il n'est pas enregistré : un rechargement, un autre
 * document ouvert entre-temps ne le perdent pas. Seul *Enregistrer* l'écrit
 * dans Files ; ce qui ne l'est pas ne quitte pas ce navigateur.
 *
 * Par compte et par document : deux comptes du même navigateur ne mêlent
 * pas leurs brouillons. Le stockage peut manquer (navigation privée) : tout
 * échoue alors en silence, et l'éditeur se comporte comme sans brouillon.
 */
const PREFIXE = 'azcpge.lms.brouillon';

export interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
  removeItem(cle: string): void;
}

const cle = (compte: string, document: string) => `${PREFIXE}:${compte.toLowerCase()}:${document}`;

const stockage = (): Stockage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function lireBrouillon(compte: string, document: string, s: Stockage | null = stockage()): string | null {
  try {
    return s?.getItem(cle(compte, document)) ?? null;
  } catch {
    return null;
  }
}

export function garderBrouillon(compte: string, document: string, texte: string, s: Stockage | null = stockage()): void {
  try {
    s?.setItem(cle(compte, document), texte);
  } catch {
    /* plein, ou interdit : le texte reste à l'écran */
  }
}

export function oublierBrouillon(compte: string, document: string, s: Stockage | null = stockage()): void {
  try {
    s?.removeItem(cle(compte, document));
  } catch {
    /* rien à oublier */
  }
}

/**
 * **Le texte à ouvrir** : le brouillon s'il diffère de ce qui est
 * enregistré — il reste alors à enregistrer —, sinon l'enregistré, et le
 * brouillon devenu inutile s'oublie. Pur, hors le stockage.
 */
export function texteAOuvrir(compte: string, document: string, enregistre: string, s: Stockage | null = stockage()): { texte: string; modifie: boolean } {
  const brouillon = lireBrouillon(compte, document, s);
  if (brouillon !== null && brouillon !== enregistre) return { texte: brouillon, modifie: true };
  if (brouillon !== null) oublierBrouillon(compte, document, s);
  return { texte: enregistre, modifie: false };
}
