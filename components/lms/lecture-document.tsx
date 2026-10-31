"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { creerSource } from "@/lib/lms/source-de-texte";
import { libelleDuType, typeDuDocument } from "@/lib/lms/entete";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { VisionneuseMarkdown, type ProjetALire } from "@/components/lms/visionneuse-markdown";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import type { Projet } from "@/lib/lms/projet";
import { OeilPdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";

/**
 * **Lire un document publié** (0.32.4, 0.32.5) — dans la page, le rail et
 * la barre latérale à leur place, comme un rapport de colle dans le SIS :
 * le texte rendu par la visionneuse des éditeurs, à la taille de l'écran —
 * formules, encadrés, *Présentation*, *Plein écran* —, ses images à leur
 * place, et son PDF.
 *
 * Ce qu'il lit vient de qui l'ouvre : un document lié (ce que l'auteur a
 * enregistré, 0.32.5), ou la copie figée d'avant (0.32.4).
 */
export interface DocumentALire {
  texte: string;
  images: ReadonlyMap<string, string>;
  /** Le projet dont il est une page (0.32.15), et le nom du fichier racine. */
  projet?: Projet;
  racine?: string;
}

export function LectureDocument({
  titre,
  hrefRetour,
  onRetour,
  charger,
  pdf: lePdf,
}: {
  titre: string;
  hrefRetour?: string;
  onRetour?: () => void;
  /** Rend le texte et les adresses des images ; les adresses d'objet se libèrent à la sortie. `page` : celle d'un projet (0.32.15), vide pour la racine. */
  charger: (page: string) => Promise<DocumentALire>;
  /** Son PDF (0.37.3) : il se lit dans la liseuse, ou se télécharge. */
  pdf?: { charger: () => Promise<Blob>; nom: string; cle: string };
}) {
  const t = useTranslations("lms");
  const [lu, setLu] = useState<DocumentALire | null>(null);
  const [echec, setEchec] = useState(false);
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const [compose, setCompose] = useState(false);
  /** La page d'un projet (0.32.15), dans l'adresse : précédent et suivant la rouvrent, un lien la partage. */
  const [page, setPage] = useEtatDeLEcran("page");
  const [ancre, setAncre] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    let urls: string[] = [];
    void charger(page)
      .then((d) => {
        urls = [...d.images.values()].filter((u) => u.startsWith("blob:"));
        if (vivant) setLu(d);
        else urls.forEach((u) => URL.revokeObjectURL(u));
      })
      .catch(() => vivant && setEchec(true));
    return () => {
      vivant = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // Une lecture par ouverture, et par page d'un projet : le document se relit en revenant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    let vivant = true;
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  const projet = useMemo<ProjetALire | undefined>(
    () =>
      lu?.projet
        ? {
            arbre: lu.projet,
            courante: page,
            nomDeLaRacine: lu.racine?.replace(/\.md$/i, ""),
            ancre,
            ouvrir: (chemin, voulue) => {
              setAncre(voulue ?? null);
              setPage(chemin);
            },
          }
        : undefined,
    [lu, page, ancre, setPage]
  );

  const source = useMemo(() => (lu ? creerSource(lu.texte) : null), [lu]);
  const type = lu ? typeDuDocument(lu.texte) : null;
  const genre = type ? libelleDuType(type) : null;

  const pdf = async () => {
    if (!lePdf) return;
    setCompose(true);
    await lePdf
      .charger()
      .then((b) => enregistrerLeBlob(b, lePdf.nom))
      .catch(() => undefined);
    setCompose(false);
  };

  const retour = <ArrowLeft className="h-4 w-4" />;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        {hrefRetour ? (
          <Link href={hrefRetour} className="-ms-1.5 rounded p-1.5 hover:bg-muted" aria-label={t("retour")}>
            {retour}
          </Link>
        ) : (
          <button type="button" onClick={onRetour} className="-ms-1.5 rounded p-1.5 hover:bg-muted" aria-label={t("retour")}>
            {retour}
          </button>
        )}
        <h2 className="min-w-0 truncate text-lg font-semibold">{titre}</h2>
        {/* Le type que dit l'en-tête YAML (0.32.7) : une donnée, à côté du titre. */}
        {genre && <span className="flex-none rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">{genre}</span>}
        <span className="flex-1" />
        {lePdf && <OeilPdf titre={titre} cle={lePdf.cle} nomDuFichier={lePdf.nom} charger={lePdf.charger} />}
        {lePdf && (
          <button
            type="button"
            onClick={() => void pdf()}
            disabled={compose}
            title={t("telecharger_pdf")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-50"
          >
            {compose ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            PDF
          </button>
        )}
      </div>
      {echec ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>
      ) : !source || !lu ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown key={page} source={source} images={lu.images} encadres={encadres} lecture projet={projet} className="mx-4 mb-4 min-h-0 flex-1 rounded-md border border-border" />
      )}
    </div>
  );
}
