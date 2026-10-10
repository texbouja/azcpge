"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";


/**
 * **Joindre depuis Contenu** (chantier 0.32, 0.32.5) — un document des
 * éditeurs se **lie** à la publication, sans copie : les élèves lisent ce
 * que l'auteur a enregistré, rendu à la volée, et le suivent à mesure qu'il
 * s'écrit.
 */
interface DocumentListe {
  id: string;
  nom: string;
  chemin: string;
}

export interface DocumentLie {
  /** Le document, dans `Contenu/` de qui publie. */
  id: string;
  nom: string;
}

export function DepuisContenu({ onDocument }: { onDocument: (document: DocumentLie) => void }) {
  const t = useTranslations("lms");
  const [documents, setDocuments] = useState<DocumentListe[] | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async () => {
    setOuvert(true);
    if (documents) return;
    const r = await apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(t("indisponible"));
    setDocuments(((await r.json()) as { documents: DocumentListe[] }).documents);
  };

  const joindre = (d: DocumentListe) => {
    onDocument({ id: d.id, nom: d.nom });
    setOuvert(false);
  };

  if (!ouvert) {
    return (
      <button type="button" onClick={() => void ouvrir()} title={t("depuis_contenu_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
        <FileText className="w-4 h-4" />
        {t("depuis_contenu")}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {!documents ? (
        !erreur && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : documents.length === 0 ? (
        <span className="text-sm text-muted-foreground">{t("editeur_vide")}</span>
      ) : (
        <select
          autoFocus
          value=""
          onChange={(e) => {
            const d = documents.find((x) => x.id === e.target.value);
            if (d) joindre(d);
          }}
          onBlur={() => setOuvert(false)}
          aria-label={t("depuis_contenu")}
          className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          <option value="">{t("depuis_contenu")}</option>
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.chemin ? `${d.chemin}/` : ""}
              {d.nom.replace(/\.md$/i, "")}
            </option>
          ))}
        </select>
      )}
      {erreur && <span className="text-sm text-destructive">{erreur}</span>}
    </span>
  );
}
