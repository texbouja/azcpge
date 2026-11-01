"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Globe } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { FenetreDeChoix } from "@/components/files/fenetre-de-choix";
import { cn } from "@/lib/utils";

/**
 * **Depuis Contenu** (chantier 0.32, 0.32.5 ; fenêtre 0.36.2) — un document
 * des éditeurs, choisi dans la fenêtre de *Depuis Fichiers* : les `.md` que
 * *Files* montre à qui publie, les siens et ceux qu'on lui partage. Ce que
 * le choix devient est à l'appelant — un lien au LMS, un texte à éditer au
 * Mur.
 */
interface DocumentListe {
  id: string;
  nom: string;
  chemin: string;
}

export interface DocumentLie {
  /** Le document, dans les Files de qui publie. */
  id: string;
  nom: string;
}

export function DepuisContenu({ onDocument, className, disabled }: { onDocument: (document: DocumentLie) => void | Promise<void>; className?: string; disabled?: boolean }) {
  const t = useTranslations("lms");
  const tf = useTranslations("depuis_fichiers");
  const [ouvert, setOuvert] = useState(false);
  const [documents, setDocuments] = useState<DocumentListe[] | null>(null);
  const [charge, setCharge] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async () => {
    setOuvert(true);
    setErreur(null);
    setDocuments(null);
    const r = await apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(t("indisponible"));
    setDocuments(((await r.json()) as { documents: DocumentListe[] }).documents);
  };

  const choisir = async (id: string) => {
    const d = documents?.find((x) => x.id === id);
    if (!d) return;
    setCharge(id);
    try {
      await onDocument({ id: d.id, nom: d.nom });
      setOuvert(false);
    } catch {
      setErreur(t("indisponible"));
    } finally {
      setCharge(null);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void ouvrir()}
        disabled={disabled}
        title={t("depuis_contenu_titre")}
        className={cn("inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60", className)}
      >
        <Globe className="w-4 h-4" />
        {t("depuis_contenu")}
      </button>
      {ouvert && (
        <FenetreDeChoix
          titre={t("depuis_contenu")}
          Icone={Globe}
          formats={["md"]}
          choix={
            documents?.map((d) => ({
              id: d.id,
              nom: d.nom.replace(/\.md$/i, ""),
              detail: d.chemin || tf("racine"),
              cherche: d.chemin,
              Icone: FileText,
              title: d.chemin ? `${d.chemin}/${d.nom}` : d.nom,
            })) ?? null
          }
          charge={charge}
          erreur={erreur}
          onChoisir={(id) => void choisir(id)}
          onFerme={() => setOuvert(false)}
        />
      )}
    </>
  );
}
