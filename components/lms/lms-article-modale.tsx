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
import { DepuisContenu } from "@/components/lms/depuis-contenu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import type { ArticleLu } from "@/components/lms/types";

/** Un document de l'article : son chemin dans sa copie (0.36.2) — vide, celui du titre —, son texte. */
interface Page {
  chemin: string;
  texte: string;
}

/** L'éditeur de *Planche*, chargé à l'ouverture de la modale. */
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

const RESUME_MAX = 300;

/**
 * **Écrire un article, le modifier** (chantier 0.36, plan § 5) — le titre,
 * le résumé exigé, le texte dans l'éditeur de *Planche* (en-tête YAML et
 * `#étiquettes` compris). *Publier* le met au blog ; *Brouillon* le garde à
 * son auteur, et en retire un article publié.
 *
 * *Depuis Contenu* (0.36.2) charge un document dans l'éditeur — un projet
 * entier, ses pages au choix d'une liste ; ce qui s'enregistre est la copie
 * de l'article, qui fait foi.
 */
export function LmsArticleModale({
  rubrique,
  modifier,
  offerts,
  onFerme,
  onEnregistre,
}: {
  rubrique: Rubrique;
  modifier?: string;
  /** Les filières et années des classes, pour viser un public (27 oct.) ; sans elles, pas de choix. */
  offerts?: { filieres: string[]; annees: number[] } | null;
  onFerme: () => void;
  onEnregistre: (id: string) => void;
}) {
  const t = useTranslations("lms");
  const [titre, setTitre] = useState("");
  const [resume, setResume] = useState("");
  const [pages, setPages] = useState<Page[]>([{ chemin: "", texte: "" }]);
  const [actif, setActif] = useState(0);
  /** Le document de Contenu d'où les pages viennent d'être prises : ses images suivent dans la copie. */
  const [source, setSource] = useState<string | null>(null);
  /** L'éditeur prend son texte à sa création : un chargement le recrée. */
  const [generation, setGeneration] = useState(0);
  const { dialogProps, confirm } = useConfirmDialog();
  /** L'éditeur prend son texte à sa création : il attend celui de l'article à modifier. */
  const [pret, setPret] = useState(!modifier);
  const [publie, setPublie] = useState(false);
  const [enCours, setEnCours] = useState<"publier" | "brouillon" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  /** Le public : tout coché, tout le centre. Un groupe garde toujours une case. */
  const [filieres, setFilieres] = useState<string[]>(offerts?.filieres ?? []);
  const [annees, setAnnees] = useState<number[]>(offerts?.annees ?? []);
  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

  useEffect(() => {
    if (!modifier) return;
    apiFetch(`/api/lms/blog/${modifier}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return setErreur("indisponible");
        const a = (await r.json()) as ArticleLu;
        setTitre(a.titre);
        setResume(a.resume);
        const p = await apiFetch(`/api/lms/blog/${modifier}/pages`, { headers: getActiveAccountSlotHeaders() });
        if (!p.ok) return setErreur("indisponible");
        const lues = ((await p.json()) as { pages: Page[] }).pages;
        if (lues.length) setPages(lues);
        setPublie(!!a.publieLe);
        if (offerts) {
          setFilieres(a.public?.filieres.length ? a.public.filieres : offerts.filieres);
          setAnnees(a.public?.annees.length ? a.public.annees : offerts.annees);
        }
        setPret(true);
      })
      .catch(() => setErreur("indisponible"));
    // `offerts` arrive avec la première page du blog ; il ne relance pas la lecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modifier]);

  /** **Depuis Contenu** : le document, et les pages de son projet, dans l'éditeur. */
  const charger = async (d: { id: string; nom: string }) => {
    if (pages.some((p) => p.texte.trim()) && !(await confirm({ title: t("depuis_contenu"), message: t("article_remplacer_texte"), confirmText: t("depuis_contenu") }))) return;
    const r = await apiFetch(`/api/lms/blog/depuis-contenu?document=${encodeURIComponent(d.id)}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) throw new Error("indisponible");
    const lues = ((await r.json()) as { pages: Page[] }).pages;
    if (!lues.length) return;
    setPages(lues);
    setActif(0);
    setSource(d.id);
    setGeneration((g) => g + 1);
  };
  const ecrire = (texte: string) => setPages((v) => v.map((p, i) => (i === actif ? { ...p, texte } : p)));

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
        body: JSON.stringify({
          titre,
          resume,
          pages: pages.map((p) => ({ chemin: p.chemin, texte: p.texte })),
          ...(source ? { source } : {}),
          publier,
          rubrique,
          ...(offerts ? { filieres, annees } : {}),
        }),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[] };
      if (r.ok) {
        const id = cible ?? c.id ?? "";
        if (id) {
          setCree(id);
          // La copie a pris ses images : un nouvel essai ne la vide plus.
          setSource(null);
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

  const incomplet = !titre.trim() || !resume.trim() || !pages.some((p) => p.texte.trim());
  const cleErreur = erreur ? `erreur_${erreur}` : null;
  const libelle = (cle: string, cleChamp: string) => (
    <span className={cn("text-xs", fautifs.includes(cleChamp) ? "text-red-500" : "text-muted-foreground")}>{t(cle)}</span>
  );

  return (
    <Superposition>
      <ConfirmDialog {...dialogProps} />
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
              {/* Le public, juste après le titre (27 oct.) : il se règle sans dérouler le texte. */}
              {offerts && (offerts.filieres.length > 1 || offerts.annees.length > 1) && (
                <fieldset className="space-y-1.5">
                  <legend className="text-xs text-muted-foreground">{t("article_public")}</legend>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                    {offerts.filieres.map((f) => (
                      <label key={f} className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={filieres.includes(f)}
                          disabled={filieres.length === 1 && filieres.includes(f)}
                          onChange={(e) => setFilieres((v) => (e.target.checked ? [...v, f] : v.filter((x) => x !== f)))}
                        />
                        {f}
                      </label>
                    ))}
                    <span className="h-4 w-px bg-border" aria-hidden />
                    {offerts.annees.map((n) => (
                      <label key={n} className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={annees.includes(n)}
                          disabled={annees.length === 1 && annees.includes(n)}
                          onChange={(e) => setAnnees((v) => (e.target.checked ? [...v, n] : v.filter((x) => x !== n)))}
                        />
                        {t("article_annee", { n })}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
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
                <div className="flex flex-wrap items-center gap-2">
                  {libelle("champ_texte", "texte")}
                  {pages.length > 1 && (
                    <select
                      value={actif}
                      onChange={(e) => {
                        setActif(Number(e.target.value));
                        setGeneration((g) => g + 1);
                      }}
                      aria-label={t("article_page")}
                      title={t("article_page")}
                      className="min-w-0 max-w-[60%] rounded-md border border-border bg-background px-2 py-1 text-xs"
                    >
                      {pages.map((p, i) => (
                        <option key={p.chemin || i} value={i}>
                          {(p.chemin || titre).replace(/\.md$/i, "")}
                        </option>
                      ))}
                    </select>
                  )}
                  <DepuisContenu onDocument={charger} className="ms-auto px-2 py-1 text-xs" />
                </div>
                <div className={cn("overflow-hidden rounded-md border", fautifs.includes("texte") ? "border-red-500" : "border-border")}>
                  <EditeurMarkdown key={generation} valeur={pages[actif]?.texte ?? ""} onChange={ecrire} />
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
          {/* Publié, il ne repasse plus en brouillon : ce serait le retirer (0.36.2). */}
          {!publie && (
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
          )}
          <button type="submit" disabled={!!enCours || !pret || incomplet} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours === "publier" && <Loader2 className="w-4 h-4 animate-spin" />}
            {t(modifier && publie ? "enregistrer" : "publier")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
