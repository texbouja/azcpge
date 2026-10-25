"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Reclamation } from "@/components/sis/reclamation";
import { cn } from "@/lib/utils";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les réclamations** (chantier 0.23, lot 3) — *À traiter* pour la
 * scolarité : les ouvertes, la plus ancienne en tête ; puis les closes. La
 * réponse et la clôture se font dans la fenêtre de chacune ; la décision,
 * dans *Saisie* ou *Absences*.
 */
interface Ligne {
  id: string;
  nature: "absence" | "note" | "colle";
  eleve: string;
  classe: string | null;
  etat: "ouverte" | "close";
  creeLe: string;
  closeLe: string | null;
  libelle: string;
  /** L'élève a écrit le dernier. */
  attend: boolean;
}

const date = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}`;

export function Reclamations() {
  const t = useTranslations("sis");
  const [liste, setListe] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [ouverte, setOuverte] = useEtatFacultatifDeLEcran("reclamation");
  // `?ouvrir=` : une tâche de *Mes tâches* ouvre sa réclamation (0.23.2).
  const depuis = useDepuisLaListe();
  const demandee = depuis.parametre("ouvrir");
  useEffect(() => {
    if (demandee) setOuverte(demandee);
  }, [demandee, setOuverte]);

  const charger = useCallback(async () => {
    const r = await apiFetch("/api/sis/reclamations", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(true);
    setListe(((await r.json()) as { reclamations: Ligne[] }).reclamations);
    setErreur(false);
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (erreur && !liste)
    return (
      <div className="px-4 py-10 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-yellow-500" />
      </div>
    );
  if (!liste)
    return (
      <div className="px-4 py-10 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  const ouvertes = liste.filter((l) => l.etat === "ouverte");
  const closes = liste.filter((l) => l.etat === "close");

  const rangee = (l: Ligne) => (
    <li key={l.id}>
      <button type="button" onClick={() => setOuverte(l.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted/60">
        <span className="font-medium">{l.eleve}</span>
        {l.classe && <span className="text-xs text-muted-foreground">{l.classe}</span>}
        <span className="w-full min-w-0 truncate text-muted-foreground sm:w-auto sm:flex-1">{l.libelle}</span>
        <span className="tabular-nums text-xs text-muted-foreground">{date(l.closeLe ?? l.creeLe)}</span>
        {l.attend && <span className="h-2 w-2 rounded-full bg-amber-500" title={t("reclamation_attend")} />}
      </button>
    </li>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-4">
      <h2 className="hidden sm:block text-base font-semibold">{t("ecran_reclamations")}</h2>
      <section className="space-y-2">
        <h2 className="flex items-baseline gap-2 text-base font-semibold">
          {t("reclamations_a_traiter")}
          <span className={cn("text-sm font-normal tabular-nums", ouvertes.length ? "text-foreground" : "text-muted-foreground")}>{ouvertes.length}</span>
        </h2>
        {ouvertes.length > 0 && <ul className="space-y-1">{ouvertes.map(rangee)}</ul>}
      </section>
      {closes.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-baseline gap-2 text-base font-semibold">
            {t("reclamations_closes")}
            <span className="text-sm font-normal tabular-nums text-muted-foreground">{closes.length}</span>
          </h2>
          <ul className="space-y-1">{closes.map(rangee)}</ul>
        </section>
      )}
      {ouverte && <Reclamation adresse={`/api/sis/reclamations/${ouverte}`} onFerme={() => setOuverte(null)} onChange={() => void charger()} />}
    </div>
  );
}
