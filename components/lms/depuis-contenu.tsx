"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

import { fichiersAppeles } from "@/lib/lms/fichiers-appeles";

/**
 * **Joindre depuis Contenu** (chantier 0.32, 0.32.4) — un document des
 * éditeurs devient une pièce de la publication : son texte, que l'élève lit
 * rendu à la taille de son écran, avec ses **compagnons** — les images de
 * son dossier qu'il appelle, et son PDF, composé à cet instant. Une copie
 * figée : le document peut changer ensuite, la publication garde celui-ci.
 */
interface DocumentListe {
  id: string;
  nom: string;
  chemin: string;
}

/** Un compagnon : un fichier à envoyer, ou un fichier déjà dans Files, par son blob. */
export type Compagnon = { fichier: File } | { blobId: string; nom: string; type: string };

export interface DocumentJoint {
  fichier: File;
  compagnons: Compagnon[];
}

export function DepuisContenu({ onDocument }: { onDocument: (document: DocumentJoint) => void }) {
  const t = useTranslations("lms");
  const [documents, setDocuments] = useState<DocumentListe[] | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async () => {
    setOuvert(true);
    if (documents) return;
    const r = await apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(t("indisponible"));
    setDocuments(((await r.json()) as { documents: DocumentListe[] }).documents);
  };

  const joindre = async (d: DocumentListe) => {
    setEnCours(true);
    setErreur(null);
    const entetes = { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() };
    const [lu, pdf] = await Promise.all([
      apiFetch(`/api/lms/contenu/${encodeURIComponent(d.id)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null),
      apiFetch("/api/lms/contenu/pdf", { method: "POST", headers: entetes, body: JSON.stringify({ id: d.id }) }).catch(() => null),
    ]);
    setEnCours(false);
    if (!lu?.ok || !pdf?.ok) {
      const corps = (await pdf?.json().catch(() => ({}))) as { detail?: string } | undefined;
      return setErreur(corps?.detail ?? t("indisponible"));
    }
    const { texte, fichiers } = (await lu.json()) as { texte: string; fichiers: Array<{ nom: string; type: string; blobId: string | null }> };
    const base = d.nom.replace(/\.md$/i, "");
    const appeles = fichiersAppeles(texte, fichiers.map((f) => f.nom));
    onDocument({
      fichier: new File([texte], `${base}.md`, { type: "text/markdown" }),
      compagnons: [
        { fichier: new File([await pdf.blob()], `${base}.pdf`, { type: "application/pdf" }) },
        ...fichiers
          .filter((f) => f.blobId && appeles.includes(f.nom))
          .map((f) => ({ blobId: f.blobId as string, nom: f.nom, type: f.type || "application/octet-stream" })),
      ],
    });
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
          disabled={enCours}
          onChange={(e) => {
            const d = documents.find((x) => x.id === e.target.value);
            if (d) void joindre(d);
          }}
          onBlur={() => !enCours && setOuvert(false)}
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
      {enCours && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      {erreur && <span className="text-sm text-destructive">{erreur}</span>}
    </span>
  );
}
