"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { useSisStore } from "@/stores/sis-store";
import { cn } from "@/lib/utils";
import { Classes, grillesRetenues } from "@/components/sis/classes";
import { Moyennes } from "@/components/sis/moyennes";
import { NotesDuSuivi, type SuiviDeFiche } from "@/components/sis/fiche";

/**
 * **Relevés de l'écrit** (chantier 0.04.10) — *Mes classes* et *Moyennes* en
 * un écran : *Par élève*, les cartes des élèves ; *Par matière*, les grilles.
 * L'élève n'y lit que son relevé, sous son nom.
 */
export type OngletDesReleves = "eleve" | "matiere";

export function RelevesDeLEcrit({ classeId, onglet: demande }: { classeId: string | null; onglet?: OngletDesReleves }) {
  const t = useTranslations("sis");
  // *Par élève* lit les classes : qui ne le peut pas (l'élève) lit le sien.
  const parClasse = useSisStore((s) => !!s.session?.ecrans.classes && Object.keys(s.session.ecrans.classes).length > 0);
  const [dansLAdresse, poser] = useEtatDeLEcran("vue", "eleve");
  const [onglet, setOnglet] = useState<OngletDesReleves>(demande ?? (dansLAdresse === "matiere" ? "matiere" : "eleve"));
  const choisir = (o: OngletDesReleves) => {
    setOnglet(o);
    poser(o);
  };

  const [cochees, setCochees] = useState<string[]>([]);
  const suivreCochees = useCallback((ids: string[]) => setCochees(ids), []);
  const [export_, setExport] = useState<"en_cours" | "rien" | "echec" | null>(null);

  /** **Exporter** : ce que l'onglet montre, en classeur (0.04.11) — ses filtres, sa grille de coefficients. */
  const exporter = async () => {
    setExport("en_cours");
    const q = new URLSearchParams({ vue: onglet });
    if (onglet === "matiere") {
      const adresse = new URLSearchParams(window.location.search);
      for (const cle of ["classe", "matiere", "trimestre"]) {
        const v = adresse.get(cle);
        if (v) q.set(cle, v);
      }
    } else {
      q.set("classes", cochees.join(","));
      q.set("grilles", Object.entries(grillesRetenues()).map(([f, id]) => `${f}:${id}`).join(","));
    }
    const r = await apiFetch(`/api/sis/releves/ecrit/export?${q}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setExport(r?.status === 404 ? "rien" : "echec");
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "releve-ecrit.xlsx";
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = nom;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setExport(null);
  };

  if (!parClasse) return <ReleveDeLEleve />;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 pt-3">
        <h2 className="hidden pb-2 text-base font-semibold sm:block">{t("ecran_releves_ecrit")}</h2>
        <div role="tablist" className="flex gap-1">
          {(["eleve", "matiere"] as const).map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              aria-selected={onglet === o}
              onClick={() => choisir(o)}
              className={cn(
                "-mb-px border-b-2 px-3 pb-2 text-sm",
                onglet === o ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`releves_onglet_${o}`)}
            </button>
          ))}
        </div>
        <div className="ms-auto flex items-center gap-2 pb-2">
          {export_ === "rien" && <span className="text-xs text-muted-foreground">{t("releves_export_rien")}</span>}
          {export_ === "echec" && <span role="alert" className="text-xs text-destructive">{t("erreur_indisponible")}</span>}
          <button
            type="button"
            onClick={() => void exporter()}
            disabled={export_ === "en_cours" || (onglet === "eleve" && !cochees.length)}
            title={t("releves_exporter_aide")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50"
          >
            {export_ === "en_cours" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {t("releves_exporter")}
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1">{onglet === "matiere" ? <Moyennes integre /> : <Classes classeId={classeId} integre onCochees={suivreCochees} />}</div>
    </div>
  );
}

/** **Le relevé de l'élève** : ses notes, ses moyennes, ses rangs — sous son nom. */
function ReleveDeLEleve() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<{ nom: string; suivi: SuiviDeFiche | null } | "erreur" | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      const r = await apiFetch("/api/sis/moi", { headers: getActiveAccountSlotHeaders() });
      if (!vivant) return;
      if (!r.ok) return setEtat("erreur");
      const c = (await r.json()) as { personne: { prenom: string; nom: string } | null; suivi?: SuiviDeFiche | null };
      setEtat({ nom: c.personne ? `${c.personne.prenom} ${c.personne.nom}` : "", suivi: c.suivi ?? null });
    })().catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, []);

  if (etat === null) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  if (etat === "erreur") return <p role="alert" className="m-4 text-sm text-destructive">{t("erreur_indisponible")}</p>;
  return (
    <div className="h-full overflow-auto px-4 py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        <h2 className="hidden text-base font-semibold sm:block">{etat.nom}</h2>
        {etat.suivi ? <NotesDuSuivi suivi={etat.suivi} /> : <p className="text-sm text-muted-foreground">{t("classes_aucune_note")}</p>}
      </div>
    </div>
  );
}
