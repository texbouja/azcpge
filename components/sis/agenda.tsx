"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, FileText, Loader2, Pencil, Plus, Trash2, Undo2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ModalePeriode, type PeriodeExistante } from "@/components/sis/modale-periode";
import { ModaleDevoir, type DevoirAPublier } from "@/components/sis/modale-devoir";

/**
 * **L'agenda — les périodes de l'année.**
 *
 * Il porte ce que la grille ne sait pas porter : ce qui a une durée mais pas
 * de récurrence. Un trimestre, des vacances, un concours blanc sur trois
 * jours, un conseil. La liste se lit dans l'ordre des dates, parce que c'est
 * l'ordre dans lequel l'année arrive.
 *
 * **Deux états, et la différence se voit.** *Planifiée* : la période n'existe
 * que dans cet écran. *Intégrée* : ses séances sont dans les emplois du temps
 * et les feuilles d'appel. Le passage de l'un à l'autre est un geste distinct
 * de l'enregistrement — on ne publie pas en sauvegardant un formulaire, parce
 * que publier fait sonner deux cents téléphones.
 */
interface Periode {
  id: string;
  annee: string;
  libelle: string;
  type: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  etat: string;
  classes: Array<string | null>;
  classeIds: string[];
  /** La face métier, quand la nature est `devoir` — sinon `null`. */
  matiereId: string | null;
  bareme: string | null;
  coefficient: string | null;
}

export function Agenda() {
  const t = useTranslations("sis");
  const [periodes, setPeriodes] = useState<Periode[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [edite, setEdite] = useState<{ periode: PeriodeExistante | null } | null>(null);
  /**
   * **La publication dans Devoirs est un acte à part** (règle 6). L'agenda
   * accepte un DS incomplet — il se programme des semaines à l'avance ; c'est
   * la publication qui exige une matière, et qui refuse bruyamment sans elle.
   */
  const [aPublier, setAPublier] = useState<DevoirAPublier | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [rechargement, setRechargement] = useState(0);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const r = await apiFetch("/api/sis/periodes", { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as { periodes: Periode[]; peutEcrire?: boolean };
        setPeriodes(corps.periodes ?? []);
        setPeutEcrire(!!corps.peutEcrire);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [rechargement]);

  /**
   * **L'intégration est un acte.** Elle fait descendre la période dans les
   * emplois du temps et les feuilles d'appel — et, par eux, dans les
   * téléphones. On ne la déclenche donc pas en enregistrant un formulaire.
   */
  const integrer = async (id: string, veut: boolean) => {
    setEnCours(id);

    try {
      const r = await apiFetch(`/api/sis/periodes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ integrer: veut }),
      });
      if (!r.ok) setErreur("indisponible");
      else setRechargement((n) => n + 1);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  const retirer = async (id: string) => {
    setEnCours(id);

    try {
      const r = await apiFetch(`/api/sis/periodes/${id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
      if (!r.ok) setErreur("indisponible");
      else setRechargement((n) => n + 1);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="text-base font-semibold me-auto">
          <span className="hidden sm:inline">{t("ecran_agenda")}</span>
          {periodes && <span className="text-sm font-normal text-muted-foreground sm:ms-2">{periodes.length}</span>}
        </h2>

        {peutEcrire && (
          <button
            onClick={() => setEdite({ periode: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("periode_poser")}
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide message={erreur === "sans_acces" ? t("agenda_vide") : t("indisponible")} />
        ) : periodes === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : periodes.length === 0 ? (
          <Vide message={t("agenda_vide")} />
        ) : (
          <ul className="space-y-2">
            {periodes.map((p) => (
              <li key={p.id} className="rounded-md border border-border px-3 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-medium">{p.libelle}</span>
                  <span className="text-xs text-muted-foreground">{t(`periode_${p.type}`)}</span>
                  {/* Un trimestre n'a pas d'état à montrer : il n'a jamais
                      qu'à encadrer. */}
                  {p.type !== "trimestre" && (
                    <span
                      className={cn(
                        "ms-auto text-xs",
                        p.etat === "integree" ? "text-primary font-medium" : "text-muted-foreground"
                      )}
                    >
                      {t(`periode_etat_${p.etat}`)}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {p.debutLe} → {p.finLe} · {p.heureDebut}–{p.heureFin}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {p.type === "trimestre"
                    ? t("toutes_les_classes")
                    : p.classes.filter(Boolean).join(", ")}
                </div>

                {peutEcrire && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {/* **Un trimestre découpe l'année, il n'y pose rien.** Il
                        vaut pour toutes les classes et ne descend ni dans les
                        emplois du temps ni dans les calendriers — l'intégrer
                        produirait des milliers de séances vides. */}
                    {p.type === "trimestre" ? (
                      <span className="text-xs text-muted-foreground">{t("trimestre_encadre")}</span>
                    ) : (
                    <button
                      onClick={() => integrer(p.id, p.etat !== "integree")}
                      disabled={enCours === p.id}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
                        p.etat === "integree" ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
                      )}
                    >
                      {enCours === p.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : p.etat === "integree" ? (
                        <Undo2 className="w-3.5 h-3.5" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {p.etat === "integree" ? t("periode_retirer_des_edt") : t("periode_integrer")}
                    </button>
                    )}

                    {/* Le bouton n'existe que sur ce qu'il peut publier. */}
                    {p.type === "devoir" && (
                      <button
                        onClick={() =>
                          setAPublier({
                            periodeId: p.id,
                            libelle: p.libelle,
                            matiereId: p.matiereId,
                            coefficient: p.coefficient,
                            publie: !!p.matiereId,
                          })
                        }
                        title={p.matiereId ? t("devoir_republier_aide") : t("devoir_publier_aide")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs",
                          p.matiereId
                            ? "border-border hover:bg-muted"
                            : "border-primary text-primary hover:bg-primary/10"
                        )}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {p.matiereId ? t("devoir_publie") : t("devoir_publier")}
                      </button>
                    )}

                    <button
                      onClick={() => setEdite({ periode: { ...p, classeIds: p.classeIds } })}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      {t("editer")}
                    </button>

                    <button
                      onClick={() => retirer(p.id)}
                      disabled={enCours === p.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-destructive hover:bg-muted disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t("periode_supprimer")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {peutEcrire && periodes && (
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">{t("agenda_integration_aide")}</p>
      )}

      {aPublier && (
        <ModaleDevoir
          cible={aPublier}
          onFerme={() => setAPublier(null)}
          onPublie={() => {
            setAPublier(null);
            setRechargement((n) => n + 1);
          }}
        />
      )}

      {edite && (
        <ModalePeriode
          periode={edite.periode}
          onFerme={() => setEdite(null)}
          onPosee={() => {
            setEdite(null);
            setRechargement((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <CalendarPlus className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
