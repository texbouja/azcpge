"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ChampsDesPieces, usePiecesDuMur } from "@/components/lms/pieces-du-mur";
import { EditeurEnDeuxVolets } from "@/components/lms/editeur-en-deux-volets";
import { useAuthStore } from "@/stores/auth-store";
import { garderBrouillon, lireBrouillon, oublierBrouillon } from "@/lib/lms/brouillons";
import { useEnregistrementAuto } from "@/hooks/use-enregistrement-auto";
import { EtatDEnregistrementAffiche } from "@/components/lms/etat-d-enregistrement";

/**
 * **L'annonce** : un courrier du professeur aux élèves de ses classes. Ce qui
 * s'écrit se garde sur l'appareil jusqu'à *Publier* (0.34.7).
 */
export interface LmsAnnonceProps {
  matiereId: string;
  cibles: Array<{ id: string; nom: string }>;
  ciblesParDefaut: string[];
  onFerme: () => void;
  onFait: (envoyes: number) => void;
}

export function LmsAnnonce({ matiereId, cibles, ciblesParDefaut, onFerme, onFait }: LmsAnnonceProps) {
  const t = useTranslations("lms");
  const compte = useAuthStore((s) => s.username) ?? "";
  const cle = `annonce-cours:${matiereId}`;
  /** L'annonce laissée en cours : reprise avant que l'éditeur ne lise son texte. */
  const [garde] = useState(() => {
    try {
      const lu = compte ? lireBrouillon(compte, cle) : null;
      return lu ? (JSON.parse(lu) as { sujet: string; texte: string; classeIds: string[] }) : null;
    } catch {
      return null;
    }
  });
  const [sujet, setSujet] = useState(garde?.sujet ?? "");
  const [texte, setTexte] = useState(garde?.texte ?? "");
  const [classeIds, setClasseIds] = useState(garde?.classeIds ?? ciblesParDefaut);
  const enregistrement = useEnregistrementAuto({
    ecrit: { sujet, texte, classeIds },
    pret: true,
    ecrire: async (corps) => {
      garderBrouillon(compte, cle, JSON.stringify(corps));
      return "local" as const;
    },
    surLAppareil: true,
  });
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
  // Les fichiers (0.66) : après l'annonce et son courrier. Un nouvel essai ne renvoie qu'eux.
  const pieces = usePiecesDuMur("annonce", null);
  const [creee, setCreee] = useState<{ id: string; envoyes: number } | null>(null);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    try {
      if (creee) {
        const refus = await pieces.envoyer(creee.id);
        return refus ? setErreur(refus) : onFait(creee.envoyes);
      }
      const reponse = await apiFetch("/api/lms/annonces", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ matiereId, classeIds, sujet, texte }),
      });
      const corps = (await reponse.json().catch(() => ({}))) as { id?: string; envoyes?: number; error?: string };
      if (!reponse.ok) return setErreur(corps.error ?? "indisponible");
      enregistrement.publie();
      oublierBrouillon(compte, cle);
      if (corps.id) {
        setCreee({ id: corps.id, envoyes: corps.envoyes ?? 0 });
        const refus = await pieces.envoyer(corps.id);
        if (refus) return setErreur(refus);
      }
      onFait(corps.envoyes ?? 0);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={envoyer} className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg lg:max-w-6xl">
        <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3">
          <h2 className="text-base font-semibold">{t("annonce")}</h2>
        </header>
        <div className="space-y-3 px-4 py-4">
          {cibles.length > 1 && (
            <div className="flex flex-wrap gap-3">
              {cibles.map((c) => (
                <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={classeIds.includes(c.id)}
                    onChange={(e) => setClasseIds((v) => (e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id)))}
                  />
                  {c.nom}
                </label>
              ))}
            </div>
          )}
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_sujet")}</span>
            <input value={sujet} onChange={(e) => setSujet(e.target.value)} maxLength={200} required className={champ} />
          </label>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_texte")}</span>
            <div className="overflow-hidden rounded-md border border-border">
              <EditeurEnDeuxVolets valeur={texte} onChange={setTexte} />
            </div>
          </div>
          <ChampsDesPieces pieces={pieces} />
          {cleErreur && <p className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-border bg-background px-4 py-3">
          <EtatDEnregistrementAffiche etat={enregistrement.etat} titreLocal={t("annonce_garde_local_titre")} className="me-auto" />
          <button
            type="button"
            onClick={() => {
              void enregistrement.sauver();
              onFerme();
            }}
            className="rounded-md px-3 py-2 text-sm hover:bg-muted"
          >
            {t("fermer")}
          </button>
          <button
            type="submit"
            disabled={enCours || classeIds.length === 0 || !texte.trim()}
            className={cn("inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60")}
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("publier")}
          </button>
        </footer>
      </form>
    </div>
  );
}
