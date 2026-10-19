"use client";

import { useEffect, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { macrosDuPreambule, poserLePreambule, suivreLePreambule, type Commande } from "@/lib/lms/preambule";

/** Le préambule du centre, lu une fois par page ; un échec se retente au rendu suivant. */
let lu: Promise<void> | null = null;
export function lireLePreambule(): Promise<void> {
  lu ??= apiFetch("/api/lms/preambule", { headers: getActiveAccountSlotHeaders() })
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      poserLePreambule(((await r.json()) as { commandes: Commande[] }).commandes);
    })
    .catch(() => {
      lu = null;
    });
  return lu;
}

/**
 * **Le préambule KaTeX en cours** (0.32.11) — la table des commandes, à
 * passer au rendu : le composant se recompose quand celle du centre arrive.
 */
export function usePreambule(): Readonly<Record<string, string>> {
  useEffect(() => {
    void lireLePreambule();
  }, []);
  return useSyncExternalStore(suivreLePreambule, macrosDuPreambule, macrosDuPreambule);
}
