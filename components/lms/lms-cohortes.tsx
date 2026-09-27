"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Pencil, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { FormulaireCohorte, type CohorteExistante, type ContexteFormulaire } from "@/components/sis/formulaire-cohorte";

/**
 * **Mes cohortes** (chantier 0.20.1, lot 2) — celles que le professeur forme,
 * ou qu'il encadre ; toutes, pour la direction. Le formulaire est celui de
 * *Groupes*, en mode professeur : matière, encadrants, droits.
 */
type Cohorte = CohorteExistante & { serie: string; creePar: string; modifiable: boolean; retirable: boolean };

interface Etat extends Omit<ContexteFormulaire, "finDeLAnnee"> {
  annee: string;
  cohortes: Cohorte[];
  peutFormer: boolean;
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function LmsCohortes({ onChange }: { onChange?: () => void }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [edite, setEdite] = useState<{ cohorte: Cohorte | null } | null>(null);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/lms/cohortes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat)
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const classeDe = new Map(etat.classes.map((c) => [c.id, c.nom]));
  const matiereDe = new Map(etat.matieres.map((m) => [m.id, m.nom]));

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-auto text-xs tabular-nums text-muted-foreground">{etat.annee}</span>
        {etat.peutFormer && (
          <button
            onClick={() => setEdite({ cohorte: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {ts("cohorte_nouvelle_professeur")}
          </button>
        )}
      </div>

      {etat.cohortes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("cohortes_vide")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {etat.cohortes.map((c) => (
            <li
              key={c.id}
              className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm", c.finLe < etat.aujourdhui && "opacity-50")}
            >
              <Link href={`/lms/cohorte/${c.id}`} className="font-medium text-primary hover:underline">
                {c.nom}
              </Link>
              <span className="text-xs text-muted-foreground">{c.serie}</span>
              {c.matiereId && <span className="text-xs text-muted-foreground">{matiereDe.get(c.matiereId)}</span>}
              <span className="text-xs text-muted-foreground">{c.classeIds.map((id) => classeDe.get(id) ?? id).join(", ")}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {court(c.debutLe)} → {court(c.finLe)}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">{ts("cohorte_eleves_n", { n: c.membres.length })}</span>
              {c.modifiable && (
                <button
                  onClick={() => setEdite({ cohorte: c })}
                  title={ts("editer")}
                  aria-label={ts("editer")}
                  className="ms-auto rounded-md border border-border p-1 hover:bg-muted"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {edite && (
        <FormulaireCohorte
          mode="professeur"
          adresse="/api/lms/cohortes"
          cohorte={edite.cohorte}
          retirable={edite.cohorte ? edite.cohorte.retirable : true}
          contexte={{ ...etat, finDeLAnnee: `${etat.annee.slice(5, 9)}-06-30` }}
          onFerme={() => setEdite(null)}
          onEcrite={() => {
            setEdite(null);
            charger();
            // La barre porte une entrée par cohorte : elle se recharge aussi.
            onChange?.();
          }}
        />
      )}
    </div>
  );
}
