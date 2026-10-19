"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Rubrique } from "@/lib/lms/articles";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Superposition } from "@/components/sis/superposition";
import { cn } from "@/lib/utils";
import { ChampsDesPieces, usePiecesDuMur } from "@/components/lms/pieces-du-mur";
import type { ArticleLu } from "@/components/lms/types";

/** L'éditeur de *Planche*, chargé à l'ouverture de la modale. */
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

const RESUME_MAX = 300;

/**
 * **Écrire un article, le modifier** (chantier 0.36, plan § 5) — le titre,
 * le résumé exigé, le texte dans l'éditeur de *Planche* (en-tête YAML et
 * `#étiquettes` compris). *Publier* le met au blog ; *Brouillon* le garde à
 * son auteur, et en retire un article publié.
 */
export function LmsArticleModale({ rubrique, modifier, onFerme, onEnregistre }: { rubrique: Rubrique; modifier?: string; onFerme: () => void; onEnregistre: (id: string) => void }) {
  const t = useTranslations("lms");
  const [titre, setTitre] = useState("");
  const [resume, setResume] = useState("");
  const [texte, setTexte] = useState("");
  /** L'éditeur prend son texte à sa création : il attend celui de l'article à modifier. */
  const [pret, setPret] = useState(!modifier);
  const [publie, setPublie] = useState(false);
  const [enCours, setEnCours] = useState<"publier" | "brouillon" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

  useEffect(() => {
    if (!modifier) return;
    apiFetch(`/api/lms/blog/${modifier}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return setErreur("indisponible");
        const a = (await r.json()) as ArticleLu;
        setTitre(a.titre);
        setResume(a.resume);
        setTexte(a.texte);
        setPublie(!!a.publieLe);
        setPret(true);
      })
      .catch(() => setErreur("indisponible"));
  }, [modifier]);

  // Les fichiers (0.66) : envoyés une fois l'article écrit ; un nouvel essai le modifie, sans le recréer.
  const pieces = usePiecesDuMur("article", modifier ?? null);
  const [cree, setCree] = useState<string | null>(null);
  const cible = modifier ?? cree;

  const enregistrer = async (publier: boolean) => {
    setEnCours(publier ? "publier" : "brouillon");
    setErreur(null);
    setFautifs([]);
    try {
      const r = await apiFetch(cible ? `/api/lms/blog/${cible}` : "/api/lms/blog", {
        method: cible ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ titre, resume, texte, publier, rubrique }),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[] };
      if (r.ok) {
        const id = cible ?? c.id ?? "";
        if (id) {
          setCree(id);
          const refus = await pieces.envoyer(id);
          if (refus) return setErreur(refus);
        }
        return onEnregistre(id);
      }
      setErreur(c.error ?? "indisponible");
      setFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  const incomplet = !titre.trim() || !resume.trim() || !texte.trim();
  const cleErreur = erreur ? `erreur_${erreur}` : null;
  const libelle = (cle: string, cleChamp: string) => (
    <span className={cn("text-xs", fautifs.includes(cleChamp) ? "text-red-500" : "text-muted-foreground")}>{t(cle)}</span>
  );

  return (
    <Superposition>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enregistrer(true);
        }}
        className="w-full max-w-3xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3">
          <h2 className="text-base font-semibold">{t(modifier ? "modifier_article" : "nouvel_article")}</h2>
        </header>
        <div className="space-y-4 px-4 py-4">
          {!pret ? (
            !erreur && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
          ) : (
            <>
              <label className="block space-y-1">
                {libelle("champ_titre", "titre")}
                <input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} required className={champ} />
              </label>
              <label className="block space-y-1">
                <span className="flex items-baseline justify-between">
                  {libelle("champ_resume", "resume")}
                  <span className={cn("text-xs tabular-nums", resume.length > RESUME_MAX - 20 ? "text-amber-600" : "text-muted-foreground")}>
                    {resume.length}/{RESUME_MAX}
                  </span>
                </span>
                <textarea value={resume} onChange={(e) => setResume(e.target.value)} maxLength={RESUME_MAX} rows={2} required className={champ} />
              </label>
              <div className="space-y-1">
                {libelle("champ_texte", "texte")}
                <div className={cn("overflow-hidden rounded-md border", fautifs.includes("texte") ? "border-red-500" : "border-border")}>
                  <EditeurMarkdown valeur={texte} onChange={setTexte} />
                </div>
              </div>
              <ChampsDesPieces pieces={pieces} />
            </>
          )}
          {cleErreur && <p className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-border bg-background px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="button"
            onClick={() => void enregistrer(false)}
            disabled={!!enCours || !pret || incomplet}
            title={t(publie ? "article_depublier_titre" : "article_brouillon_titre")}
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
          >
            {enCours === "brouillon" && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("article_brouillon")}
          </button>
          <button type="submit" disabled={!!enCours || !pret || incomplet} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours === "publier" && <Loader2 className="w-4 h-4 animate-spin" />}
            {t(modifier && publie ? "enregistrer" : "publier")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
