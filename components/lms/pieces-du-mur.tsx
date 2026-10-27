"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Download, Eye, ImageIcon, Paperclip, X } from "lucide-react";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { LecturePdf, estUnPdf } from "@/components/lms/lecture-pdf";
import { apiFetch, getPathPrefix } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { estUneImage, FORMATS_DU_MUR, nomDuFichier, REPERE_D_ILLUSTRATION } from "@/lib/lms/mur-fichiers-noms";

export type GenreDuMur = "annonce" | "article";
const racineDe = (genre: GenreDuMur) => (genre === "annonce" ? "/api/lms/mur" : "/api/lms/blog");

/** L'adresse d'un fichier joint, que le socle sert à qui lit la publication (0.66). */
export const adresseDuFichier = (genre: GenreDuMur, id: string, nom: string) => `${getPathPrefix()}${racineDe(genre)}/${encodeURIComponent(id)}/fichiers/${encodeURIComponent(nom)}`;

/**
 * **Les images d'une publication**, pour le rendu : `![[nom]]` pour chacune,
 * et `![[illustration]]` pour l'illustration. Sans illustration, la clé manque :
 * le repère ne montre rien.
 */
export function imagesDuMur(genre: GenreDuMur, id: string, fichiers: Array<{ nom: string }>, illustration: string | null): Map<string, string> {
  const images = new Map(fichiers.filter((f) => estUneImage(f.nom)).map((f) => [f.nom, adresseDuFichier(genre, id, f.nom)]));
  if (illustration) images.set(REPERE_D_ILLUSTRATION, adresseDuFichier(genre, id, illustration));
  return images;
}

/** **Les fichiers joints, par nom** : leur adresse de téléchargement, pour les liens du texte (`[le guide](guide.md)`). */
export function liensDuMur(genre: GenreDuMur, id: string, fichiers: Array<{ nom: string }>): Map<string, string> {
  return new Map(fichiers.map((f) => [f.nom, `${adresseDuFichier(genre, id, f.nom)}?telecharger`]));
}

