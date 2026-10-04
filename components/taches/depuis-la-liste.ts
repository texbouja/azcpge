"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * **Arriver d'une tâche, et y revenir** (0.29, lot 5). Un lien de *Mes
 * tâches* désigne une fenêtre (`?seance=`, `?creneau=`…) et porte
 * `retour=/sis/taches` ; l'écran d'arrivée ouvre la fenêtre, et quand elle se
 * ferme — faite ou abandonnée — `revenir()` ramène à la liste. Sans retour,
 * il retire les paramètres de l'adresse : la fenêtre ne se rouvre pas au
 * rechargement.
 *
 * Le retour n'accepte qu'un chemin du site : un lien forgé ne mène pas
 * ailleurs.
 */
export function useDepuisLaListe() {
  const parametres = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const brut = parametres?.get("retour") ?? null;
  const retour = brut && brut.startsWith("/") && !brut.startsWith("//") ? brut : null;

  const revenir = useCallback(() => {
    if (retour) router.push(retour as never);
    else router.replace(pathname as never);
  }, [retour, router, pathname]);

  const parametre = useCallback((nom: string) => parametres?.get(nom) ?? null, [parametres]);

  return { parametre, retour, revenir };
}
