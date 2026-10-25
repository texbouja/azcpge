"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { collesEntre, moyenneDeColles, type ColleDeSuivi, type MatiereDeColles } from "@/lib/sis/colles-moyenne";
import { lundiDe } from "@/lib/sis/colles-dates";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Le relevé des colles d'une classe** (chantier 0.22, lot 9 ; 0.22.1).
 *
 * Une matière à la fois — celles du professeur, toutes pour qui tient le
 * temps. Une ligne par élève, **une colonne par semaine de colle**, dans
 * l'ordre : chaque case porte la note et le colleur, si bien qu'un professeur
 * suit ses élèves aussi chez les autres colleurs. Une semaine n'a de note que
 * pour les élèves qui y passent ; elle garde sa colonne, l'ordre en dépend.
 * La dernière colonne porte la moyenne sur 20 de la période, avec le calcul de
 * la fiche — celui que le devoir « Colles » reprend.
 */
interface Etat {
  annee: string;
  aujourdhui: string;
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  classes: Array<{
    id: string;
    nom: string;
    matieres: Array<{ id: string; nom: string }>;
    /** Les lundis des semaines de colle de la classe, dans l'ordre. */
    semaines: string[];
    eleves: Array<{ personneId: string; eleve: string; matieres: MatiereDeColles[] }>;
  }>;
}

/** `JJ/MM` d'un jour mural, sans passer par une date. */
const jourCourt = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function Colles() {
  const t = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [classeId, setClasseId] = useEtatDeLEcran("classe");
  const [matiereId, setMatiereId] = useEtatDeLEcran("matiere");
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre");

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/colles", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      const frais = (await r.json()) as Etat;
      setEtat(frais);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  // Sans choix, la première classe qui colle : une classe sans colloscope n'a rien à montrer.
  const classe = etat?.classes.find((c) => c.id === classeId) ?? etat?.classes.find((x) => x.matieres.length > 0) ?? etat?.classes[0] ?? null;
  const matiere = classe?.matieres.find((m) => m.id === matiereId) ?? classe?.matieres[0] ?? null;
  const bornes = etat?.trimestres.find((x) => String(x.rang) === trimestre) ?? null;

  /** Les semaines de la période, et les colles de chaque élève semaine par semaine. */
  const releve = useMemo(() => {
    if (!etat || !classe || !matiere) return null;
    const lignes = classe.eleves.map((e) => {
      const toutes = e.matieres.find((m) => m.matiereId === matiere.id)?.colles ?? [];
      const lues = bornes ? collesEntre(toutes, bornes.debut, bornes.fin) : toutes;
      const parSemaine = new Map<string, ColleDeSuivi[]>();
      for (const c of lues) {
        const lundi = lundiDe(c.jour);
        parSemaine.set(lundi, [...(parSemaine.get(lundi) ?? []), c]);
      }
      return { ...e, parSemaine, moyenne: moyenneDeColles(lues) };
    });
    // Les semaines passées de la classe, et celles où une colle a eu lieu
    // hors du cycle (un rattrapage).
    const debut = bornes ? lundiDe(bornes.debut) : "";
    const fin = bornes ? bornes.fin : etat.aujourdhui;
    const lundis = new Set(classe.semaines.filter((l) => l >= debut && l <= fin && l <= etat.aujourdhui));
    for (const l of lignes) for (const lundi of l.parSemaine.keys()) lundis.add(lundi);
    const rang = new Map(classe.semaines.map((l, i) => [l, i + 1]));
    const semaines = [...lundis].sort().map((lundi) => ({ lundi, rang: rang.get(lundi) ?? null }));
    return { semaines, lignes };
  }, [etat, classe, matiere, bornes]);

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("erreur_indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;
  if (!etat.classes.length) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("colles_ecran_vide")}</p>;

  const choix = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="mx-auto max-w-6xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* Sur téléphone, la barre du haut porte déjà le titre. */}
        <h2 className="hidden sm:block me-2 text-base font-semibold">{t("ecran_colles")}</h2>
        <select value={classe?.id ?? ""} onChange={(e) => setClasseId(e.target.value)} aria-label={t("colles_classe")} className={choix}>
          {etat.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        {classe && classe.matieres.length > 1 && (
          <select value={matiere?.id ?? ""} onChange={(e) => setMatiereId(e.target.value)} aria-label={t("colles_matiere")} className={choix}>
            {classe.matieres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </select>
        )}
        {classe && classe.matieres.length === 1 && <span className="px-1 text-sm font-medium">{classe.matieres[0].nom}</span>}
        <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} aria-label={t("colles_periode")} className={choix}>
          <option value="">{t("colles_annee")}</option>
          {etat.trimestres.map((x) => (
            <option key={x.rang} value={String(x.rang)}>
              {t("colles_trimestre", { n: x.rang })}
            </option>
          ))}
        </select>
      </div>

      {!releve || releve.semaines.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("colles_aucune")}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">{t("colles_eleve")}</th>
                {releve.semaines.map((s) => (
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
              {releve.lignes.map((l) => (
                <tr key={l.personneId} className="border-b border-border last:border-0">
                  <td className="sticky left-0 z-10 max-w-[8.5rem] truncate whitespace-nowrap bg-background px-3 py-1.5 sm:max-w-none" title={l.eleve}>
                    {l.eleve}
                  </td>
                  {releve.semaines.map((s) => (
                    <td key={s.lundi} className="px-2 py-1 text-center align-top">
                      {(l.parSemaine.get(s.lundi) ?? []).map((c) => (
                        <div
                          key={c.id}
                          title={[
                            t("colles_case_titre", { jour: jourCourt(c.jour), colleur: c.colleur ?? "—" }),
                            c.absent ? t("colles_absent") : `${nombre(c.note ?? 0)} / ${nombre(c.bareme)}`,
                            c.observations,
                          ]
                            .filter(Boolean)
                            .join("\n")}
                          className="leading-tight"
                        >
                          <div className={cn("tabular-nums", c.absent ? "text-xs text-destructive" : "font-medium")}>
                            {c.absent ? t("colles_absent_court") : nombre(c.note ?? 0)}
                          </div>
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
    </div>
  );
}
