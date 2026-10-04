"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { accueilDe } from "@/lib/accueil";
import { useSettingsStore } from "@/stores/settings-store";

/**
 * **La porte d'entrée de l'onglet** (Sadik, 4 oct.). La racine du site est
 * le courrier (Bulwark) : l'application installée y démarre, une adresse
 * tapée ou un favori y mène, sans passer par la connexion qui, elle, mène à
 * la porte. Au premier écran d'un onglet, la racine nue cède donc la place à
 * la page d'accueil choisie. Ensuite, la racine reste le courrier : le rail
 * y mène, et c'est voulu.
 *
 * Gardé dans l'onglet (`sessionStorage`) : sans stockage, aucune redirection.
 */
const CLE = "azcpge.porte-passee";

export function PorteDEntree() {
  const chemin = usePathname();
  const router = useRouter();

  useEffect(() => {
    let premiere = false;
    try {
      premiere = !sessionStorage.getItem(CLE);
      sessionStorage.setItem(CLE, "1");
    } catch {
      return;
    }
    if (!premiere || chemin !== "/" || window.location.search || window.location.hash) return;
    // Lu en direct, pas par le crochet : pendant l'hydratation, zustand rend
    // l'état initial du magasin (celui du serveur), et le choix gardé
    // n'arriverait qu'au rendu suivant — après cet effet unique.
    const accueil = accueilDe(useSettingsStore.getState().pageDAccueil);
    if (accueil !== "/") router.replace(accueil as never);
    // Une fois par onglet : la première page seule décide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
