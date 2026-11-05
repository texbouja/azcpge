"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Eye, Loader2, RotateCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** La liseuse et pdf.js, chargés à l'ouverture d'un PDF seulement. */
const LiseusePdf = dynamic(() => import("@/components/lms/liseuse-pdf").then((m) => m.LiseusePdf), { ssr: false });

/**
 * **Lire un PDF du LMS** (chantier 0.37) — comme un document des éditeurs
 * (`LectureDocument`) : le retour, le titre, *Télécharger*, puis la liseuse.
 * Dans une publication, elle prend la page ; dans le cahier de textes, elle
 * s'ouvre par-dessus (`parDessus`), avec sa croix.
 */
export function LecturePdf({
  titre,
  cle,
  charger,
  telecharger,
  onRetour,
  parDessus = false,
}: {
  titre: string;
  /** `piece:<id>` : la clé des marque-pages. */
  cle: string;
  charger: () => Promise<Blob>;
  telecharger?: () => Promise<void>;
  onRetour: () => void;
  parDessus?: boolean;
}) {
  const t = useTranslations("lms");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [echec, setEchec] = useState(false);
  const [enCours, setEnCours] = useState(false);

  // Une lecture par ouverture, et une de plus à chaque *Réessayer*.
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let vivant = true;
    setEchec(false);
    void charger()
      .then((b) => vivant && setBlob(b))
      .catch(() => vivant && setEchec(true));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essai]);

  useEffect(() => {
    if (!parDessus) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && !document.fullscreenElement && onRetour();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [parDessus, onRetour]);

  const retour = (
    <button type="button" onClick={onRetour} title={t(parDessus ? "fermer" : "retour")} aria-label={t(parDessus ? "fermer" : "retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
      {parDessus ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
    </button>
  );
  const corps = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        {!parDessus && retour}
        <h2 className="min-w-0 truncate text-lg font-semibold">{titre}</h2>
        <span className="flex-1" />
        {telecharger && (
          <button
            type="button"
            onClick={async () => {
              setEnCours(true);
              await telecharger().catch(() => undefined);
              setEnCours(false);
            }}
            disabled={enCours}
            title={t("telecharger")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-50"
          >
            {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {t("telecharger")}
          </button>
        )}
        {parDessus && retour}
      </div>
      {echec ? (
        // Le fichier existe : c'est sa lecture qui n'a pas abouti (0.22.13).
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-sm text-muted-foreground">
          <p>{t("lecture_interrompue")}</p>
          <button type="button" onClick={() => setEssai((n) => n + 1)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-foreground hover:bg-muted">
            <RotateCw className="h-4 w-4" />
            {t("reessayer")}
          </button>
        </div>
      ) : !blob ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <LiseusePdf blob={blob} document={cle} className="mx-2 mb-2 min-h-0 flex-1 rounded-md border border-border sm:mx-4 sm:mb-4" />
      )}
    </div>
  );
  return parDessus ? <div className="fixed inset-0 z-50 bg-background">{corps}</div> : corps;
}

/** Une pièce est-elle un PDF ? Par son type, sinon par son nom. */
export const estUnPdf = (p: { nom: string; type?: string | null }) => p.type === "application/pdf" || /\.pdf$/i.test(p.nom);

/**
 * **L'œil à côté du téléchargement** (chantier 0.37.3) — partout où un PDF
 * se télécharge, il se lit aussi dans la plateforme : l'œil ouvre la
 * liseuse par-dessus l'écran. Le PDF chargé (ou composé) une fois sert
 * aussi son bouton *Télécharger* : on ne le recompose pas.
 */
export function OeilPdf({
  titre,
  cle,
  charger,
  nomDuFichier,
  taille = "sm",
  disabled = false,
  className,
}: {
  titre: string;
  /** La clé des marque-pages de la liseuse. */
  cle: string;
  charger: () => Promise<Blob>;
  /** Le nom du fichier téléchargé depuis la liseuse. */
  nomDuFichier: string;
  taille?: "xs" | "sm";
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const lu = useRef<Blob | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        disabled={disabled}
        title={t("mur_piece_lire")}
        aria-label={t("mur_piece_lire")}
        className={cn("shrink-0 rounded hover:bg-muted disabled:opacity-40", taille === "xs" ? "p-1" : "p-1.5", className)}
      >
        <Eye className={taille === "xs" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </button>
      {ouvert && (
        <LecturePdf
          parDessus
          titre={titre}
          cle={cle}
          charger={async () => (lu.current = await charger())}
          telecharger={async () => enregistrerLeBlob(lu.current ?? (await charger()), nomDuFichier)}
          onRetour={() => setOuvert(false)}
        />
      )}
    </>
  );
}

/** Enregistre un PDF déjà en main, sous ce nom. */
export function enregistrerLeBlob(blob: Blob, nom: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
