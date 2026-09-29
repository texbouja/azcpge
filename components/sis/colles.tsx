"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { collesEntre, moyenneDeColles, type MatiereDeColles } from "@/lib/sis/colles-moyenne";

/**
 * **Les colles d'une classe — les moyennes, comme *Moyennes* pour les DS**
 * (chantier 0.22, lot 9).
 *
 * Une ligne par élève, une colonne par matière de colle ; la case porte la
 * moyenne sur 20, calculée ici sur le trimestre choisi, avec le calcul de la
 * fiche. C'est ce chiffre qu'un devoir « Colles » reprend parmi les DS.
 */
interface Etat {
  annee: string;
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  classes: Array<{ id: string; nom: string; eleves: Array<{ personneId: string; eleve: string; matieres: MatiereDeColles[] }> }>;
}

export function Colles() {
  const t = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [classeId, setClasseId] = useState("");
  const [trimestre, setTrimestre] = useState("");

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/colles", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      const frais = (await r.json()) as Etat;
      setEtat(frais);
      setClasseId((c) => c || frais.classes[0]?.id || "");
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const classe = etat?.classes.find((c) => c.id === classeId) ?? null;
  const bornes = etat?.trimestres.find((x) => String(x.rang) === trimestre) ?? null;

  /** Les matières de colle de la classe, et la moyenne de chaque élève sur la période. */
  const grille = useMemo(() => {
    if (!classe) return null;
    const matieres = new Map<string, string>();
    for (const e of classe.eleves) for (const m of e.matieres) matieres.set(m.matiereId, m.matiere);
    const colonnes = [...matieres].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom));
    const lignes = classe.eleves.map((e) => ({
      ...e,
      cases: Object.fromEntries(
        colonnes.map((c) => {
          const toutes = e.matieres.find((m) => m.matiereId === c.id)?.colles ?? [];
          const lues = bornes ? collesEntre(toutes, bornes.debut, bornes.fin) : toutes;
          return [c.id, { moyenne: moyenneDeColles(lues), nombre: lues.filter((x) => !x.absent).length, absences: lues.filter((x) => x.absent).length }];
        })
      ),
    }));
    return { colonnes, lignes };
  }, [classe, bornes]);

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("erreur_indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;
  if (!etat.classes.length) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("colles_ecran_vide")}</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={classeId} onChange={(e) => setClasseId(e.target.value)} aria-label={t("colles_classe")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm">
          {etat.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} aria-label={t("colles_periode")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm">
          <option value="">{t("colles_annee")}</option>
          {etat.trimestres.map((x) => (
            <option key={x.rang} value={String(x.rang)}>
              {t("colles_trimestre", { n: x.rang })}
            </option>
          ))}
        </select>
      </div>

      {!grille || grille.colonnes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("colles_aucune")}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="sticky left-0 bg-muted px-3 py-2 font-medium">{t("colles_eleve")}</th>
                {grille.colonnes.map((c) => (
                  <th key={c.id} className="whitespace-nowrap px-3 py-2 text-end font-medium">
                    {c.nom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grille.lignes.map((l) => (
                <tr key={l.personneId} className="border-b border-border last:border-0">
                  <td className="sticky left-0 whitespace-nowrap bg-background px-3 py-1.5">{l.eleve}</td>
                  {grille.colonnes.map((c) => {
                    const x = l.cases[c.id];
                    return (
                      <td
                        key={c.id}
                        className="px-3 py-1.5 text-end tabular-nums"
                        title={t("colles_case_aide", { n: x.nombre, a: x.absences })}
                      >
                        {x.moyenne === null ? <span className="text-muted-foreground">—</span> : nombre(x.moyenne)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
