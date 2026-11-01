"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { COMPORTEMENTS_PAR_DEFAUT, comportementsDe, libelleDeLaNature, type Comportements, type NatureDuTemps } from "@/lib/sis/natures";

/**
 * **Les types et les natures du temps, à l'écran** (chantier 0.03.10) — lus
 * une fois par page, partagés par les grilles et les fenêtres. Tant qu'ils
 * ne sont pas lus, les mots et les comportements d'origine tiennent lieu.
 */
let lues: Promise<NatureDuTemps[]> | null = null;

function lire(): Promise<NatureDuTemps[]> {
  lues ??= apiFetch("/api/sis/natures", { headers: getActiveAccountSlotHeaders() })
    .then(async (r) => (r.ok ? ((await r.json()) as { natures: NatureDuTemps[] }).natures : []))
    .catch(() => {
      lues = null;
      return [];
    });
  return lues;
}

/** Après Paramètres › Types et natures : la page relit. */
export function oublierLesNaturesLues(): void {
  lues = null;
}

export function useNaturesDuTemps(): { natures: NatureDuTemps[] | null; comportements: Comportements; libelle: (id: string, agenda?: boolean) => string } {
  const [natures, setNatures] = useState<NatureDuTemps[] | null>(null);
  useEffect(() => {
    let vivant = true;
    void lire().then((n) => vivant && setNatures(n));
    return () => {
      vivant = false;
    };
  }, []);
  return useMemo(
    () => ({
      natures,
      comportements: natures?.length ? comportementsDe(natures) : COMPORTEMENTS_PAR_DEFAUT,
      libelle: (id: string, agenda = false) => libelleDeLaNature(natures, id, agenda),
    }),
    [natures]
  );
}
