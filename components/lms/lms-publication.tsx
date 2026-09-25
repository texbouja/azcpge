"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Clock, Download, Eye, EyeOff, FileText, Loader2, Pencil, Trash2, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { getFilePreviewKind } from "@/lib/file-preview";
import { heureMuraleAffichee, instantAffiche, tailleAffichee } from "@/lib/lms/affichage";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { ImagePreviewModal } from "@/components/files/image-preview-modal";
import { FilePreviewModal } from "@/components/files/file-preview-modal";
import { LmsFormulaire } from "@/components/lms/lms-formulaire";
import { DisqueCategorie } from "@/components/lms/lms-categorie";
import type { Categorie, Detail, Portee } from "@/components/lms/types";

/**
 * **La page d'une publication** : ce que l'auteur a écrit, puis les pièces.
 * Un PDF ou une image s'ouvre dans l'aperçu de Files ; le reste se
 * télécharge. Les pièces se lisent dans le compte `lms`, au nom du lecteur.
 */
export interface LmsPublicationProps {
  id: string;
  hrefRetour: string;
  portee: Portee;
  categories: Categorie[];
  cibles: Array<{ id: string; nom: string }>;
  fuseau: string;
  onChange: () => void;
}

export function LmsPublication({ id, hrefRetour, portee, categories, cibles, fuseau, onChange }: LmsPublicationProps) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const client = useAuthStore((s) => s.client);
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [apercu, setApercu] = useState<{ nom: string; blobId: string; type: string; image: boolean } | null>(null);
  const [corriger, setCorriger] = useState(false);
  const [supprimer, setSupprimer] = useState(false);
  const [retirer, setRetirer] = useState(false);
  const [aRetirer, setARetirer] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const reponse = await apiFetch(`/api/lms/publications/${id}`, { headers: getActiveAccountSlotHeaders() });
    if (!reponse.ok) return setIntrouvable(true);
    setDetail((await reponse.json()) as Detail);
  }, [id]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (introuvable) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>;
  if (!detail) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;

  const { publication: pub, pieces, lmsId } = detail;
  const categorie = categories.find((c) => c.id === pub.categorieId);

  const telecharger = (p: Detail["pieces"][number]) => {
    if (client && p.blobId && lmsId) void client.downloadBlob(p.blobId, p.nom, p.type ?? undefined, lmsId);
  };

  const patch = async (corps: Record<string, unknown>) => {
    await apiFetch(`/api/lms/publications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    });
    await charger();
    onChange();
  };

  const etat = pub.retireeLe
    ? t("etat_retiree")
    : pub.publieeLe
      ? instantAffiche(pub.publieeLe, fuseau, locale)
      : pub.programmeePour
        ? `${t("etat_programmee")} ${heureMuraleAffichee(pub.programmeePour)}`
        : "";

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
      <div className="flex items-center gap-2">
        <Link href={hrefRetour} className="p-1.5 -ms-1.5 rounded hover:bg-muted" aria-label={t("retour")}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        {categorie && <DisqueCategorie categorie={categorie} petit />}
        <span className="text-xs text-muted-foreground truncate">{etat}</span>
        <div className="ms-auto flex gap-1">
          {pub.modifiable && !pub.retireeLe && (
            <button type="button" onClick={() => setCorriger(true)} title={t("corriger")} className="p-1.5 rounded hover:bg-muted">
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {pub.retirable && (
            <button type="button" onClick={() => setRetirer(true)} title={t("retirer_publication")} className="p-1.5 rounded hover:bg-muted">
              <EyeOff className="w-4 h-4" />
            </button>
          )}
          {pub.auteurEstMoi && (
            <button type="button" onClick={() => setSupprimer(true)} title={t("supprimer_publication")} className="p-1.5 rounded hover:bg-muted text-red-600">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <h2 className="text-xl font-semibold break-words">{pub.titre}</h2>
      {pub.echec && <p className="text-sm text-red-500">{t("echec_minuteur")}</p>}
      {pub.description && <p className="text-sm whitespace-pre-wrap break-words">{pub.description}</p>}

      <ul className="divide-y divide-border rounded-md border border-border">
        {pieces.map((p) => {
          const genre = getFilePreviewKind(p.nom, p.type ?? undefined);
          return (
            <li key={p.id} className="flex items-center gap-2 px-3 py-2">
              <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm truncate">{p.nom}</p>
                <p className="text-xs text-muted-foreground">
                  {tailleAffichee(p.taille, locale)}
                  {p.enAttente && p.programmeePour && (
                    <span className="inline-flex items-center gap-1 ms-2">
                      <Clock className="w-3 h-3" />
                      {heureMuraleAffichee(p.programmeePour)}
                    </span>
                  )}
                </p>
              </div>
              {p.blobId && genre !== "unsupported" && (
                <button
                  type="button"
                  onClick={() => setApercu({ nom: p.nom, blobId: p.blobId as string, type: p.type ?? "", image: genre === "image" })}
                  title={t("apercu")}
                  className="p-1.5 rounded hover:bg-muted"
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}
              {p.blobId && (
                <button type="button" onClick={() => telecharger(p)} title={t("telecharger")} className="p-1.5 rounded hover:bg-muted">
                  <Download className="w-4 h-4" />
                </button>
              )}
              {pub.modifiable && !pub.retireeLe && (
                <button type="button" onClick={() => setARetirer(p.id)} title={t("retirer")} className="p-1.5 rounded hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {apercu && client && lmsId && (apercu.image ? (
        <ImagePreviewModal
          name={apercu.nom}
          onClose={() => setApercu(null)}
          onDownload={async () => client.downloadBlob(apercu.blobId, apercu.nom, apercu.type, lmsId)}
          getImageUrl={async () => client.fetchBlobAsObjectUrl(apercu.blobId, apercu.nom, apercu.type, lmsId)}
        />
      ) : (
        <FilePreviewModal
          name={apercu.nom}
          onClose={() => setApercu(null)}
          onDownload={() => client.downloadBlob(apercu.blobId, apercu.nom, apercu.type, lmsId)}
          getFileContent={async () => ({
            blob: await client.fetchBlob(apercu.blobId, apercu.nom, apercu.type, lmsId),
            contentType: apercu.type || "application/octet-stream",
          })}
        />
      ))}

      {corriger && (
        <LmsFormulaire
          portee={portee}
          matiereId={pub.matiereId}
          categories={categories}
          cibles={cibles}
          ciblesParDefaut={pub.classeIds}
          detail={detail}
          onFerme={() => setCorriger(false)}
          onFait={async () => {
            setCorriger(false);
            await charger();
            onChange();
          }}
        />
      )}

      {supprimer && (
        <SupprimerPublication
          titre={pub.titre}
          pieces={pieces.length}
          onFerme={() => setSupprimer(false)}
          onChoix={async (fichiers) => {
            setSupprimer(false);
            const reponse = await apiFetch(`/api/lms/publications/${id}?fichiers=${fichiers}`, {
              method: "DELETE",
              headers: getActiveAccountSlotHeaders(),
            });
            onChange();
            if (reponse.ok) router.replace(hrefRetour);
            else await charger();
          }}
        />
      )}
      <ConfirmDialog
        isOpen={retirer}
        onClose={() => setRetirer(false)}
        onConfirm={async () => {
          setRetirer(false);
          await apiFetch(`/api/lms/publications/${id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
          await charger();
          onChange();
        }}
        title={t("retirer_publication")}
        message={pub.titre}
        confirmText={t("retirer")}
        variant="destructive"
      />
      <ConfirmDialog
        isOpen={!!aRetirer}
        onClose={() => setARetirer(null)}
        onConfirm={async () => {
          const piece = aRetirer;
          setARetirer(null);
          if (piece) await patch({ retirer: [piece] });
        }}
        title={t("retirer_piece")}
        message={pieces.find((p) => p.id === aRetirer)?.nom ?? ""}
        confirmText={t("retirer")}
        variant="destructive"
      />
    </div>
  );
}

