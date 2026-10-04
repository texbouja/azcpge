"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { accueilDe, estUnePage, sansLaLangue } from "@/lib/accueil";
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
  let garde: string | null = null;
  try {
    garde = sessionStorage.getItem(CLE);
  } catch {
    /* stockage indisponible : la page d'accueil */
  }
  // Revalidé à la lecture : un onglet ouvert avant la correction peut garder
  // un chemin de passage, ou un chemin qui porte sa langue.
  return garde && estUnePage(garde) ? sansLaLangue(garde) : accueilDe(useSettingsStore.getState().pageDAccueil);
}

export function MemoireDuRetour() {
  const chemin = usePathname();
  useEffect(() => {
    // Une page de passage (connexion, invitation…) ne se garde pas : y
    // revenir mènerait à une page morte.
    const ici = sansLaLangue(`${chemin}${window.location.search}`);
    if (!estUnePage(ici)) return;
    try {
      sessionStorage.setItem(CLE, ici);
    } catch {
      /* stockage indisponible : le retour ira à la porte du socle */
    }
  }, [chemin]);
  return null;
}
