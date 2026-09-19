"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **L'emploi du temps — la semaine du centre.**
 *
 * Les heures y sont **murales** : elles sortent de la base telles qu'elles y
 * sont, et l'écran ne les convertit pas. Ce qui se dit « huit heures » dans un
 * couloir se dit « huit heures » toute l'année, changement d'heure compris.
 * Un `new Date(debut)` ici suffirait à tout décaler — le navigateur y verrait
 * un instant et le rendrait dans son fuseau à lui.
 *
 * Le professeur n'est pas dans la séance : il se déduit de la classe et de la
 * matière, et le serveur l'a déjà fait.
 */
interface Seance {
  id: string;
  type: string;
  debut: string;
  fin: string;
  salle: string | null;
  groupe: string | null;
  classe: string | null;
  classeId: string;
  matiere: string | null;
  matiereCourt: string | null;
  professeur: string | null;
  remplace: boolean;
  appelFait: boolean;
}

/** `2026-09-07 08:00:00` → `08:00`, sans jamais fabriquer d'instant. */
function heure(mural: string): string {
  return mural.slice(11, 16);
}

/** Le jour, sans fuseau non plus : on découpe, on ne convertit pas. */
function jour(mural: string): string {
  return mural.slice(0, 10);
}

/** Le lundi de la semaine d'une date — en arithmétique de calendrier pur. */
function lundiDe(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  // `getUTCDay` : dimanche = 0. On recule jusqu'au lundi.
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function decale(iso: string, jours: number): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

export interface EmploiDuTempsProps {
  /** La classe regardée, ou `null` pour « mes séances ». */
  classeId: string | null;
  titre: string;
}

export function EmploiDuTemps({ classeId, titre }: EmploiDuTempsProps) {
  const t = useTranslations("sis");
  const [semaine, setSemaine] = useState(() => lundiDe(new Date().toISOString().slice(0, 10)));
  const [seances, setSeances] = useState<Seance[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const fin = useMemo(() => decale(semaine, 6), [semaine]);

  useEffect(() => {
    let vivant = true;

    (async () => {
      setSeances(null);
      setErreur(null);

      const p = new URLSearchParams({ du: semaine, au: fin });
      if (classeId) p.set("classe", classeId);
      else p.set("prof", "moi");

      try {
        const r = await apiFetch(`/api/sis/edt?${p}`, { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as { seances: Seance[] };
        setSeances(corps.seances ?? []);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [semaine, fin, classeId]);

  // Les jours réellement occupés : une semaine sans samedi ne montre pas de
  // colonne vide qu'il faudrait expliquer.
  const jours = useMemo(() => {
    const vus = new Set((seances ?? []).map((s) => jour(s.debut)));
    return [...Array(7)].map((_, i) => decale(semaine, i)).filter((j) => vus.has(j));
  }, [seances, semaine]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="text-base font-semibold me-auto">
          <span className="hidden sm:inline">{titre}</span>
          {seances && <span className="text-sm font-normal text-muted-foreground sm:ms-2">{seances.length}</span>}
        </h2>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setSemaine((s) => decale(s, -7))}
            aria-label={t("semaine_precedente")}
            className="rounded-md border border-border p-2 hover:bg-muted"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-sm tabular-nums">{semaine}</span>
          <button
            onClick={() => setSemaine((s) => decale(s, 7))}
            aria-label={t("semaine_suivante")}
            className="rounded-md border border-border p-2 hover:bg-muted"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide message={erreur === "sans_acces" ? t("edt_vide") : t("indisponible")} />
        ) : seances === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : seances.length === 0 ? (
          <Vide message={t("semaine_vide")} />
        ) : (
          <div className="space-y-5">
            {jours.map((j) => (
              <section key={j}>
                <h3 className="mb-2 text-sm font-semibold">{j}</h3>
                <ul className="space-y-1.5">
                  {seances
                    .filter((s) => jour(s.debut) === j)
                    .map((s) => (
                      <li
                        key={s.id}
                        className="rounded-md border border-border px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-1"
                      >
                        <span className="tabular-nums text-sm font-medium">
                          {heure(s.debut)}–{heure(s.fin)}
                        </span>
                        <span className="font-medium">{s.matiere ?? "—"}</span>
                        {s.groupe && <span className="text-xs text-muted-foreground">{s.groupe}</span>}
                        <span className="text-xs text-muted-foreground">{t(`type_${s.type}`)}</span>
                        {!classeId && s.classe && <span className="text-xs">{s.classe}</span>}
                        {classeId && s.professeur && (
                          <span className={cn("text-xs", s.remplace ? "text-primary" : "text-muted-foreground")}>
                            {s.professeur}
                          </span>
                        )}
                        {s.salle && <span className="text-xs text-muted-foreground">{s.salle}</span>}
                        {s.appelFait && (
                          <span className="ms-auto text-xs text-muted-foreground">{t("appel_fait")}</span>
                        )}
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <CalendarDays className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
