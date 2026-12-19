"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { LecturePdf } from "@/components/lms/lecture-pdf";
import { PastilleDePdf } from "@/components/lms/lms-sujets";
import { ParAnnee } from "@/components/lms/lms-programmes";
import type { ProgrammeMarocain } from "@/lib/lms/programmes-marocains";
import type { FichierDuSujet } from "@/lib/lms/sujets";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les programmes marocains** (chantier 0.38.1) — dans le *Mur du centre* :
 * une carte par programme, rangée sous son année, ses PDF en pastilles (A4,
 * Écran) comme un sujet de concours ; un clic ouvre la liseuse.
 */
type Critere = "matiere" | "niveau";
const niveauEnMots = (n: number) => (n === 1 ? "1re année" : "2e année");

export function LmsProgrammesMarocains({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const [lus, setLus] = useState<{ programmes: ProgrammeMarocain[]; compte: string | null; valeurs: Filtre<Critere>[] } | null>(null);
  const [erreur, setErreur] = useState(false);
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [pdf, setPdf] = useState<FichierDuSujet | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const position = useRef(0);

  useEffect(() => {
    void apiFetch("/api/lms/programmes/marocains", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setLus(await r.json()) : setErreur(true)))
      .catch(() => setErreur(true));
  }, []);

  const retenus = useMemo(
    () => (lus?.programmes ?? []).filter((p) => retenuPar<Critere>((c) => (c === "matiere" ? [p.matiere] : [niveauEnMots(p.niveau)]), filtres)),
    [lus, filtres]
  );

  // Revenir d'un PDF : la liste là où on l'avait laissée.
  useLayoutEffect(() => {
    const d = racine.current?.closest("main");
    if (d && !pdf) d.scrollTop = position.current;
  }, [pdf]);
  const lire = (f: FichierDuSujet) => {
    const d = racine.current?.closest("main");
    if (d) position.current = d.scrollTop;
    setPdf(f);
  };
  const telecharger = (f: FichierDuSujet) => {
    if (client && lus?.compte) void client.downloadBlob(f.blobId, f.nom, f.type || "application/pdf", lus.compte);
  };

  if (pdf && client && lus?.compte) {
    const compte = lus.compte;
    const p = lus.programmes.find((x) => x.fichiers.some((f) => f.noeud === pdf.noeud));
    return (
      <LecturePdf
        key={pdf.noeud}
        titre={p ? `${p.matiere} — ${p.classe}` : pdf.nom.replace(/\.pdf$/i, "")}
        cle={`programme-ma:${pdf.noeud}`}
        charger={() => client.fetchBlob(pdf.blobId, pdf.nom, pdf.type || "application/pdf", compte)}
        telecharger={async () => void (await client.downloadBlob(pdf.blobId, pdf.nom, pdf.type || "application/pdf", compte))}
        onRetour={() => setPdf(null)}
      />
    );
  }

  return (
    <div ref={racine} className="max-w-3xl mx-auto px-4 py-4 space-y-3">
      <h2 className="hidden md:block text-lg font-semibold">{titre}</h2>
      <ChampDeFiltres valeurs={lus?.valeurs ?? []} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`programmes_critere_${c}`)} indication={t("programmes_filtre_ma")} />
      {erreur ? (
        <p className="text-sm text-red-500">{t("indisponible")}</p>
      ) : !lus ? (
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
      ) : retenus.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ParAnnee
          elements={retenus}
          niveau={(p) => p.niveau}
          cle={(p) => p.id}
          carte={(p) => (
            <article className="flex h-full flex-col items-start gap-1 rounded-lg border border-border bg-background px-4 py-3">
              <h4 className="text-lg font-semibold leading-snug">{p.matiere}</h4>
              <span className="text-xs text-muted-foreground">{p.classe}</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.fichiers.map((f) => (
                  <PastilleDePdf key={f.noeud} fichier={f} onPdf={lire} onTelecharger={telecharger} />
                ))}
              </div>
            </article>
          )}
        />
      )}
    </div>
  );
}
