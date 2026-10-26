"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, FileText, HardDrive, Loader2, Search, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Superposition } from "@/components/sis/superposition";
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

/** Sans accents ni casse : « rentree » trouve « Rentrée ». */
const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function DepuisFichiers({ formats, onFichier, lier, className, disabled }: DepuisFichiersProps) {
  const t = useTranslations("depuis_fichiers");
  const [ouvert, setOuvert] = useState(false);
  const [fichiers, setFichiers] = useState<Fichier[] | null>(null);
  const [tailleMax, setTailleMax] = useState(0);
  const [cherche, setCherche] = useState("");
  const [charge, setCharge] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async () => {
    setOuvert(true);
    setErreur(null);
    setCherche("");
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

  const vus = useMemo(() => {
    const q = plat(cherche.trim());
    return (fichiers ?? []).filter((f) => !q || plat(`${f.nom} ${f.chemin}`).includes(q));
  }, [fichiers, cherche]);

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
        <Superposition>
          <div role="dialog" aria-label={t("bouton")} className="flex w-full max-w-lg max-h-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg">
            <header className="flex items-center gap-2 border-b border-border px-4 py-3">
              <HardDrive className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-base font-semibold">{t("bouton")}</h2>
              <span className="ms-auto text-xs uppercase text-muted-foreground">{formats.join(" · ")}</span>
              <button type="button" onClick={() => setOuvert(false)} aria-label={t("fermer")} className="rounded p-1 hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="border-b border-border px-4 py-2">
              <label className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
                <Search className="w-4 h-4 text-muted-foreground" />
                <input
                  value={cherche}
                  onChange={(e) => setCherche(e.target.value)}
                  placeholder={t("chercher")}
                  aria-label={t("chercher")}
                  autoFocus
                  className="w-full bg-transparent text-sm outline-none"
                />
              </label>
            </div>

            <div className="min-h-[8rem] flex-1 overflow-y-auto">
              {!fichiers ? (
                !erreur && <Loader2 className="mx-auto my-8 w-5 h-5 animate-spin text-muted-foreground" />
              ) : vus.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">—</p>
              ) : (
                <ul className="divide-y divide-border">
                  {vus.map((f) => {
                    const lourd = tailleMax > 0 && f.taille > tailleMax;
                    const Icone = /\.(xlsx|csv)$/i.test(f.nom) ? FileSpreadsheet : FileText;
                    return (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => void prendre(f)}
                          disabled={lourd || charge !== null}
                          title={lourd ? t("trop_lourd") : f.chemin ? `${f.chemin}/${f.nom}` : f.nom}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-muted disabled:opacity-50"
                        >
                          {charge === f.id ? (
                            <Loader2 className="w-5 h-5 shrink-0 animate-spin text-muted-foreground" />
                          ) : (
                            <Icone className="w-5 h-5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{f.nom}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[f.chemin || t("racine"), f.modifieMural ? quand(f.modifieMural) : null, formatFileSize(f.taille)].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {erreur && <p className="border-t border-border px-4 py-2 text-sm text-red-500">{t(erreur)}</p>}
          </div>
        </Superposition>
      )}
    </>
  );
}
