"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Pencil, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Link } from "@/i18n/navigation";
import { FormulaireCohorte, type CohorteExistante, type ContexteFormulaire } from "@/components/sis/formulaire-cohorte";

/**
 * **Activités — Courantes, Archives** (chantier 0.20.1) — les cohortes que le
 * professeur forme ou encadre ; toutes, pour la direction. Le mot visible est
 * « activité » (Sadik, 28 sept.). Une activité passée sa fin est une archive :
 * elle se lit, rien de plus. Le formulaire est celui de *Groupes*, en mode
 * professeur : matière, encadrants, droits.
 *
 * L'élève n'a que ses archives, lues dans ce que la barre sait déjà
 * (`siennes`) : la route de gestion ne lui est pas ouverte.
 */
type Cohorte = CohorteExistante & { serie: string; creePar: string; modifiable: boolean; retirable: boolean };

interface Etat extends Omit<ContexteFormulaire, "finDeLAnnee"> {
  annee: string;
  cohortes: Cohorte[];
  peutFormer: boolean;
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

const hrefDeLActivite = (id: string) => `/lms/activite/${id}`;

export function LmsCohortes({
  titre,
  archives = false,
  siennes,
  aujourdhui,
  onChange,
}: {
  titre: string;
  archives?: boolean;
  siennes?: Array<{ id: string; nom: string; annee: string; finLe: string }>;
  aujourdhui: string;
  onChange?: () => void;
}) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [edite, setEdite] = useState<{ cohorte: Cohorte | null } | null>(null);

  const charger = useCallback(async () => {
    if (siennes) return;
    try {
      const r = await apiFetch("/api/lms/cohortes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur(true);
    }
  }, [siennes]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (siennes) {
    const passees = siennes.filter((k) => k.finLe < aujourdhui);
    return (
      <div className="max-w-3xl mx-auto px-4 py-4">
        {passees.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("activites_vide")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {passees.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-x-3 px-3 py-2 text-sm">
                <Link href={hrefDeLActivite(k.id)} className="font-medium text-primary hover:underline">
                  {k.nom}
                </Link>
                <span className="text-xs tabular-nums text-muted-foreground">{k.annee}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (erreur) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat)
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const classeDe = new Map(etat.classes.map((c) => [c.id, c.nom]));
  const listees = etat.cohortes.filter((c) => (c.finLe < etat.aujourdhui) === archives);
  const matiereDe = new Map(etat.matieres.map((m) => [m.id, m.nom]));
  // Les animateurs, choisis à la création de l'activité parmi les enseignants.
  const enseignantDe = new Map(etat.enseignants.map((p) => [p.id, p.nom]));

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        <span className="me-auto text-xs tabular-nums text-muted-foreground">{etat.annee}</span>
        {etat.peutFormer && !archives && (
          <button
            onClick={() => setEdite({ cohorte: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {ts("cohorte_nouvelle_professeur")}
          </button>
        )}
      </div>

      {listees.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("activites_vide")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {listees.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
              <Link href={hrefDeLActivite(c.id)} className="font-medium text-primary hover:underline">
                {c.nom}
              </Link>
              <span className="text-xs text-muted-foreground">{c.serie}</span>
              {c.matiereId && <span className="text-xs text-muted-foreground">{matiereDe.get(c.matiereId)}</span>}
              <span className="text-xs text-muted-foreground">{c.classeIds.map((id) => classeDe.get(id) ?? id).join(", ")}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {court(c.debutLe)} → {court(c.finLe)}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">{ts("cohorte_eleves_n", { n: c.membres.length })}</span>
              {c.animateurs.length > 0 && (() => {
                const noms = c.animateurs.map((id) => enseignantDe.get(id)).filter(Boolean).join(", ");
                return (
                  <span className="basis-full text-xs text-muted-foreground truncate sm:basis-auto sm:max-w-xs" title={noms}>
                    {noms}
                  </span>
                );
              })()}
              {c.modifiable && !archives && (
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
