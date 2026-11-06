"use client";

import { useCallback, useEffect, useState } from "react";
import { imageBlobUrl } from "@/lib/file-preview";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Clock, Copy, Download, Eye, FileText, Globe, Loader2, Pencil, Trash2, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Superposition } from "@/components/sis/superposition";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { getFilePreviewKind } from "@/lib/file-preview";
import { heureMuraleAffichee, heureMuraleEnMots, tailleAffichee } from "@/lib/lms/affichage";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ImagePreviewModal } from "@/components/files/image-preview-modal";
import { FilePreviewModal } from "@/components/files/file-preview-modal";
import { WopiEditor } from "@/components/files/wopi-editor";
import { LecturePdf, OeilPdf, enregistrerLeBlob, estUnPdf } from "@/components/lms/lecture-pdf";
import { LmsFormulaire } from "@/components/lms/lms-formulaire";
import { LectureDocument, type DocumentALire } from "@/components/lms/lecture-document";
import type { Projet } from "@/lib/lms/projet";
import { fichiersAppeles } from "@/lib/lms/fichiers-appeles";
import { DisqueCategorie } from "@/components/lms/lms-categorie";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import type { Categorie, Detail, Portee } from "@/components/lms/types";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";

/** Un document bureautique : OnlyOffice l'ouvre, en lecture seule, à tout lecteur de la publication (6 nov.). */
const BUREAUTIQUE = /\.(docx?|pptx?|ppsx|xlsx?|odt|odp|ods|rtf)$/i;

/**
 * **La page d'une publication** : ce que l'auteur a écrit, puis les pièces.
 * Un PDF ou une image s'ouvre dans l'aperçu de Files ; le reste se
 * télécharge. Les pièces se lisent dans le compte `lms`, au nom du lecteur.
 *
 * Un **document** de Contenu est une ligne : il s'ouvre dans la page
 * (`…/p/<id>/d/<lien>`), rendu à la taille de l'écran depuis ce que son
 * auteur a enregistré (0.32.5), et son PDF se compose à la demande. La copie
 * figée d'avant (0.32.4) s'ouvre de même ; ses compagnons ne se montrent pas.
 */
interface FichierDuDocument {
  nom: string;
  type: string | null;
  blobId: string;
}

export interface LmsPublicationProps {
  id: string;
  /** Le document lié ouvert dans la page (`…/p/<id>/d/<lien>`, 0.32.5). */
  documentId?: string | null;
  hrefRetour: string;
  portee: Portee;
  categories: Categorie[];
  cibles: Array<{ id: string; nom: string }>;
  /** Où reprendre une publication d'archive : les cours et activités vivants de l'auteur. */
  destinations?: Array<{
    href: string;
    libelle: string;
    portee: Portee;
    cibles: Array<{ id: string; nom: string }>;
    ciblesParDefaut: string[];
    matiereId: string | null;
  }>;
  onChange: () => void;
}

