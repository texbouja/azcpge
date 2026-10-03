"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, FileText, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { rangDuJour } from "@/lib/sis/recurrence";
import { TexteDeMessage, TexteRiche } from "@/components/fils/texte";
import { useAuthStore } from "@/stores/auth-store";
import { LmsFilDeColle } from "@/components/lms/lms-fil-de-colle";
import type { RapportLu } from "@/lib/lms/rapports-eleve";

/**
 * **Les rapports de colle de l'élève** (chantier 0.22.2, lot 2) — une carte
 * par colle, les plus récentes d'abord, filtrées par période et par matière.
 * La carte dit la note et ses rubriques, les observations du colleur, et
 * l'énoncé quand le serveur le donne.
 */
type RapportRecu = Omit<RapportLu, "enonce"> & { enonce: (NonNullable<RapportLu["enonce"]> & { blobId: string | null; type: string | null }) | null };

interface Etat {
  /** Le Drive du centre : l'énoncé déposé s'y lit, partagé à l'élève. */
  lmsId: string | null;
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  rapports: RapportRecu[];
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const jj_mm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function LmsRapportsDeColle() {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [trimestre, setTrimestre] = useState("");
  const [matiere, setMatiere] = useState("");
  const client = useAuthStore((s) => s.client);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/lms/colles/mes-rapports", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const matieres = useMemo(() => {
    const vues = new Map<string, string>();
    for (const r of etat?.rapports ?? []) vues.set(r.matiereId, r.matiere);
    return [...vues].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom));
  }, [etat]);

  if (erreur) return <p className="text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat) return <Loader2 className="w-5 h-5 animate-spin mx-auto my-6 text-muted-foreground" />;

  const bornes = etat.trimestres.find((x) => String(x.rang) === trimestre) ?? null;
  const lus = etat.rapports.filter((r) => (!matiere || r.matiereId === matiere) && (!bornes || (r.jour >= bornes.debut && r.jour <= bornes.fin)));
  const choix = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} aria-label={ts("colles_periode")} className={choix}>
          <option value="">{ts("colles_annee")}</option>
          {etat.trimestres.map((x) => (
            <option key={x.rang} value={String(x.rang)}>
              {ts("colles_trimestre", { n: x.rang })}
            </option>
          ))}
        </select>
        {matieres.length > 1 && (
          <select value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label={ts("colles_matiere")} className={choix}>
            <option value="">{t("rapports_toutes_matieres")}</option>
            {matieres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </select>
        )}
      </div>
      {lus.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("rapports_aucun")}</p>
      ) : (
        lus.map((r) => (
          <article key={r.id} className="space-y-2 rounded-md border border-border p-3">
            <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
              <span className="font-medium">{r.matiere}</span>
              <span>{`${ts(JOURS[rangDuJour(r.jour)])} ${jj_mm(r.jour)}`}</span>
              {r.colleur && <span className="text-muted-foreground">{r.colleur}</span>}
              {r.nature === "simulation" && <span className="text-xs text-muted-foreground">{t("colles_simulation")}</span>}
              <span className="ms-auto rounded bg-primary/10 px-2 py-0.5 font-semibold tabular-nums text-primary">
                {nombre(r.note)} / {nombre(r.bareme)}
              </span>
            </header>
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs sm:grid-cols-[1fr_auto_1fr_auto]">
              {r.rubriques.map((x) => (
                <div key={x.libelle} className="contents">
                  <dt className="truncate text-muted-foreground" title={x.libelle}>
                    {x.libelle}
                  </dt>
                  <dd className="text-end tabular-nums">
                    {nombre(x.note)} / {nombre(x.maximum)}
                  </dd>
                </div>
              ))}
            </dl>
            {r.observations && <TexteDeMessage texte={r.observations} />}
            {r.enonce && (
              <section className="space-y-1 border-t border-border pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("rapport_enonce")}</h3>
                {r.enonce.mode === "riche" && r.enonce.source ? (
                  <TexteRiche json={r.enonce.source} />
                ) : r.enonce.mode === "markdown" && r.enonce.source ? (
                  <TexteDeMessage texte={r.enonce.source} />
                ) : r.enonce.fichierNom && r.enonce.blobId && etat.lmsId && client ? (
                  <button
                    type="button"
                    onClick={() => void client.downloadBlob(r.enonce!.blobId as string, r.enonce!.fichierNom as string, r.enonce!.type ?? undefined, etat.lmsId as string)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-sm hover:bg-muted"
                  >
                    <Download className="w-4 h-4" />
                    {r.enonce.fichierNom}
                  </button>
                ) : r.enonce.fichierNom ? (
                  <p className="inline-flex items-center gap-1 text-sm">
                    <FileText className="w-4 h-4" />
                    {r.enonce.fichierNom}
                  </p>
                ) : null}
              </section>
            )}
            <LmsFilDeColle seanceId={r.seanceId} />
          </article>
        ))
      )}
    </div>
  );
}
