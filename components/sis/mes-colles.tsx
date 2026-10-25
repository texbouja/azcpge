"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { collesEntre, moyenneDeColles, type ColleDeSuivi, type MatiereDeColles } from "@/lib/sis/colles-moyenne";
import { lundiDe } from "@/lib/sis/colles-dates";
import { jourDecale } from "@/lib/sis/recurrence";
import { CollesDeLaSemaine, type ColleDeLEleve } from "@/components/sis/colles-de-la-semaine";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran, useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Colles, l'écran de l'élève** (chantier 0.22.2, lot 1) — sa semaine de
 * colles, puis l'historique de ses résultats : une ligne par matière, une
 * colonne par semaine de colle de sa classe, la note et le colleur dans la
 * case, la moyenne sur 20 en dernière colonne, par le calcul de la fiche.
 */
interface Etat {
  aujourdhui: string;
  lundi: string;
  semaine: ColleDeLEleve[];
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  /** Les lundis des semaines de colle de sa classe, dans l'ordre. */
  semaines: string[];
  matieres: MatiereDeColles[];
}

const jourCourt = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function MesColles() {
  const t = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [lundi, setLundi] = useEtatFacultatifDeLEcran("lundi");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre");

  const charger = useCallback(async (du: string | null) => {
    try {
      const r = await apiFetch(`/api/sis/mes-colles${du ? `?du=${du}` : ""}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger(lundi);
  }, [charger, lundi]);

  const bornes = etat?.trimestres.find((x) => String(x.rang) === trimestre) ?? null;

  const historique = useMemo(() => {
    if (!etat) return null;
    const lignes = etat.matieres.map((m) => {
      const lues = bornes ? collesEntre(m.colles, bornes.debut, bornes.fin) : m.colles;
      const parSemaine = new Map<string, ColleDeSuivi[]>();
      for (const c of lues) {
        const l = lundiDe(c.jour);
        parSemaine.set(l, [...(parSemaine.get(l) ?? []), c]);
      }
      return { matiereId: m.matiereId, matiere: m.matiere, parSemaine, moyenne: moyenneDeColles(lues) };
    });
    // Les semaines passées de la classe, et celles d'une colle hors du cycle (un rattrapage).
    const debut = bornes ? lundiDe(bornes.debut) : "";
    const fin = bornes ? bornes.fin : etat.aujourdhui;
    const lundis = new Set(etat.semaines.filter((l) => l >= debut && l <= fin && l <= etat.aujourdhui));
    for (const l of lignes) for (const s of l.parSemaine.keys()) lundis.add(s);
    const rang = new Map(etat.semaines.map((l, i) => [l, i + 1]));
    return { semaines: [...lundis].sort().map((l) => ({ lundi: l, rang: rang.get(l) ?? null })), lignes };
  }, [etat, bornes]);

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("erreur_indisponible")}</p>;
  if (!etat || !historique) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;

  const fleche = "rounded-md border border-border p-1.5 hover:bg-muted";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-4">
      <h2 className="hidden sm:block text-base font-semibold">{t("ecran_mes_colles")}</h2>
      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <h2 className="me-auto text-sm font-semibold">{t("mes_colles_semaine")}</h2>
          <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, -7))} title={t("semaine_precedente")} aria-label={t("semaine_precedente")} className={fleche}>
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm tabular-nums">
            {jourCourt(etat.lundi)} → {jourCourt(jourDecale(etat.lundi, 5))}
          </span>
          <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, 7))} title={t("semaine_suivante")} aria-label={t("semaine_suivante")} className={fleche}>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <CollesDeLaSemaine colles={etat.semaine} vide={t("mes_colles_aucune_semaine")} />
      </section>

      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <h2 className="me-auto text-sm font-semibold">{t("mes_colles_resultats")}</h2>
          <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} aria-label={t("colles_periode")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm">
            <option value="">{t("colles_annee")}</option>
            {etat.trimestres.map((x) => (
              <option key={x.rang} value={String(x.rang)}>
                {t("colles_trimestre", { n: x.rang })}
              </option>
            ))}
          </select>
        </div>
        {historique.lignes.length === 0 || historique.semaines.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("colles_aucune")}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">{t("colles_matiere")}</th>
                  {historique.semaines.map((s) => (
                    <th key={s.lundi} className="px-2 py-1.5 text-center font-medium">
                      <div className="tabular-nums">{s.rang ? t("colloscope_semaine", { n: s.rang }) : "·"}</div>
                      <div className="text-[11px] font-normal tabular-nums text-muted-foreground">{jourCourt(s.lundi)}</div>
                    </th>
                  ))}
                  <th className="sticky right-0 z-10 bg-muted px-2 py-2 text-end font-medium sm:px-3" title={t("colles_moyenne_aide")}>
                    {t("colles_moyenne")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {historique.lignes.map((l) => (
                  <tr key={l.matiereId} className="border-b border-border last:border-0">
                    <td className="sticky left-0 z-10 max-w-[8.5rem] truncate whitespace-nowrap bg-background px-3 py-1.5 sm:max-w-none" title={l.matiere}>
                      {l.matiere}
                    </td>
                    {historique.semaines.map((s) => (
                      <td key={s.lundi} className="px-2 py-1 text-center align-top">
                        {(l.parSemaine.get(s.lundi) ?? []).map((c) => (
                          <div
                            key={c.id}
                            title={[t("colles_case_titre", { jour: jourCourt(c.jour), colleur: c.colleur ?? "—" }), c.absent ? t("colles_absent") : `${nombre(c.note ?? 0)} / ${nombre(c.bareme)}`].join("\n")}
                            className="leading-tight"
                          >
                            <div className={cn("tabular-nums", c.absent ? "text-xs text-destructive" : "font-medium")}>{c.absent ? t("colles_absent_court") : nombre(c.note ?? 0)}</div>
                            <div className="max-w-[6.5rem] truncate text-[11px] text-muted-foreground">{c.colleurNom ?? c.colleur ?? "—"}</div>
                          </div>
                        ))}
                      </td>
                    ))}
                    <td className="sticky right-0 z-10 bg-background px-2 py-1.5 text-end font-medium tabular-nums sm:px-3">
                      {l.moyenne === null ? <span className="text-muted-foreground">—</span> : nombre(l.moyenne)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
