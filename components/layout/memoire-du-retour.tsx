"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { accueilDe, estUnePage } from "@/lib/accueil";
import { useSettingsStore } from "@/stores/settings-store";

/**
 * **Où revenir en quittant les Paramètres** — le dernier écran ouvert hors
 * d'eux, quelle que soit la porte par laquelle on y est entré (menu du
 * compte, courrier, contacts, lien profond). Les Paramètres se referment
 * alors comme une modale, au lieu de ramener au courrier (Sadik, 28 sept.).
 *
 * Gardé dans l'onglet (`sessionStorage`) : un confort, qui peut manquer —
 * sans lui, on revient à la page d'accueil choisie (`accueilDe`).
 */
const CLE = "azcpge.retour-hors-parametres";

export function lireLeRetour(): string {
  try {
    return sessionStorage.getItem(CLE) || accueilDe(useSettingsStore.getState().pageDAccueil);
  } catch {
    return accueilDe(useSettingsStore.getState().pageDAccueil);
  }
}

export function MemoireDuRetour() {
  const chemin = usePathname();
  useEffect(() => {
    // Une page de passage (connexion, invitation…) ne se garde pas : y
    // revenir mènerait à une page morte.
    if (!estUnePage(chemin)) return;
    try {
      sessionStorage.setItem(CLE, `${chemin}${window.location.search}`);
    } catch {
      /* stockage indisponible : le retour ira à la porte du socle */
    }
  }, [chemin]);
  return null;
}
