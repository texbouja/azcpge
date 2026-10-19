"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ChampsDesPieces, usePiecesDuMur } from "@/components/lms/pieces-du-mur";

/** L'éditeur de *Planche* (0.34.2), chargé à l'ouverture de la modale. */
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/** **L'annonce** : un courrier du professeur aux élèves de ses classes. */
export interface LmsAnnonceProps {
  matiereId: string;
  cibles: Array<{ id: string; nom: string }>;
  ciblesParDefaut: string[];
  onFerme: () => void;
  onFait: (envoyes: number) => void;
}

export function LmsAnnonce({ matiereId, cibles, ciblesParDefaut, onFerme, onFait }: LmsAnnonceProps) {
  const t = useTranslations("lms");
  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState("");
  const [classeIds, setClasseIds] = useState(ciblesParDefaut);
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
      <form onSubmit={envoyer} className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg">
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
              <EditeurMarkdown valeur={texte} onChange={setTexte} />
            </div>
          </div>
          <ChampsDesPieces pieces={pieces} />
          {cleErreur && <p className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours || classeIds.length === 0 || !texte.trim()}
            className={cn("inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60")}
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("envoyer")}
          </button>
        </footer>
      </form>
    </div>
  );
}
