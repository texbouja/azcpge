"use client";

import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { cloture, Detail, useSuiviTipe } from "./tipe-suivi";

/**
 * **Mon TIPE** (chantier 0.90.3) — l'écran de l'élève : son sujet, ses
 * échéances, ses pièces, son encadrant, et en bas le fil avec lui. Une
 * seule carte : elle se rend à plat.
 */
export function MonTipe() {
  const t = useTranslations("sis");
  const { etat, erreur, charger, geste, compter } = useSuiviTipe();

  if (erreur === "sans_acces" || (etat && etat.vue !== "eleve")) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("tipe_vide")}</p>;
  if (!etat)
    return erreur ? (
      <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>
    ) : (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const carte = etat.cartes[0];
  if (!carte) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("tipe_vide")}</p>;
  const echeances = etat.echeances.filter((e) => e.classeIds.includes(carte.classeId));
  const matiere = etat.matieres.find((m) => m.id === carte.matiereId)?.nom;

  return (
    <div className="h-full min-h-0 overflow-auto">
      <div className="mx-auto max-w-3xl space-y-1 px-4 pt-4">
        <h2 className="hidden sm:block text-base font-semibold">
          {t("ecran_mon_tipe")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{etat.annee}</span>
        </h2>
        <p className="text-xs text-muted-foreground">{matiere ? `${matiere} · ${carte.encadrant ?? ""}` : t("tipe_sans_encadrant")}</p>
        {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
      </div>
      <Detail
        carte={carte}
        etat={etat}
        echeances={echeances}
        prochaine={echeances.find((e) => cloture(e) >= etat.maintenant) ?? null}
        onGeste={geste}
        onRecharge={charger}
        onMessages={(n) => compter(carte.eleveId, n)}
        className="mx-auto max-w-3xl px-4 py-4"
      />
    </div>
  );
}