/** **Les pièces jointes** d'une publication ouverte : chacune se télécharge ; un PDF se lit aussi dans la liseuse. */
export function ListeDesPieces({ genre, id, fichiers, enTete = false }: { genre: GenreDuMur; id: string; fichiers: Array<{ nom: string; taille: number }>; enTete?: boolean }) {
  const t = useTranslations("lms");
  const [lu, setLu] = useState<string | null>(null);
  if (!fichiers.length) return null;
  return (
    // En tête, sous le titre (27 oct.) : un lecteur pressé les voit sans tout dérouler.
    <section className={enTete ? "pt-1" : "mt-6 border-t border-border pt-3"} aria-label={t("mur_pieces")}>
      <h2 className="mb-1 text-xs font-medium text-muted-foreground">{t("mur_pieces")}</h2>
      <ul className="space-y-0.5">
        {fichiers.map((f) => (
          <li key={f.nom} className="flex items-center gap-1">
            <a href={`${adresseDuFichier(genre, id, f.nom)}?telecharger`} download={f.nom} className="inline-flex min-w-0 max-w-full items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted">
              <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate">{f.nom}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatFileSize(f.taille)}</span>
            </a>
            {estUnPdf(f) && (
              <button type="button" onClick={() => setLu(f.nom)} title={t("mur_piece_lire")} aria-label={t("mur_piece_lire")} className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                <Eye className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {lu && (
        <LecturePdf
          parDessus
          titre={lu.replace(/\.pdf$/i, "")}
          cle={`${genre}:${id}:${lu}`}
          charger={async () => {
            const r = await fetch(adresseDuFichier(genre, id, lu), { headers: getActiveAccountSlotHeaders() });
            if (!r.ok) throw new Error(String(r.status));
            return r.blob();
          }}
          telecharger={async () => {
            const a = document.createElement("a");
            a.href = `${adresseDuFichier(genre, id, lu)}?telecharger`;
            a.download = lu;
            a.click();
          }}
          onRetour={() => setLu(null)}
        />
      )}
    </section>
  );
}

interface Joint {
  id: string;
  nom: string;
  taille: number;
  illustration: boolean;
}
interface Nouveau {
  cle: string;
  fichier: File;
}

/**
 * **Les pièces d'une publication du Mur, en cours d'écriture** (chantier
 * 0.66) : ce qui est joint, ce qu'on ajoute, ce qu'on retire, l'illustration.
 * Rien ne part avant l'enregistrement : `envoyer(id)`, une fois la
 * publication écrite.
 */
export function usePiecesDuMur(genre: GenreDuMur, id: string | null) {
  const client = useAuthStore((s) => s.client);
  const [joints, setJoints] = useState<Joint[]>([]);
  const [nouveaux, setNouveaux] = useState<Nouveau[]>([]);
  const [retraits, setRetraits] = useState<Set<string>>(new Set());
  /** Le nom de l'illustration voulue ; `undefined` : rien de changé. */
  const [illustration, setIllustration] = useState<string | null | undefined>(undefined);
  const suite = useRef(0);

  useEffect(() => {
    if (!id) return;
    let vivant = true;
    void apiFetch(`${racineDe(genre)}/${id}/fichiers`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? ((await r.json()) as { fichiers: Joint[] }).fichiers : []))
      .then((f) => vivant && setJoints(f))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [genre, id]);

  const actuelle = illustration !== undefined ? illustration : (joints.find((j) => j.illustration)?.nom ?? null);
  const liste = useMemo(
    () => [
      ...joints.filter((j) => !retraits.has(j.id)).map((j) => ({ cle: j.id, nom: j.nom, taille: j.taille, nouveau: false })),
      ...nouveaux.map((n) => ({ cle: n.cle, nom: nomDuFichier(n.fichier.name) ?? n.fichier.name, taille: n.fichier.size, nouveau: true })),
    ],
    [joints, nouveaux, retraits]
  );

  const ajouter = useCallback((fichiers: File[]) => {
    const admis = fichiers.filter((f) => nomDuFichier(f.name));
    setNouveaux((v) => [...v, ...admis.map((fichier) => ({ cle: `n${++suite.current}`, fichier }))]);
    return admis;
  }, []);

  const retirer = (cle: string) => {
    const nom = liste.find((l) => l.cle === cle)?.nom;
    if (nom && nom === actuelle) setIllustration(null);
    if (nouveaux.some((n) => n.cle === cle)) setNouveaux((v) => v.filter((n) => n.cle !== cle));
    else setRetraits((v) => new Set(v).add(cle));
  };

  const modifie = nouveaux.length > 0 || retraits.size > 0 || illustration !== undefined;

  /** Après l'enregistrement de la publication : dépose, retire, désigne. Rend l'erreur, ou `null`. */
  const envoyer = async (publication: string): Promise<string | null> => {
    if (!modifie) return null;
    if (nouveaux.length && !client) return "indisponible";
    try {
      const depots = [];
      for (const n of nouveaux) {
        const { blobId } = await client!.uploadBlob(n.fichier);
        depots.push({ blobId, nom: n.fichier.name, compte: client!.getAccountId() });
      }
      const r = await apiFetch(`${racineDe(genre)}/${publication}/fichiers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ depots, retraits: [...retraits], ...(illustration !== undefined ? { illustration } : {}) }),
      });
      if (r.ok) return null;
      if (r.status === 413) return "quota";
      return ((await r.json().catch(() => ({}))) as { code?: string }).code ?? "indisponible";
    } catch {
      return "indisponible";
    }
  };

  return { liste, illustration: actuelle, setIllustration, ajouter, retirer, envoyer, modifie };
}

export type PiecesDuMur = ReturnType<typeof usePiecesDuMur>;

/** Les pièces jointes et le champ *Illustration*, dans le formulaire d'une publication du Mur. */
export function ChampsDesPieces({ pieces }: { pieces: PiecesDuMur }) {
  const t = useTranslations("lms");
  const fichier = useRef<HTMLInputElement>(null);
  const image = useRef<HTMLInputElement>(null);
  const accept = FORMATS_DU_MUR.map((f) => `.${f}`).join(",");
  const images = pieces.liste.filter((p) => estUneImage(p.nom));
  const bouton = "inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted";
  const copier = (nom: string) => void navigator.clipboard?.writeText(`![[${nom}]]`).catch(() => undefined);

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <span className="text-xs text-muted-foreground">{t("mur_illustration")}</span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={pieces.illustration ?? ""}
            onChange={(e) => pieces.setIllustration(e.target.value || null)}
            className="min-w-[10rem] rounded-md border border-border bg-background px-2 py-1.5 text-sm"
            aria-label={t("mur_illustration")}
          >
            <option value="">—</option>
            {images.map((i) => (
              <option key={i.cle} value={i.nom}>
                {i.nom}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => image.current?.click()} className={bouton} title={t("mur_illustration_deposer")}>
            <ImageIcon className="h-4 w-4" />
            {t("mur_deposer")}
          </button>
          {pieces.illustration && (
            <button type="button" onClick={() => copier(REPERE_D_ILLUSTRATION)} className="rounded p-1 text-muted-foreground hover:bg-muted" title={t("mur_copier_repere", { repere: `![[${REPERE_D_ILLUSTRATION}]]` })}>
              <Copy className="h-4 w-4" />
            </button>
          )}
          <input
            ref={image}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.gif,.svg"
            className="hidden"
            onChange={(e) => {
              const [admis] = pieces.ajouter([...(e.target.files ?? [])].slice(0, 1));
              if (admis) pieces.setIllustration(nomDuFichier(admis.name));
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="space-y-1">
        <span className="text-xs text-muted-foreground">{t("mur_pieces")}</span>
        {pieces.liste.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {pieces.liste.map((p) => (
              <li key={p.cle} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className={cn("min-w-0 flex-1 truncate", p.nouveau && "italic")} title={p.nom}>
                  {p.nom}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatFileSize(p.taille)}</span>
                <button type="button" onClick={() => copier(p.nom)} className="rounded p-1 text-muted-foreground hover:bg-muted" title={t("mur_copier_repere", { repere: `![[${p.nom}]]` })}>
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => pieces.retirer(p.cle)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" title={t("retirer")} aria-label={t("retirer")}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => fichier.current?.click()} className={bouton}>
            <Paperclip className="h-4 w-4" />
            {t("mur_joindre")}
          </button>
          <DepuisFichiers formats={[...FORMATS_DU_MUR]} onFichier={(f) => pieces.ajouter([f])} className={bouton} />
          <input
            ref={fichier}
            type="file"
            multiple
            accept={accept}
            className="hidden"
            onChange={(e) => {
              pieces.ajouter([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </div>
  );
}
