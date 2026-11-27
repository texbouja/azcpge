"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft, Check, ClipboardList, FileUp, Loader2, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { Remplir, SectionsDuQuiz, dateCourte } from "@/components/formulaires/remplir";
import { Gestion, Resultats, type OuDuFormulaire } from "@/components/formulaires/gestion";
import type { FormulaireListe } from "@/lib/formulaires/en-base";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ImportDeFormulaires } from "@/components/formulaires/import-de-formulaires";

/**
 * **Un espace de formulaires** (chantier 0.68) — un écran de *Mur ›
 * Formulaires*, ou les quiz d'un cours ou d'une activité du LMS. La liste ;
 * un formulaire s'ouvre pour y répondre, ou, pour qui le gère, pour l'écrire
 * et en lire les résultats. Le formulaire ouvert vit dans l'adresse.
 */
export function EspaceDeFormulaires({ ou, nature, titre, cadre = true }: { ou: OuDuFormulaire; nature: "sondage" | "quiz"; titre?: string; /** Sans cadre : l'écran qui l'accueille porte déjà sa largeur et ses marges (les quiz, 0.68.1). */ cadre?: boolean }) {
  const t = useTranslations("formulaires");
  const format = useFormatter();
  const [ouvert, ouvrir] = useEtatFacultatifDeLEcran("formulaire");
  const [etat, setEtat] = useState<{ formulaires: FormulaireListe[]; ecrire: boolean; lire?: boolean } | "erreur" | null>(null);

  const requete = ou.espace === "mur" ? `espace=mur&categorie=${ou.categorie}` : "cohorteId" in ou ? `espace=lms&cohorte=${ou.cohorteId}` : `espace=lms&classe=${ou.classeId}&matiere=${ou.matiereId}`;
  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/formulaires?${requete}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setEtat(r?.ok ? ((await r.json()) as { formulaires: FormulaireListe[]; ecrire: boolean; lire?: boolean }) : "erreur");
  }, [requete]);
  useEffect(() => {
    void charger();
  }, [charger]);

  const revenir = () => {
    setModifie(false);
    ouvrir(null);
    void charger();
  };
  // Des modifications non enregistrées : quitter l'éditeur se confirme (0.68.1).
  const [modifie, setModifie] = useState(false);
  const [importer, setImport] = useState(false);
  const [importes, setImportes] = useState<number | null>(null);
  const [quitter, setQuitter] = useState(false);

  if (etat === null) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;
  if (etat === "erreur") return <p role="alert" className="p-4 text-sm text-destructive">{t("erreur_indisponible")}</p>;

  if (ouvert) {
    const f = etat.formulaires.find((x) => x.id === ouvert);
    // Qui gère le voit en gestion ; qui lit sa catégorie sans l'écrire (une
    // fonction, 0.15.8), ses résultats ; les autres y répondent.
    const lecture = !!etat.lire && !etat.ecrire && !!f;
    const gerer = !lecture && ((etat.ecrire && ouvert === "nouveau") || f?.reponses !== undefined);
    return (
      <div className={cadre ? "mx-auto max-w-3xl space-y-3 px-4 py-4" : "space-y-3"}>
        <button type="button" onClick={() => (modifie ? setQuitter(true) : revenir())} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {titre ?? t(nature === "quiz" ? "les_quiz" : "les_formulaires")}
        </button>
        {lecture && f ? (
          <div className="space-y-3">
            <TexteEnLigne texte={f.titre} className="block text-base font-semibold" />
            <Resultats id={f.id} />
          </div>
        ) : gerer ? (
          <Gestion id={ouvert === "nouveau" ? null : ouvert} ou={ou} nature={nature} onFait={(id) => (id ? ouvrir(id) : revenir())} onModifie={setModifie} />
        ) : (
          <Remplir id={ouvert} onRepondu={() => void charger()} />
        )}
        <ConfirmDialog isOpen={quitter} onClose={() => setQuitter(false)} onConfirm={() => { setQuitter(false); revenir(); }} title={t("quitter_titre")} message={t("quitter_message")} confirmText={t("quitter")} />
      </div>
    );
  }

  return (
    <div className={cadre ? "mx-auto max-w-3xl space-y-3 px-4 py-4" : "space-y-3"}>
      <div className="flex items-center gap-2">
        {titre && <h2 className="hidden text-base font-semibold sm:block">{titre}</h2>}
        {etat.ecrire && (
          <div className="ms-auto flex gap-2">
            {/* L'import (0.68.3) : des fichiers au format azcpge.formulaire, en brouillon. */}
            <button type="button" onClick={() => setImport(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
              <FileUp className="h-4 w-4" />
              {t("importer")}
            </button>
            <button type="button" onClick={() => ouvrir("nouveau")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
              <Plus className="h-4 w-4" />
              {t(nature === "quiz" ? "nouveau_quiz" : "nouveau_formulaire")}
            </button>
          </div>
        )}
      </div>
      {importes !== null && <p role="status" className="text-sm text-muted-foreground">{t("import_fait", { n: importes })}</p>}
      {importer && <ImportDeFormulaires ou={ou} nature={nature} onFermer={() => setImport(false)} onImporte={(n) => { setImportes(n); void charger(); }} />}
      {etat.formulaires.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t(nature === "quiz" ? "aucun_quiz" : "aucun_formulaire")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {etat.formulaires.map((f) => (
            // Le lien étiré : le bouton couvre la ligne, la description et les prérequis
            // (des blocs markdown, qu'un bouton ne peut contenir) se lisent dessous (0.68.1).
            <li key={f.id} className={cn("relative hover:bg-muted/40", f.etat === "ferme" && "opacity-70")}>
              <button type="button" onClick={() => ouvrir(f.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-start after:absolute after:inset-0">
                <ClipboardList className="h-4 w-4 flex-none text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <TexteEnLigne texte={f.titre} className="block truncate text-sm font-semibold" />
                  <span className="block text-xs text-muted-foreground">
                    {[
                      // Fermé, il l'est depuis sa date — « jusqu'au » ne se dit que d'un formulaire ouvert.
                      f.etat === "ferme" && f.fermeLe ? t("ferme_depuis", { date: dateCourte(f.fermeLe) }) : t(`etat_${f.etat}`),
                      f.etat === "a_venir" && f.ouvreLe ? dateCourte(f.ouvreLe) : f.fermeLe && f.etat !== "ferme" ? t("jusqua", { date: dateCourte(f.fermeLe) }) : null,
                      f.reponses !== undefined ? t("reponses_n", { n: f.reponses }) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {f.note !== null && <span className="flex-none rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary">{format.number(f.note)}</span>}
                {f.aRepondu && f.note === null && <Check className="h-4 w-4 flex-none text-emerald-600" aria-label={t("repondu")} />}
              </button>
              {f.nature === "quiz" && (f.description || f.prerequis) && (
                <div className="pointer-events-none -mt-1 px-3 pb-2.5 ps-10">
                  <SectionsDuQuiz description={f.description} prerequis={f.prerequis} compact />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
