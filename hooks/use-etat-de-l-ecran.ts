"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

/**
 * **Ce qu'on regarde vit dans l'adresse** (0.11.1) : la vue, la classe, la
 * semaine, un filtre. *Précédent* et *Suivant* rouvrent l'écran tel qu'on
 * l'a laissé ; recharger aussi ; un lien copié montre la même chose.
 *
 * **Remplacer, jamais ajouter** : un filtre n'est pas un pas d'historique,
 * *Précédent* ramène à l'écran d'avant. La valeur par défaut ne s'écrit pas —
 * l'adresse d'un écran qu'on n'a pas touché reste nue.
 *
 * `replaceState(null, …)` : c'est ainsi que Next intègre l'écriture à son
 * routeur (il y recopie son propre état) et que `useSearchParams` la voit.
 * Un état non nul porteur du sien, il la laisserait passer sans la lire.
 */
export function useEtatDeLEcran(cle: string, defaut = ""): [string, (valeur: string) => void] {
  const valeur = useSearchParams()?.get(cle) ?? defaut;
  const poser = useCallback(
    (v: string) => {
      const url = new URL(window.location.href);
      if (v === defaut) url.searchParams.delete(cle);
      else url.searchParams.set(cle, v);
      if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    },
    [cle, defaut]
  );
  return [valeur, poser];
}

/** Une liste, écrite séparée par des virgules ; vide par défaut. */
export function useListeDeLEcran(cle: string): [string[], (valeurs: string[]) => void] {
  const [brute, poser] = useEtatDeLEcran(cle);
  const liste = brute ? brute.split(",").filter(Boolean) : [];
  const poserListe = useCallback((valeurs: string[]) => poser(valeurs.join(",")), [poser]);
  return [liste, poserListe];
}