export function LmsPublication({ id, documentId, hrefRetour, portee, categories, cibles, destinations = [], onChange }: LmsPublicationProps) {
  const router = useRouter();
  const [reprendre, setReprendre] = useState<{ index: number; pret: boolean } | null>(null);
  const t = useTranslations("lms");
  const locale = useLocale();
  const client = useAuthStore((s) => s.client);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [apercu, setApercu] = useState<{ nom: string; blobId: string; type: string; image: boolean } | null>(null);
  // Un document bureautique, ouvert dans OnlyOffice en lecture seule (6 nov.).
  const [bureautique, setBureautique] = useState<{ nom: string; blobId: string; type: string; taille: number | null } | null>(null);
  /** Un PDF joint s'ouvre dans la liseuse du LMS (0.37), pas dans l'aperçu de Files. */
  const [lecturePdf, setLecturePdf] = useState<{ id: string; nom: string; blobId: string; type: string } | null>(null);
  const [lecture, setLecture] = useState<{ titre: string; texte: FichierDuDocument; compagnons: FichierDuDocument[] } | null>(null);
  const [corriger, setCorriger] = useState(false);
  const [retirer, setRetirer] = useState(false);
  const [aRetirer, setARetirer] = useState<string | null>(null);
  const [aDelier, setADelier] = useState<string | null>(null);
  const [commentaires, setCommentaires] = useState(0);
  const compterLesCommentaires = useCallback((e: EtatDuFil) => setCommentaires(e.messages.filter((m) => !m.masque).length), []);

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

  const { publication: pub, pieces: toutes, lmsId } = detail;
  const pieces = toutes.filter((p) => !p.rattacheeA);
  const documents = detail.documents ?? [];
  const hrefPublication = `${hrefRetour}/p/${id}`;
  const entetes = getActiveAccountSlotHeaders();
  const adresseDu = (lien: string) => `/api/lms/publications/${id}/documents/${encodeURIComponent(lien)}`;

  // Un document lié : ce que l'auteur a enregistré, et les images que le texte appelle.
  const chargerLeLie = (lien: string) => async (page: string): Promise<DocumentALire> => {
    // La page d'un projet (0.32.15) : la racine, sans `page`.
    const q = page ? `?page=${encodeURIComponent(page)}` : "";
    const r = await apiFetch(`${adresseDu(lien)}${q}`, { headers: entetes });
    if (!r.ok) throw new Error("introuvable");
    const { texte, fichiers, projet, racine } = (await r.json()) as { texte: string; fichiers: string[]; projet?: Projet; racine?: string };
    const images = new Map<string, string>();
    for (const nom of fichiersAppeles(texte, fichiers)) {
      const b = await apiFetch(`${adresseDu(lien)}/fichiers/${encodeURIComponent(nom)}${q}`, { headers: entetes }).catch(() => null);
      if (b?.ok) images.set(nom, await imageBlobUrl(await b.blob()));
    }
    return { texte, images, projet, racine };
  };
  // Le PDF d'un document lié, composé à la demande : lu dans la liseuse (0.37.3) ou téléchargé.
  const blobDuLie = (lien: string) => async () => {
    const r = await apiFetch(`${adresseDu(lien)}/pdf`, { headers: entetes });
    if (!r.ok) throw new Error("composition");
    return r.blob();
  };
  const pdfDuLie = (lien: string, nom: string) => async () => enregistrerLeBlob(await blobDuLie(lien)(), `${sansMd(nom)}.pdf`);
  // La copie figée de 0.32.4 : le texte et ses compagnons, dans le compte `lms`.
  const chargerLaCopie = (texte: FichierDuDocument, compagnons: FichierDuDocument[]) => async (): Promise<DocumentALire> => {
    if (!client || !lmsId) throw new Error("indisponible");
    const lu = await (await client.fetchBlob(texte.blobId, texte.nom, texte.type ?? undefined, lmsId)).text();
    const images = new Map<string, string>();
    for (const c of compagnons.filter((x) => /^image\//.test(x.type ?? ""))) {
      const url = await client
        .fetchBlob(c.blobId, c.nom, c.type ?? undefined, lmsId)
        .then((b) => imageBlobUrl(b, c.type ?? undefined))
        .catch(() => null);
      if (url) images.set(c.nom, url);
    }
    return { texte: lu, images };
  };
  const compagnonsDe = (id: string) => toutes.filter((c) => c.rattacheeA === id && c.blobId).map((c) => ({ nom: c.nom, type: c.type, blobId: c.blobId as string }));
  const sansMd = (nom: string) => nom.replace(/\.md$/i, "");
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

  const ouvert = documentId ? documents.find((d) => d.id === documentId) : undefined;
  if (documentId) {
    return ouvert?.nom ? (
      <LectureDocument key={documentId} titre={sansMd(ouvert.nom)} hrefRetour={hrefPublication} charger={chargerLeLie(documentId)} pdf={{ charger: blobDuLie(documentId), nom: `${sansMd(ouvert.nom)}.pdf`, cle: `lie:${documentId}` }} />
    ) : (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>
    );
  }
  if (lecturePdf && client && lmsId) {
    const lu = lecturePdf;
    return (
      <LecturePdf
        key={lu.id}
        titre={lu.nom.replace(/\.pdf$/i, "")}
        cle={`piece:${lu.id}`}
        charger={() => client.fetchBlob(lu.blobId, lu.nom, lu.type || "application/pdf", lmsId)}
        telecharger={async () => void (await client.downloadBlob(lu.blobId, lu.nom, lu.type || "application/pdf", lmsId))}
        onRetour={() => setLecturePdf(null)}
      />
    );
  }
  if (lecture) {
    const pdf = lecture.compagnons.find((c) => /\.pdf$/i.test(c.nom));
    return (
      <LectureDocument
        titre={lecture.titre}
        onRetour={() => setLecture(null)}
        charger={chargerLaCopie(lecture.texte, lecture.compagnons)}
        pdf={pdf && client && lmsId ? { charger: () => client.fetchBlob(pdf.blobId, pdf.nom, pdf.type ?? "application/pdf", lmsId), nom: pdf.nom, cle: `piece:${pdf.blobId}` } : undefined}
      />
    );
  }

  const etat = pub.retireeLe
    ? t("etat_retiree")
    : pub.publieeLeMurale
      ? heureMuraleEnMots(pub.publieeLeMurale, locale)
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
        {pub.archivee && pub.auteurEstMoi && destinations.length > 0 && (
          <button
            type="button"
            onClick={() => setReprendre({ index: 0, pret: false })}
            title={t("reprendre")}
            className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted"
          >
            <Copy className="w-4 h-4" />
            {t("reprendre")}
          </button>
        )}
        {pub.modifiable && !pub.retireeLe && (
          <div className="ms-auto flex gap-1">
            <button type="button" onClick={() => setCorriger(true)} title={t("corriger")} className="p-1.5 rounded hover:bg-muted">
              <Pencil className="w-4 h-4" />
            </button>
            {pub.auteurEstMoi && (
              <button type="button" onClick={() => setRetirer(true)} title={t("supprimer_publication")} className="p-1.5 rounded hover:bg-muted text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      <TexteEnLigne as="h2" texte={pub.titre} className="text-xl font-semibold break-words" />
      {pub.echec && <p className="text-sm text-red-500">{t("echec_minuteur")}</p>}
      {pub.description && <TexteEnLigne as="p" texte={pub.description} className="max-w-[72ch] text-sm whitespace-pre-wrap break-words" />}

      <ul className="divide-y divide-border rounded-md border border-border">
        {documents.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            {/*
              Comme la carte d'un sujet (0.64) : le document *est* le bouton Sur site, sans ligne
              de nom à côté (Sadik, 26 oct.). Son nom n'y paraît que s'il faut distinguer
              plusieurs documents liés.
            */}
            {d.nom ? (
              <Link href={`${hrefPublication}/d/${d.id}`} className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
                <Globe className="h-4 w-4 flex-shrink-0 text-primary" />
                <span className="truncate">{documents.length > 1 ? `${t("sur_site")} · ${sansMd(d.nom)}` : t("sur_site")}</span>
              </Link>
            ) : (
              <p className="truncate text-sm text-muted-foreground">{t("introuvable")}</p>
            )}
            <span className="flex-1" />
            {d.nom && d.document && (
              <Link href={`/lms/editeurs/markdown?doc=${encodeURIComponent(d.document)}`} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
                <Pencil className="h-4 w-4" />
                {t("editer")}
              </Link>
            )}
            {d.nom && <OeilPdf titre={sansMd(d.nom)} cle={`lie:${d.id}`} nomDuFichier={`${sansMd(d.nom)}.pdf`} charger={blobDuLie(d.id)} />}
            {d.nom && (
              <button type="button" onClick={() => void pdfDuLie(d.id, d.nom as string)().catch(() => undefined)} title={t("telecharger_pdf")} className="p-1.5 rounded hover:bg-muted">
                <Download className="w-4 h-4" />
              </button>
            )}
            {pub.modifiable && !pub.retireeLe && (
              <button type="button" onClick={() => setADelier(d.id)} title={t("retirer")} className="p-1.5 rounded hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            )}
          </li>
        ))}
        {pieces.map((p) => {
          const genre = getFilePreviewKind(p.nom, p.type ?? undefined);
          const compagnons = compagnonsDe(p.id);
          const pdf = compagnons.find((c) => /\.pdf$/i.test(c.nom));
          const estDocument = genre === "markdown" && compagnons.length > 0;
          const ouvrir = () => {
            if (!p.blobId) return;
            if (estDocument) setLecture({ titre: sansMd(p.nom), texte: { nom: p.nom, type: p.type, blobId: p.blobId }, compagnons });
            else if (estUnPdf(p)) setLecturePdf({ id: p.id, nom: p.nom, blobId: p.blobId, type: p.type ?? "" });
            else if (BUREAUTIQUE.test(p.nom)) setBureautique({ nom: p.nom, blobId: p.blobId, type: p.type ?? "", taille: p.taille });
            else setApercu({ nom: p.nom, blobId: p.blobId, type: p.type ?? "", image: genre === "image" });
          };
          // Un `.md` joint, d'avant les liens (0.32.13) : il se lit aussi Sur site, comme un sujet.
          if (genre === "markdown" && p.blobId) {
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <button type="button" onClick={ouvrir} className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
                  <Globe className="h-4 w-4 flex-shrink-0 text-primary" />
                  <span className="truncate">{documents.length + pieces.filter((x) => getFilePreviewKind(x.nom, x.type ?? undefined) === "markdown").length > 1 ? `${t("sur_site")} · ${sansMd(p.nom)}` : t("sur_site")}</span>
                </button>
                <span className="flex-1" />
                {estDocument && pdf && client && lmsId && (
                  <OeilPdf titre={sansMd(p.nom)} cle={`piece:${pdf.blobId}`} nomDuFichier={pdf.nom} charger={() => client.fetchBlob(pdf.blobId, pdf.nom, pdf.type ?? "application/pdf", lmsId)} />
                )}
                <button
                  type="button"
                  onClick={() => (estDocument && pdf && client && lmsId ? void client.downloadBlob(pdf.blobId, pdf.nom, pdf.type ?? "application/pdf", lmsId) : telecharger(p))}
                  title={estDocument && pdf ? t("telecharger_pdf") : t("telecharger")}
                  className="p-1.5 rounded hover:bg-muted"
                >
                  <Download className="w-4 h-4" />
                </button>
                {pub.modifiable && !pub.retireeLe && (
                  <button type="button" onClick={() => setARetirer(p.id)} title={t("retirer")} className="p-1.5 rounded hover:bg-muted">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </li>
            );
          }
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
              {p.blobId && (genre !== "unsupported" || BUREAUTIQUE.test(p.nom)) && (
                <button
                  type="button"
                  onClick={ouvrir}
                  title={t("apercu")}
                  className="p-1.5 rounded hover:bg-muted"
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}
              {p.blobId && (
                <button
                  type="button"
                  onClick={() => (estDocument && pdf && client && lmsId ? void client.downloadBlob(pdf.blobId, pdf.nom, pdf.type ?? "application/pdf", lmsId) : telecharger(p))}
                  title={estDocument && pdf ? t("telecharger_pdf") : t("telecharger")}
                  className="p-1.5 rounded hover:bg-muted"
                >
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

      {pub.publieeLe && (
        <section className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">
            {t("commentaires")}
            {commentaires > 0 && <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">{commentaires}</span>}
          </h3>
          <Fil adresse={`/api/lms/publications/${id}/fil`} onChange={compterLesCommentaires} />
        </section>
      )}

      <ConfirmDialog
        isOpen={!!aDelier}
        onClose={() => setADelier(null)}
        onConfirm={async () => {
          const lien = aDelier;
          setADelier(null);
          if (lien) await patch({ delier: [lien] });
        }}
        title={t("retirer_piece")}
        message={sansMd(documents.find((d) => d.id === aDelier)?.nom ?? "")}
        confirmText={t("retirer")}
        variant="destructive"
      />
      {bureautique && lmsId && (
        <WopiEditor
          target={{ kind: "attachment", blobId: bureautique.blobId, name: bureautique.nom, type: bureautique.type || undefined, size: bureautique.taille ?? undefined }}
          accountId={lmsId}
          onClose={() => setBureautique(null)}
        />
      )}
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
          cle={apercu.blobId}
          onClose={() => setApercu(null)}
          onDownload={() => client.downloadBlob(apercu.blobId, apercu.nom, apercu.type, lmsId)}
          getFileContent={async () => ({
            blob: await client.fetchBlob(apercu.blobId, apercu.nom, apercu.type, lmsId),
            contentType: apercu.type || "application/octet-stream",
          })}
        />
      ))}

      {reprendre && !reprendre.pret && (
        <Superposition>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setReprendre({ ...reprendre, pret: true });
            }}
            className="w-full max-w-md space-y-3 rounded-lg border border-border bg-background p-4 shadow-lg"
          >
            <h2 className="text-base font-semibold">{t("reprendre")}</h2>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("reprendre_dans")}</span>
              <select
                value={reprendre.index}
                onChange={(e) => setReprendre({ index: Number(e.target.value), pret: false })}
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
              >
                {destinations.map((d, i) => (
                  <option key={d.href} value={i}>
                    {d.libelle}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReprendre(null)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                {t("annuler")}
              </button>
              <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
                {t("continuer")}
              </button>
            </div>
          </form>
        </Superposition>
      )}

      {reprendre?.pret && destinations[reprendre.index] && (
        <LmsFormulaire
          portee={destinations[reprendre.index].portee}
          matiereId={destinations[reprendre.index].matiereId}
          categories={categories}
          cibles={destinations[reprendre.index].cibles}
          ciblesParDefaut={destinations[reprendre.index].ciblesParDefaut}
          reprise={{ titre: pub.titre, description: pub.description, categorieId: pub.categorieId, pieces: pieces.map((p) => ({ id: p.id, nom: p.nom })), documents: documents.filter((d) => d.document && d.nom).map((d) => ({ id: d.document as string, nom: d.nom as string })) }}
          onFerme={() => setReprendre(null)}
          onFait={(nouvelle) => {
            const vers = destinations[reprendre.index].href;
            setReprendre(null);
            onChange();
            router.push(`${vers}/p/${nouvelle}`);
          }}
        />
      )}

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

      <ConfirmDialog
        isOpen={retirer}
        onClose={() => setRetirer(false)}
        onConfirm={async () => {
          setRetirer(false);
          const r = await apiFetch(`/api/lms/publications/${id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
          if (!r?.ok) return void (await charger());
          // Supprimée : il n'y a plus rien à montrer ici.
          onChange();
          router.push(hrefRetour);
        }}
        title={t("supprimer_publication")}
        message={t("supprimer_publication_message", { titre: pub.titre })}
        confirmText={t("supprimer")}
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
