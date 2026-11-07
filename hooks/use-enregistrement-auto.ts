"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Ce que le pied d'une fenêtre d'édition montre de l'enregistrement. */
export type EtatDEnregistrement = "attente" | "en_cours" | "fait" | "local" | "echec" | null;

/** La pause après la dernière frappe, avant l'enregistrement. */
const PAUSE = 1500;

/**
 * **L'enregistrement automatique d'une fenêtre d'édition** (0.36.3, 0.34.7)
 * — une seule règle pour l'article et l'annonce : ce qui s'écrit
 * s'enregistre après la pause de la frappe, à la fermeture de la fenêtre, au
 * départ de l'écran ou de l'onglet ; *Publier* reste le geste de l'auteur.
 *
 * `ecrit` est ce qui s'enregistre ; il compte comme écrit dès que `pret`, et
 * tout écart à ce qui a été enregistré en dernier part. `ecrire` dit où :
 * au serveur (`"fait"`) ou sur l'appareil (`"local"`) ; `garder` y demande
 * une requête qui survit à la page (`keepalive`). `surLAppareil` : ce qui
 * reste se garde sur l'appareil, sans retenir le départ de l'onglet.
 */
export function useEnregistrementAuto<T>({
  ecrit,
  pret,
  ecrire,
  surLAppareil,
}: {
  ecrit: T;
  pret: boolean;
  ecrire: (corps: T, garder: boolean) => Promise<"fait" | "local">;
  surLAppareil: boolean;
}) {
  const [etat, setEtat] = useState<EtatDEnregistrement>(null);
  const instantane = JSON.stringify(ecrit);
  const dernier = useRef({ ecrit, instantane });
  dernier.current = { ecrit, instantane };
  const ecrireRef = useRef(ecrire);
  ecrireRef.current = ecrire;
  const localRef = useRef(surLAppareil);
  localRef.current = surLAppareil;
  /** Ce qui a été enregistré en dernier ; nul tant que la fenêtre n'est pas prête. */
  const base = useRef<string | null>(null);
  const enVol = useRef<Promise<void> | null>(null);

  if (pret && base.current === null) base.current = instantane;
  const ecart = () => base.current !== null && dernier.current.instantane !== base.current;

  const sauver = useCallback(async (garder = false): Promise<void> => {
    while (enVol.current) await enVol.current;
    if (!ecart()) return;
    const { ecrit: corps, instantane: pris } = dernier.current;
    const tache = (async () => {
      if (!garder) setEtat("en_cours");
      try {
        const ou = await ecrireRef.current(corps, garder);
        base.current = pris;
        setEtat(ou);
      } catch {
        setEtat("echec");
      }
    })();
    enVol.current = tache;
    await tache;
    enVol.current = null;
  }, []);

  useEffect(() => {
    if (base.current === null || instantane === base.current) return;
    setEtat("attente");
    const minuterie = window.setTimeout(() => void sauver(), PAUSE);
    return () => window.clearTimeout(minuterie);
  }, [instantane, sauver]);

  // Fermer la fenêtre, quitter l'écran, fermer l'onglet : rien ne se perd.
  useEffect(() => {
    const avantDePartir = (e: BeforeUnloadEvent) => {
      if (!ecart()) return;
      void sauver(true);
      if (!localRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", avantDePartir);
    return () => {
      window.removeEventListener("beforeunload", avantDePartir);
      void sauver(true);
    };
  }, [sauver]);

  /** Publié : ce qui est à l'écran ne reste plus à enregistrer. */
  const publie = useCallback(() => {
    base.current = dernier.current.instantane;
    setEtat(null);
  }, []);

  return { etat, sauver, publie };
}
