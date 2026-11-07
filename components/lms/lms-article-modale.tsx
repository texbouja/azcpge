"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { EditeurEnDeuxVolets } from "@/components/lms/editeur-en-deux-volets";
import { useAuthStore } from "@/stores/auth-store";
import { garderBrouillon, lireBrouillon, oublierBrouillon } from "@/lib/lms/brouillons";
import type { EditionDArticle } from "@/db/schema/articles";

/** Un document de l'article : son chemin dans sa copie (0.36.2) — vide, celui du titre —, son texte. */
interface Page {
  chemin: string;
  texte: string;
}

const RESUME_MAX = 300;
/** La pause après la dernière frappe, avant l'enregistrement. */
const PAUSE = 1500;

/**
 * **Écrire un article, le modifier** (chantier 0.36, plan § 5) — le titre,
 * le résumé exigé, le texte dans l'éditeur de *Planche* (en-tête YAML et
 * `#étiquettes` compris).
 *
 * **Ce qui s'écrit s'enregistre seul** (0.36.3) : dans la *version en
 * édition* de l'article, à part de la version publiée ; *Publier* recopie
 * l'une dans l'autre. Un article neuf est gardé par le navigateur jusqu'à
 * avoir titre, résumé et texte, puis devient un brouillon de la plateforme.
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
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  /** L'enregistrement de la version en édition : une donnée, en pied de fenêtre. */
  const [sauve, setSauve] = useState<"attente" | "en_cours" | "fait" | "local" | "echec" | null>(null);
  /** La version en édition diffère de la version publiée. */
  const [ecart, setEcart] = useState(false);
  const compte = useAuthStore((s) => s.username) ?? "";
  const cleLocale = `article-neuf:${rubrique}`;
  /** Le public : tout coché, tout le centre. Un groupe garde toujours une case. */
  const [filieres, setFilieres] = useState<string[]>(offerts?.filieres ?? []);
  const [annees, setAnnees] = useState<number[]>(offerts?.annees ?? []);
  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

  function appliquer(e: EditionDArticle) {
    setTitre(e.titre);
    setResume(e.resume);
    if (e.pages.length) setPages(e.pages);
    if (e.source) setSource(e.source);
    if (offerts && e.filieres?.length) setFilieres(e.filieres);
    if (offerts && e.annees?.length) setAnnees(e.annees);
  }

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
        // La version en édition, s'il y en a une, l'emporte sur la publiée.
        const e = await apiFetch(`/api/lms/blog/${modifier}/edition`, { headers: getActiveAccountSlotHeaders() });
        const edition = e.ok ? ((await e.json()) as { edition: EditionDArticle | null }).edition : null;
        if (edition) appliquer(edition);
        setEcart(!!edition);
        setPret(true);
      })
      .catch(() => setErreur("indisponible"));
    // `offerts` arrive avec la première page du blog ; il ne relance pas la lecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modifier]);

  /** Un article neuf, laissé incomplet : le navigateur l'a gardé. */
  useEffect(() => {
    if (modifier || !compte) return;
    const garde = lireBrouillon(compte, cleLocale);
    if (!garde) return;
    try {
      appliquer(JSON.parse(garde) as EditionDArticle);
      setSauve("local");
      setGeneration((g) => g + 1);
    } catch {
      oublierBrouillon(compte, cleLocale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compte]);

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

  const incomplet = !titre.trim() || !resume.trim() || !pages.some((p) => p.texte.trim());
  /** Ce qui s'écrit, tel que la version en édition le garde. */
  const ecrit = {
    titre,
    resume,
    pages: pages.map((p) => ({ chemin: p.chemin, texte: p.texte })),
    source,
    ...(offerts ? { filieres, annees } : {}),
  };
  const dernier = useRef(ecrit);
  dernier.current = ecrit;
  /** Une frappe depuis le dernier enregistrement. */
  const sale = useRef(false);
  const cibleRef = useRef(cible);
  cibleRef.current = cible;
  const incompletRef = useRef(incomplet);
  incompletRef.current = incomplet;
  /** Un seul enregistrement à la fois : l'article neuf ne se crée qu'une fois. */
  const enVol = useRef<Promise<void> | null>(null);

  const sauver = useCallback(
    async (garder?: boolean): Promise<void> => {
      if (enVol.current) await enVol.current;
      if (!sale.current) return;
      sale.current = false;
      const corps = dernier.current;
      const id = cibleRef.current;
      const tache = (async () => {
        if (!id && incompletRef.current) {
          garderBrouillon(compte, cleLocale, JSON.stringify(corps));
          return setSauve("local");
        }
        setSauve("en_cours");
        try {
          const r = id
            ? await apiFetch(`/api/lms/blog/${id}/edition`, {
                method: "PUT",
                keepalive: garder,
                headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
                body: JSON.stringify(corps),
              })
            : await apiFetch("/api/lms/blog", {
                method: "POST",
                keepalive: garder,
                headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
                body: JSON.stringify({ ...corps, source: corps.source ?? undefined, publier: false, rubrique }),
              });
          if (!r.ok) throw new Error(String(r.status));
          if (!id) {
            const c = (await r.json()) as { id?: string };
            if (c.id) {
              cibleRef.current = c.id;
              setCree(c.id);
              setSource(null);
              oublierBrouillon(compte, cleLocale);
            }
          } else setEcart(true);
          setSauve("fait");
        } catch {
          sale.current = true;
          setSauve("echec");
        }
      })();
      enVol.current = tache;
      await tache;
      enVol.current = null;
    },
    [compte, cleLocale, rubrique],
  );

  // La pause après la dernière frappe enregistre.
  const premier = useRef(true);
  useEffect(() => {
    if (!pret) return;
    if (premier.current) {
      premier.current = false;
      return;
    }
    sale.current = true;
    setSauve("attente");
    const minuterie = window.setTimeout(() => void sauver(), PAUSE);
    return () => window.clearTimeout(minuterie);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titre, resume, pages, source, filieres, annees, pret]);

  // Fermer la fenêtre, quitter l'écran, fermer l'onglet : rien ne se perd.
  useEffect(() => {
    const avantDePartir = (e: BeforeUnloadEvent) => {
      if (!sale.current) return;
      void sauver(true);
      if (!cibleRef.current && incompletRef.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", avantDePartir);
    return () => {
      window.removeEventListener("beforeunload", avantDePartir);
      void sauver(true);
    };
  }, [sauver]);

  const fermer = async () => {
    await sauver();
    onFerme();
  };

  /** **Publier** : la version en édition devient la version publiée. */
  const publier = async () => {
    setEnCours(true);
    setErreur(null);
    setFautifs([]);
    try {
      await sauver();
      const id0 = cibleRef.current;
      const r = await apiFetch(id0 ? `/api/lms/blog/${id0}` : "/api/lms/blog", {
        method: id0 ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          titre,
          resume,
          pages: pages.map((p) => ({ chemin: p.chemin, texte: p.texte })),
          ...(source ? { source } : {}),
          publier: true,
          rubrique,
          ...(offerts ? { filieres, annees } : {}),
        }),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[] };
      if (r.ok) {
        const id = id0 ?? c.id ?? "";
        sale.current = false;
        oublierBrouillon(compte, cleLocale);
        if (id) {
          cibleRef.current = id;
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
      setEnCours(false);
    }
  };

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
          void publier();
        }}
        className="w-full max-w-3xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg lg:max-w-6xl"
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
                <input dir="auto" value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} required className={champ} />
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
                <textarea dir="auto" value={resume} onChange={(e) => setResume(e.target.value)} maxLength={RESUME_MAX} rows={2} required className={champ} />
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
                <div className={cn(fautifs.includes("texte") && "rounded-md ring-1 ring-red-500")}>
                  <EditeurEnDeuxVolets cle={generation} valeur={pages[actif]?.texte ?? ""} onChange={ecrire} />
                </div>
              </div>
              <ChampsDesPieces pieces={pieces} />
            </>
          )}
          {cleErreur && <p className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-border bg-background px-4 py-3">
          {sauve && (
            <span className={cn("me-auto self-center text-xs", sauve === "echec" ? "text-red-500" : "text-muted-foreground")} title={sauve === "local" ? t("article_garde_local_titre") : undefined}>
              {t(`article_sauve_${sauve}`)}
              {sauve === "fait" && ecart && publie && ` · ${t("article_non_publie")}`}
            </span>
          )}
          <button type="button" onClick={() => void fermer()} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("fermer")}
          </button>
          <button type="submit" disabled={enCours || !pret || incomplet} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("publier")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
