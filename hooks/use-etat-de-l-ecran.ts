"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import type { Filtre } from "@/components/lms/champ-de-filtres";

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
  const liste = useMemo(() => (brute ? brute.split(",").filter(Boolean) : []), [brute]);
  const poserListe = useCallback((valeurs: string[]) => poser(valeurs.join(",")), [poser]);
  return [liste, poserListe];
}

/** Une valeur qui peut manquer (une semaine non choisie, aucune fiche ouverte) : `null` hors de l'adresse. */
export function useEtatFacultatifDeLEcran(cle: string): [string | null, (valeur: string | null) => void] {
  const [brute, poser] = useEtatDeLEcran(cle);
  const poserFacultatif = useCallback((v: string | null) => poser(v ?? ""), [poser]);
  return [brute || null, poserFacultatif];
}

/**
 * Les filtres d'un `ChampDeFiltres` : `critère:valeur`, séparés par des
 * virgules ; la valeur encodée, pour qu'une virgule ou un deux-points y passe.
 */
export function useFiltresDeLEcran<C extends string>(cle = "filtres"): [Filtre<C>[], (filtres: Filtre<C>[]) => void] {
  const [brute, poser] = useEtatDeLEcran(cle);
  const filtres = useMemo(
    () =>
      brute
        .split(",")
        .filter((x) => x.includes(":"))
        .map((x) => {
          const i = x.indexOf(":");
          return { critere: x.slice(0, i) as C, valeur: decodeURIComponent(x.slice(i + 1)) };
        }),
    [brute]
  );
  const poserFiltres = useCallback((f: Filtre<C>[]) => poser(f.map((x) => `${x.critere}:${encodeURIComponent(x.valeur)}`).join(",")), [poser]);
  return [filtres, poserFiltres];
}
