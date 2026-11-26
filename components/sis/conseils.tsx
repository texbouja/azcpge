"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { Cloture } from "@/components/sis/cloture";
import { ConseilTenu } from "@/components/sis/conseil-tenu";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les conseils de classe** (0.04.13) — un par trimestre et par niveau ; on
 * en ouvre un, il se tient dans `ConseilTenu`, sa clôture dans `Cloture`.
 */
/** Un conseil de la liste : un par trimestre et par niveau (0.04.13), ouvert ou non. */
interface Ligne {
  cle: string;
  niveau: string;
  libelle: string;
  classes: string[];
  filiere: string | null;
  trimestre: number | null;
  conseilId: string | null;
  etat: string | null;
  exception: boolean;
  matieres: number;
  closLe: string | null;
  decompte: { pourcentage: number; atteint: boolean; poidsAppele: number } | null;
}

export function Conseils() {
  const t = useTranslations("sis");
  const [liste, setListe] = useState<{ conseils: Ligne[]; peutTenir: boolean } | null>(null);
  const [ouvert, setOuvert] = useEtatFacultatifDeLEcran("conseil");
  /** Le conseil dont on regarde la clôture — l'écran de validation (règle 17). */
  const [clot, setClot] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/conseils", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      setListe((await r.json()) as { conseils: Ligne[]; peutTenir: boolean });
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const ouvrir = async (c: Ligne) => {
    const r = await apiFetch("/api/sis/conseils", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ trimestre: c.trimestre, niveau: c.niveau }),
    });

    if (!r.ok) {
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur(c.error ?? "indisponible");
      return;
    }

    const { id } = (await r.json()) as { id: string };
    await charger();
    setOuvert(id);
  };

  if (erreur && !liste) {
    return (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!liste) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (clot) {
    return <Cloture conseilId={clot} onFerme={() => { setClot(null); charger(); }} />;
  }

  if (ouvert) {
    return (
      <ConseilTenu
        conseilId={ouvert}
        onFerme={() => { setOuvert(null); charger(); }}
        onCloture={() => setClot(ouvert)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_conseils")}</span>
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {liste.conseils.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("conseils_aucun")}</p>
        ) : (
          <ul className="space-y-1">
            {liste.conseils.map((c) => (
              <li
                key={c.cle}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium">{c.libelle}</span>
                <span className="text-muted-foreground">{c.classes.join(" · ")}</span>

                {/* Une donnée, pas une phrase : l'état du conseil. */}
                {c.etat && (
                  <span
                    className={cn(
                      "rounded border px-1.5 py-0.5 text-xs",
                      c.etat === "clos" ? "border-border text-muted-foreground" : "border-primary/50 text-primary"
                    )}
                  >
                    {t(`conseils_etat_${c.etat}`)}
                  </span>
                )}

                {c.matieres > 0 && (
                  <span className="text-xs tabular-nums text-muted-foreground" title={t("conseils_matieres_aide")}>
                    {c.matieres}
                  </span>
                )}

                {/* Où en est la clôture — une donnée, pas une phrase. */}
                {c.decompte && c.decompte.poidsAppele > 0 && (
                  <span
                    className={cn("text-xs tabular-nums", c.decompte.atteint ? "text-primary" : "text-muted-foreground")}
                    title={t("cloture_seuil_aide")}
                  >
                    {Math.round(c.decompte.pourcentage)} %
                  </span>
                )}

                {c.conseilId ? (
                  <span className="ms-auto flex items-center gap-2">
                    <button
                      onClick={() => setClot(c.conseilId)}
                      title={t("cloture_aide")}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                    >
                      {t("cloture")}
                    </button>

                    <button
                      onClick={() => setOuvert(c.conseilId)}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                    >
                      {t("conseils_tenir")}
                    </button>
                  </span>
                ) : (
                  liste.peutTenir && (
                    <button
                      onClick={() => ouvrir(c)}
                      title={t("conseils_ouvrir_aide")}
                      className="ms-auto rounded-md border border-primary/50 px-2 py-1 text-xs text-primary hover:bg-primary/10"
                    >
                      {t("conseils_ouvrir")}
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
