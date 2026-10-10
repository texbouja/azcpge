"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Download, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { creerSource } from "@/lib/lms/source-de-texte";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";

/**
 * **Lire un document publié** (0.32.4) — le texte joint depuis Contenu,
 * rendu par la visionneuse des éditeurs, à la taille de l'écran : formules,
 * encadrés, mode présentation, plein écran. Ses images sont ses compagnons ;
 * son PDF se télécharge d'ici. Tout se lit dans le compte `lms`, au nom du
 * lecteur.
 */
export interface FichierDuDocument {
  nom: string;
  type: string | null;
  blobId: string;
}

export function LectureDocument({
  titre,
  texte: fichierTexte,
  compagnons,
  lmsId,
  onFerme,
}: {
  titre: string;
  texte: FichierDuDocument;
  compagnons: FichierDuDocument[];
  lmsId: string;
  onFerme: () => void;
}) {
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const [texte, setTexte] = useState<string | null>(null);
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const [echec, setEchec] = useState(false);
  const pdf = compagnons.find((c) => /\.pdf$/i.test(c.nom));

  useEffect(() => {
    if (!client) return;
    let vivant = true;
    const urls: string[] = [];
    void client
      .fetchBlob(fichierTexte.blobId, fichierTexte.nom, fichierTexte.type ?? undefined, lmsId)
      .then(async (b) => vivant && setTexte(await b.text()))
      .catch(() => vivant && setEchec(true));
    void (async () => {
      const lues = new Map<string, string>();
      for (const c of compagnons) {
        if (!/^image\//.test(c.type ?? "")) continue;
        const url = await client.fetchBlobAsObjectUrl(c.blobId, c.nom, c.type ?? undefined, lmsId).catch(() => null);
        if (url) {
          urls.push(url);
          lues.set(c.nom, url);
        }
      }
      if (vivant) setImages(lues);
    })();
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [client, fichierTexte, compagnons, lmsId]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => e.key === "Escape" && !document.fullscreenElement && onFerme();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [onFerme]);

  // Une copie figée : la source ne change jamais.
  const source = useMemo(() => (texte === null ? null : creerSource(texte)), [texte]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={titre} className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex flex-none items-center gap-2 border-b border-border px-3 py-2">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{titre}</h2>
        {pdf && client && (
          <button
            type="button"
            onClick={() => void client.downloadBlob(pdf.blobId, pdf.nom, pdf.type ?? "application/pdf", lmsId)}
            title={t("telecharger_pdf")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
        )}
        <button type="button" onClick={onFerme} title={t("fermer")} aria-label={t("fermer")} className="rounded p-1.5 hover:bg-muted">
          <X className="h-5 w-5" />
        </button>
      </div>
      {echec ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown source={source} images={images} encadres={encadres} className="min-h-0 flex-1" />
      )}
    </div>,
    document.body,
  );
}
