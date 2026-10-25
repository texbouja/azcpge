"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { LmsFilDeColle } from "@/components/lms/lms-fil-de-colle";
import { CarteDeRapport } from "@/components/lms/carte-de-rapport";
import type { RapportLu } from "@/lib/lms/rapports-eleve";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les rapports de colle de l'élève** (chantier 0.22.2, lot 2) — une carte
 * par colle, les plus récentes d'abord, filtrées par période et par matière.
 * La carte dit la note et ses rubriques, les observations du colleur, et
 * l'énoncé quand le serveur le donne.
 */
/** Ce que la route rend : les nœuds du Drive changés en blobs lisibles (0.22.9). */
type RapportRecu = Omit<RapportLu, "enonce"> & {
  enonce: (Omit<NonNullable<RapportLu["enonce"]>, "inclus"> & { inclus: Array<{ nom: string; type: string; blobId: string | null }> }) | null;
};

interface Etat {
  /** Le Drive du centre : l'énoncé déposé s'y lit, partagé à l'élève. */
  lmsId: string | null;
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  rapports: RapportRecu[];
}


export function LmsRapportsDeColle() {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre");
  const [matiere, setMatiere] = useState("");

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
        lus.map((r) => <CarteDeRapport key={r.id} rapport={r} lmsId={etat.lmsId} pied={<LmsFilDeColle seanceId={r.seanceId} />} />)
      )}
    </div>
  );
}