/**
 * Supprimer une publication : elle quitte le LMS. S'il y a des pièces,
 * l'auteur dit ce que deviennent ses fichiers — le geste porte la réponse.
 */
function SupprimerPublication({
  titre,
  pieces,
  onFerme,
  onChoix,
}: {
  titre: string;
  pieces: number;
  onFerme: () => void;
  onChoix: (fichiers: "supprimer" | "garder") => void;
}) {
  const t = useTranslations("lms");
  const dialogue = useFocusTrap({ isActive: true, onEscape: onFerme, restoreFocus: true });
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onFerme()}>
      <div ref={dialogue} role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-lg border border-border bg-background shadow-xl">
        <div className="p-6">
          <h2 className="text-lg font-semibold">{t("supprimer_publication")}</h2>
          <p className="mt-2 text-sm text-muted-foreground break-words">{titre}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-6 pb-6">
          <Button variant="outline" onClick={onFerme}>{t("annuler")}</Button>
          {pieces > 0 ? (
            <>
              <Button variant="outline" onClick={() => onChoix("garder")} title={t("garder_fichiers_aide")}>
                {t("garder_fichiers")}
              </Button>
              <Button variant="destructive" onClick={() => onChoix("supprimer")}>{t("supprimer_fichiers")}</Button>
            </>
          ) : (
            <Button variant="destructive" onClick={() => onChoix("supprimer")}>{t("supprimer")}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
