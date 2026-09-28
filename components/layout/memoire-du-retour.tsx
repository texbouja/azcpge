"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * **Où revenir en quittant les Paramètres** — le dernier écran ouvert hors
 * d'eux, quelle que soit la porte par laquelle on y est entré (menu du
 * compte, courrier, contacts, lien profond). Les Paramètres se referment
 * alors comme une modale, au lieu de ramener au courrier (Sadik, 28 sept.).
 *
 * Gardé dans l'onglet (`sessionStorage`) : un confort, qui peut manquer —
 * sans lui, on revient à l'écran par défaut de l'application.
 */
const CLE = "azcpge.retour-hors-parametres";

/**
 * **L'écran par défaut de l'application** : *Ma fiche* du SIS (Sadik,
 * 28 sept.), en attendant de le choisir selon le rôle.
 */
export const ECRAN_PAR_DEFAUT = "/sis/fiche";

export function lireLeRetour(): string {
  try {
    return sessionStorage.getItem(CLE) || ECRAN_PAR_DEFAUT;
  } catch {
    return ECRAN_PAR_DEFAUT;
  }
}

export function MemoireDuRetour() {
  const chemin = usePathname();
  useEffect(() => {
    if (chemin.startsWith("/settings")) return;
    try {
      sessionStorage.setItem(CLE, `${chemin}${window.location.search}`);
    } catch {
      /* stockage indisponible : le retour ira à l'écran par défaut */
    }
  }, [chemin]);
  return null;
}
