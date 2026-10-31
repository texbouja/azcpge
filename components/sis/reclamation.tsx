"use client";

import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Superposition } from "@/components/sis/superposition";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import { cn } from "@/lib/utils";

/**
 * **Une réclamation, en fenêtre** (chantier 0.23, lot 3) — l'objet, l'état,
 * le fil ; *Clore* pour la scolarité, une réponse donnée.
 *
 * `adresse` : `/api/sis/reclamations/<id>`, ou, pour l'élève qui réclame
 * depuis l'objet, `/api/sis/reclamations/objet?nature=…&objet=…`.
 */
interface EnTete {
  id: string | null;
  etat: "ouverte" | "close" | null;
  libelle: string;
  /** L'écran où la décision se prend — pour la scolarité. */
  ecran?: string | null;
  clore?: boolean;
  /** Le jour du conseil qui la tranche, `AAAA-MM-JJ`. */
  conseil?: string | null;
}

const jour = (j: string) => `${j.slice(8, 10)}/${j.slice(5, 7)}`;

export function Reclamation({ adresse, onFerme, onChange }: { adresse: string; onFerme: () => void; onChange?: () => void }) {
  const t = useTranslations("sis");
  const { dialogProps: avertissement, confirm: avertir } = useConfirmDialog();
  const [entete, setEntete] = useState<EnTete | null>(null);
  const [ecrire, setEcrire] = useState(true);
  const [version, setVersion] = useState(0);
  const [cloture, setCloture] = useState(false);

  // Le parent peut passer une fonction neuve à chaque rendu : le fil ne doit
  // pas se relire pour autant.
  const prevenir = useRef(onChange);
  useEffect(() => {
    prevenir.current = onChange;
  }, [onChange]);
  const lu = useCallback((e: EtatDuFil) => {
    setEntete((e.reclamation as EnTete) ?? null);
    setEcrire(e.ecrire);
    prevenir.current?.();
  }, []);

  const clore = async () => {
    if (!entete?.id) return;
    // Une réclamation close ne se rouvre pas (0.96).
    if (!(await avertir({ title: t("reclamation_clore_titre"), message: t("reclamation_clore_avertir"), confirmText: t("reclamation_clore") }))) return;
    setCloture(true);
    const r = await apiFetch(`/api/sis/reclamations/${entete.id}`, {
      method: "PATCH",
      headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ clore: true })
    }).catch(() => null);
    setCloture(false);
    if (r?.ok) setVersion((v) => v + 1);
  };

  return (
    <Superposition>
      <ConfirmDialog {...avertissement} />
      <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-lg border border-border bg-background shadow-lg">
        <div className="flex items-start gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-base font-semibold">{t("reclamation")}</h2>
            {entete && (
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span>{entete.libelle}</span>
                {entete.etat && (
                  <span className={cn("rounded px-1.5 py-0.5", entete.etat === "ouverte" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-muted")}>
                    {t(`reclamation_${entete.etat}`)}
                  </span>
                )}
                {!entete.id && entete.conseil && <span title={t("reclamation_conseil_aide")}>{t("reclamation_conseil", { jour: jour(entete.conseil) })}</span>}
              </p>
            )}
          </div>
          <button type="button" onClick={onFerme} title={t("fermer")} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <Fil key={version} adresse={adresse} onChange={lu} />
          {!ecrire && !entete?.id && <p className="text-sm text-muted-foreground">{t("reclamation_trop_tard")}</p>}
        </div>
        {(entete?.clore || entete?.ecran) && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3">
            {entete.ecran && (
              <Link href={entete.ecran} className="rounded-md px-3 py-1.5 text-sm hover:bg-muted">
                {/* L'écran se lit à son chemin, sans `?eleve=` (0.23.2). */}
                {t(entete.ecran.startsWith("/sis/absences") ? "ecran_absences" : entete.ecran.startsWith("/sis/colles") ? "ecran_colles" : "ecran_saisie")}
              </Link>
            )}
            {entete.clore && (
              <button type="button" onClick={() => void clore()} disabled={cloture} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
                <Check className="h-4 w-4" />
                {t("reclamation_clore")}
              </button>
            )}
          </div>
        )}
      </div>
    </Superposition>
  );
}
