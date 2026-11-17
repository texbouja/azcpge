"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { useSisStore } from "@/stores/sis-store";
import { cn } from "@/lib/utils";
import { Classes } from "@/components/sis/classes";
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
      </div>
      <div className="min-h-0 flex-1">{onglet === "matiere" ? <Moyennes integre /> : <Classes classeId={classeId} integre />}</div>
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
