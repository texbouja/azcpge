"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, FileText, HardDrive } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { FenetreDeChoix } from "@/components/files/fenetre-de-choix";
import { cn, formatFileSize } from "@/lib/utils";

/**
 * **Depuis Fichiers** (chantier 0.13.3, lot 2) — la porte commune des
 * imports vers *Fichiers* : les fichiers que l'import sait lire, le plus
 * récent en tête, une recherche par nom. Le fichier choisi arrive comme un
 * fichier du poste (`File`) : la suite de l'import ne change pas.
 */
export interface DepuisFichiersProps {
  /** Les formats que l'import lit : `["xlsx"]`, `["csv", "xlsx"]`, `["vcf"]`. */
  formats: string[];
  onFichier: (fichier: File) => void;
  /**
   * Les formats qui se **lient** au lieu de se télécharger (0.32.13) : le
   * fichier reste dans Files, l'écran en reçoit l'identifiant.
   */
  lier?: { formats: string[]; onLien: (f: { id: string; nom: string }) => void };
  /** La présentation du bouton : celle des boutons voisins de l'écran. */
  className?: string;
  disabled?: boolean;
}

interface Fichier {
  id: string;
  nom: string;
  chemin: string;
  taille: number;
  /** L'heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  modifieMural: string | null;
}

/** `30/09/26 22:14` — l'heure murale telle qu'elle vient, sans fuseau. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)} ${mural.slice(11, 16)}`;

export function DepuisFichiers({ formats, onFichier, lier, className, disabled }: DepuisFichiersProps) {
  const t = useTranslations("depuis_fichiers");
  const [ouvert, setOuvert] = useState(false);
  const [fichiers, setFichiers] = useState<Fichier[] | null>(null);
  const [tailleMax, setTailleMax] = useState(0);
  const [charge, setCharge] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async () => {
    setOuvert(true);
    setErreur(null);
    setFichiers(null);
    try {
      const r = await apiFetch(`/api/fichiers/a-importer?formats=${encodeURIComponent(formats.join(","))}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur("indisponible");
      const corps = (await r.json()) as { fichiers: Fichier[]; tailleMax: number };
      setFichiers(corps.fichiers);
      setTailleMax(corps.tailleMax);
    } catch {
      setErreur("indisponible");
    }
  };

  const prendre = async (f: Fichier) => {
    if (lier?.formats.includes(f.nom.split(".").pop()?.toLowerCase() ?? "")) {
      setOuvert(false);
      return lier.onLien({ id: f.id, nom: f.nom });
    }
    setCharge(f.id);
    setErreur(null);
    try {
      const r = await apiFetch(`/api/fichiers/a-importer/${encodeURIComponent(f.id)}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        return setErreur(corps.error === "trop_lourd" ? "trop_lourd" : "indisponible");
      }
      const blob = await r.blob();
      setOuvert(false);
      onFichier(new File([blob], f.nom, { type: blob.type }));
    } catch {
      setErreur("indisponible");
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
        title={t("titre")}
        className={cn("inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60", className)}
      >
        <HardDrive className="w-4 h-4" />
        {t("bouton")}
      </button>

      {ouvert && (
        <FenetreDeChoix
          titre={t("bouton")}
          Icone={HardDrive}
          formats={formats}
          choix={
            fichiers?.map((f) => {
              const lourd = tailleMax > 0 && f.taille > tailleMax;
              return {
                id: f.id,
                nom: f.nom,
                detail: [f.chemin || t("racine"), f.modifieMural ? quand(f.modifieMural) : null, formatFileSize(f.taille)].filter(Boolean).join(" · "),
                cherche: f.chemin,
                Icone: /\.(xlsx|csv)$/i.test(f.nom) ? FileSpreadsheet : FileText,
                refus: lourd ? t("trop_lourd") : undefined,
                title: f.chemin ? `${f.chemin}/${f.nom}` : f.nom,
              };
            }) ?? null
          }
          charge={charge}
          erreur={erreur ? t(erreur) : null}
          onChoisir={(id) => {
            const f = fichiers?.find((x) => x.id === id);
            if (f) void prendre(f);
          }}
          onFerme={() => setOuvert(false)}
        />
      )}
    </>
  );
}
