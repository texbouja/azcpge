"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Check, ClipboardList, Loader2, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { Remplir, dateCourte } from "@/components/formulaires/remplir";
import { Gestion, type OuDuFormulaire } from "@/components/formulaires/gestion";
import type { FormulaireListe } from "@/lib/formulaires/en-base";
import { cn } from "@/lib/utils";

/**
 * **Un espace de formulaires** (chantier 0.68) — un écran de *Mur ›
 * Formulaires*, ou les quiz d'un cours ou d'une activité du LMS. La liste ;
 * un formulaire s'ouvre pour y répondre, ou, pour qui le gère, pour l'écrire
 * et en lire les résultats. Le formulaire ouvert vit dans l'adresse.
 */
export function EspaceDeFormulaires({ ou, nature, titre, fuseau }: { ou: OuDuFormulaire; nature: "sondage" | "quiz"; titre?: string; fuseau: string }) {
  const t = useTranslations("formulaires");
  const locale = useLocale();
  const [ouvert, ouvrir] = useEtatFacultatifDeLEcran("formulaire");
  const [etat, setEtat] = useState<{ formulaires: FormulaireListe[]; ecrire: boolean } | "erreur" | null>(null);

  const requete = ou.espace === "mur" ? `espace=mur&categorie=${ou.categorie}` : "cohorteId" in ou ? `espace=lms&cohorte=${ou.cohorteId}` : `espace=lms&classe=${ou.classeId}&matiere=${ou.matiereId}`;
  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/formulaires?${requete}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setEtat(r?.ok ? ((await r.json()) as { formulaires: FormulaireListe[]; ecrire: boolean }) : "erreur");
  }, [requete]);
  useEffect(() => {
    void charger();
  }, [charger]);

  const revenir = () => {
    ouvrir(null);
    void charger();
  };

  if (etat === null) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;
  if (etat === "erreur") return <p role="alert" className="p-4 text-sm text-destructive">{t("erreur_indisponible")}</p>;

  if (ouvert) {
    const f = etat.formulaires.find((x) => x.id === ouvert);
    // Qui gère le voit en gestion ; les autres y répondent.
    const gerer = (etat.ecrire && ouvert === "nouveau") || f?.reponses !== undefined;
    return (
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        <button type="button" onClick={revenir} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {titre ?? t(nature === "quiz" ? "les_quiz" : "les_formulaires")}
        </button>
        {gerer ? (
          <Gestion id={ouvert === "nouveau" ? null : ouvert} ou={ou} nature={nature} onFait={(id) => (id ? ouvrir(id) : revenir())} />
        ) : (
          <Remplir id={ouvert} fuseau={fuseau} onRepondu={() => void charger()} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-4">
      <div className="flex items-center gap-2">
        {titre && <h2 className="hidden text-base font-semibold sm:block">{titre}</h2>}
        {etat.ecrire && (
          <button type="button" onClick={() => ouvrir("nouveau")} className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
            <Plus className="h-4 w-4" />
            {t(nature === "quiz" ? "nouveau_quiz" : "nouveau_formulaire")}
          </button>
        )}
      </div>
      {etat.formulaires.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t(nature === "quiz" ? "aucun_quiz" : "aucun_formulaire")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {etat.formulaires.map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => ouvrir(f.id)} className={cn("flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-muted/40", f.etat === "ferme" && "opacity-70")}>
                <ClipboardList className="h-4 w-4 flex-none text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <TexteEnLigne texte={f.titre} className="block truncate text-sm font-semibold" />
                  <span className="block text-xs text-muted-foreground">
                    {[
                      t(`etat_${f.etat}`),
                      f.etat === "a_venir" && f.ouvreLe ? dateCourte(f.ouvreLe, fuseau, locale) : f.fermeLe ? t("jusqua", { date: dateCourte(f.fermeLe, fuseau, locale) }) : null,
                      f.reponses !== undefined ? t("reponses_n", { n: f.reponses }) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {f.note !== null && <span className="flex-none rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary">{f.note}</span>}
                {f.aRepondu && f.note === null && <Check className="h-4 w-4 flex-none text-emerald-600" aria-label={t("repondu")} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
