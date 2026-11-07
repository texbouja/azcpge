"use client";

import { proposerDAnnuler } from "@/lib/annulable";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Loader2, MessageSquare, Pencil, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import { OeilPdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiFetch, getPathPrefix } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { cleDEtiquette, MOTIF_D_ETIQUETTE } from "@/lib/lms/etiquettes";
import { Fil } from "@/components/fils/fil";
import { VisionneuseMarkdown, type ProjetALire } from "@/components/lms/visionneuse-markdown";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { fichiersAppeles } from "@/lib/lms/fichiers-appeles";
import { creerSource } from "@/lib/lms/source-de-texte";
import { adresseDuFichier, imagesDuMur, liensDuMur, ListeDesPieces } from "@/components/lms/pieces-du-mur";
import { HREF_MUR_ARTICLES, HREF_MUR_TUTORIELS } from "@/lib/mur/adresses";
import type { Rubrique } from "@/lib/lms/articles";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { ChampDeFiltres, type Filtre } from "@/components/lms/champ-de-filtres";
import { MenuDeLaCarte, type EntreeDuMenu } from "@/components/lms/menu-de-la-carte";
import { LmsArticleModale } from "@/components/lms/lms-article-modale";
import type { ArticleLu, ArticleVue } from "@/components/lms/types";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";

/**
 * **Le blog** (chantier 0.36) — les cartes des articles, la recherche, le
 * filtre (auteur, étiquette), les étiquettes en pied de page ; un clic sur
 * une carte ouvre l'article sur toute la largeur, à son adresse
 * (`/mur/articles/<id>`). Revenir garde la recherche, le filtre et la position.
 * Deux écrans, une rubrique chacun (0.63) : *Articles* et *Tutoriels*.
 */
type Critere = "auteur" | "etiquette";

/** `30/09/26` — le jour d'une heure murale, sans fuseau. */
const jour = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)}`;

export function LmsBlog({ rubrique, titre, articleId }: { rubrique: Rubrique; titre: string; articleId: string | null }) {
  const HREF_BLOG = rubrique === "tutoriel" ? HREF_MUR_TUTORIELS : HREF_MUR_ARTICLES;
  const t = useTranslations("lms");
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleVue[]>([]);
  const [suite, setSuite] = useState<number | null>(null);
  const [phase, setPhase] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [encore, setEncore] = useState(false);
  const [bloguer, setBloguer] = useState(false);
  const [ecrire, setEcrire] = useState<{ modifier?: string } | null>(null);
  /** Chaque enregistrement : l'article ouvert se relit — un brouillon n'a pas de date de retouche. */
  const [relecture, setRelecture] = useState(0);
  const [frappe, setFrappe] = useState("");
  const [mots, setMots] = useState("");
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [valeurs, setValeurs] = useState<Filtre<Critere>[]>([]);
  const [nuage, setNuage] = useState<Array<{ libelle: string; n: number }>>([]);
  /** Les filières et années que la modale offre pour viser un public (27 oct.). */
  const [publics, setPublics] = useState<{ filieres: string[]; annees: number[] } | null>(null);
  const demande = useRef(0);
  const racine = useRef<HTMLDivElement>(null);
  /** La position de la liste, rendue au retour. */
  const position = useRef(0);

  useEffect(() => {
    const minuterie = window.setTimeout(() => setMots(frappe.trim()), 300);
    return () => window.clearTimeout(minuterie);
  }, [frappe]);

  const lire = useCallback(
    async (depuis: number) => {
      const q = new URLSearchParams({ rubrique, depuis: String(depuis) });
      if (mots) q.set("q", mots);
      for (const f of filtres) q.append("f", `${f.critere}:${f.valeur}`);
      const r = await apiFetch(`/api/lms/blog?${q}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()) as {
        articles: ArticleVue[];
        suite: number | null;
        bloguer: boolean;
        valeurs?: Filtre<Critere>[];
        nuage?: Array<{ libelle: string; n: number }>;
        publics?: { filieres: string[]; annees: number[] };
      };
    },
    [rubrique, mots, filtres]
  );

  const charger = useCallback(async () => {
    const n = ++demande.current;
    try {
      const page = await lire(0);
      if (n !== demande.current) return;
      setArticles(page.articles);
      setSuite(page.suite);
      setBloguer(page.bloguer);
      if (page.valeurs) setValeurs(page.valeurs);
      if (page.nuage) setNuage(page.nuage);
      if (page.publics) setPublics(page.publics);
      setPhase("pret");
    } catch {
      if (n === demande.current) setPhase("erreur");
    }
  }, [lire]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const plus = async () => {
    if (suite === null) return;
    setEncore(true);
    const n = demande.current;
    try {
      const page = await lire(suite);
      if (n !== demande.current) return;
      setArticles((avant) => [...avant, ...page.articles.filter((a) => !avant.some((x) => x.id === a.id))]);
      setSuite(page.suite);
    } finally {
      setEncore(false);
    }
  };

  /** Le défileur de la zone principale. */
  const defileur = () => racine.current?.closest("main") ?? null;
  const ouvrir = (id: string) => {
    position.current = defileur()?.scrollTop ?? 0;
    router.push(`${HREF_BLOG}/${id}` as never);
  };
  const revenir = () => router.push(HREF_BLOG as never);
  // Ouvert, l'article commence en haut ; refermé, la liste reprend où on l'avait laissée.
  useLayoutEffect(() => {
    const d = defileur();
    if (d) d.scrollTop = articleId ? 0 : position.current;
  }, [articleId]);

  /** Une étiquette cliquée : ajoutée au filtre, ou retirée si elle y est. */
  const basculerEtiquette = (libelle: string) => {
    const cle = cleDEtiquette(libelle);
    setFiltres(
      filtres.some((x) => x.critere === "etiquette" && cleDEtiquette(x.valeur) === cle)
        ? filtres.filter((x) => !(x.critere === "etiquette" && cleDEtiquette(x.valeur) === cle))
        : [...filtres, { critere: "etiquette", valeur: libelle }]
    );
  };
  const etiquetteActive = (libelle: string) => filtres.some((x) => x.critere === "etiquette" && cleDEtiquette(x.valeur) === cleDEtiquette(libelle));

  return (
    <div ref={racine} className={cn(articleId && "h-full")}>
      {articleId && (
        <LectureDArticle
          key={articleId}
          id={articleId}
          onRetour={revenir}
          onEtiquette={(e) => {
            if (!etiquetteActive(e)) basculerEtiquette(e);
            revenir();
          }}
          onModifier={() => setEcrire({ modifier: articleId })}
          onChange={() => void charger()}
          onRetire={() => {
            void charger();
            revenir();
          }}
          version={relecture}
        />
      )}

      <div className={cn("max-w-3xl mx-auto px-4 py-4 space-y-3", articleId && "hidden")}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
          {bloguer && (
            <button
              type="button"
              onClick={() => setEcrire({})}
              className="ms-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="w-4 h-4" />
              {t("nouvel_article")}
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            value={frappe}
            onChange={(e) => setFrappe(e.target.value)}
            placeholder={t("rechercher")}
            className="w-full rounded-md border border-border bg-background ps-9 pe-3 py-2 text-sm"
          />
        </div>
        <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`blog_critere_${c}`)} indication={t("blog_filtre")} />

        {phase === "chargement" ? (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
        ) : phase === "erreur" ? (
          <p className="text-sm text-red-500">{t("indisponible")}</p>
        ) : articles.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="space-y-3">
            {articles.map((a) => (
              <li key={a.id}>
                <CarteDArticle
                  article={a}
                  onOuvrir={() => ouvrir(a.id)}
                  onEtiquette={basculerEtiquette}
                  active={etiquetteActive}
                  onModifier={() => setEcrire({ modifier: a.id })}
                  onChange={() => void charger()}
                />
              </li>
            ))}
          </ul>
        )}

        {suite !== null && (
          <div className="flex justify-center">
            <button type="button" onClick={() => void plus()} disabled={encore} className="inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60">
              {encore && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("flux_plus")}
            </button>
          </div>
        )}

        {/* **Les étiquettes**, en pied de page (plan § 3) : un clic filtre, un second défait. */}
        {nuage.length > 0 && (
          <footer className="border-t border-border pt-3">
            <h3 className="mb-2 text-xs text-muted-foreground">{t("blog_etiquettes")}</h3>
            <div className="flex flex-wrap gap-1.5">
              {nuage.map((e) => (
                <button
                  key={e.libelle}
                  type="button"
                  onClick={() => basculerEtiquette(e.libelle)}
                  aria-pressed={etiquetteActive(e.libelle)}
                  className={cn(
                    "inline-flex items-baseline gap-1 rounded-full border px-2.5 py-0.5 text-xs",
                    etiquetteActive(e.libelle) ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
                  )}
                >
                  #{e.libelle}
                  <span className={cn("tabular-nums", !etiquetteActive(e.libelle) && "text-muted-foreground")}>{e.n}</span>
                </button>
              ))}
            </div>
          </footer>
        )}
      </div>

      {ecrire && (
        <LmsArticleModale
          rubrique={rubrique}
          modifier={ecrire.modifier}
          offerts={publics}
          onFerme={() => {
            // Un article neuf a pu devenir brouillon en s'écrivant.
            setEcrire(null);
            void charger();
          }}
          onEnregistre={(id) => {
            setEcrire(null);
            setRelecture((n) => n + 1);
            void charger();
            // Un article neuf s'ouvre ; un article modifié se relit là où on était.
            if (!ecrire.modifier && id) ouvrir(id);
          }}
        />
      )}
    </div>
  );
}

/** Le menu d'un article (0.34.3) : *Modifier*, *Épingler*, *Retirer* — à qui en a. */
function useMenuDArticle(a: Pick<ArticleVue, "id" | "titre" | "epingle" | "gestes">, onModifier: () => void, onChange: () => void, onRetire: () => void) {
  const t = useTranslations("lms");
  const tc = useTranslations("common");
  const [aRetirer, setARetirer] = useState(false);
  const epingler = async () => {
    const r = await apiFetch(`/api/lms/blog/${a.id}/epingle`, { method: a.epingle ? "DELETE" : "PUT", headers: getActiveAccountSlotHeaders() });
    if (r.ok) onChange();
  };
  const retirer = async () => {
    const r = await apiFetch(`/api/lms/blog/${a.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
    setARetirer(false);
    if (!r.ok) return;
    onRetire();
    // Le retrait se défait (0.96) : l'article revient tel qu'il était.
    proposerDAnnuler(
      { fait: t("article_retire"), annuler: tc("geste_annuler"), defait: tc("geste_defait"), echec: tc("geste_echec") },
      async () => (await apiFetch(`/api/lms/blog/${a.id}/retablir`, { method: "POST", headers: getActiveAccountSlotHeaders() })).ok,
      onChange
    );
  };
  const entrees: EntreeDuMenu[] = [
    ...(a.gestes.modifier ? [{ cle: "modifier", icone: <Pencil className="w-4 h-4" />, libelle: t("annonce_modifier"), geste: onModifier }] : []),
    ...(a.gestes.epingler
      ? [{ cle: "epingler", icone: a.epingle ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />, libelle: t(a.epingle ? "annonce_desepingler" : "annonce_epingler"), geste: () => void epingler() }]
      : []),
    ...(a.gestes.retirer ? [{ cle: "retirer", icone: <Trash2 className="w-4 h-4" />, libelle: t("flux_retirer"), geste: () => setARetirer(true), danger: true }] : []),
  ];
  const confirmation = (
    <ConfirmDialog
      isOpen={aRetirer}
      onClose={() => setARetirer(false)}
      onConfirm={() => void retirer()}
      title={t("flux_retirer")}
      message={a.titre}
      confirmText={t("flux_retirer")}
      cancelText={t("annuler")}
      variant="destructive"
    />
  );
  return { entrees, confirmation };
}

/** L'auteur, le jour, le temps de lecture ; *brouillon*, *modifié* — des données. */
function SousTitre({ a }: { a: ArticleVue }) {
  const t = useTranslations("lms");
  return (
    <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground/80" title={a.auteur}>
        {a.nom}
      </span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{jour(a.publieLe ?? a.creeLe)}</span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{t("article_minutes", { n: a.minutes })}</span>
      {a.modifieLe && <span title={jour(a.modifieLe)}>· {t("article_modifie")}</span>}
      {/* Le public visé, quand l'article n'est pas à tout le centre (27 oct.). */}
      {a.public && (a.public.filieres.length > 0 || a.public.annees.length > 0) && (
        <span title={t("article_public")}>· {[...a.public.filieres, ...a.public.annees.map((n) => t("article_annee", { n }))].join(" · ")}</span>
      )}
      {!a.publieLe && <span className="rounded bg-amber-100 px-1.5 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">{t("article_brouillon")}</span>}
    </p>
  );
}

function Etiquettes({ libelles, onEtiquette, active }: { libelles: string[]; onEtiquette: (e: string) => void; active?: (e: string) => boolean }) {
  if (!libelles.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {libelles.map((e) => (
        <button
          key={e}
          type="button"
          onClick={(ev) => {
            ev.stopPropagation();
            onEtiquette(e);
          }}
          className={cn("rounded-full px-2 py-0.5 text-xs", active?.(e) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
        >
          #{e}
        </button>
      ))}
    </div>
  );
}

function CarteDArticle({
  article: a,
  onOuvrir,
  onEtiquette,
  active,
  onModifier,
  onChange,
}: {
  article: ArticleVue;
  onOuvrir: () => void;
  onEtiquette: (e: string) => void;
  active: (e: string) => boolean;
  onModifier: () => void;
  onChange: () => void;
}) {
  const { entrees, confirmation } = useMenuDArticle(a, onModifier, onChange, onChange);
  return (
    <article
      onClick={(e) => {
        // Un clic sur la carte l'ouvre — pas celui d'un bouton qu'elle porte.
        if (!(e.target as HTMLElement).closest("button, a, [role=menu]")) onOuvrir();
      }}
      className={cn("cursor-pointer rounded-lg border bg-background transition-colors hover:border-primary/40", a.publieLe ? "border-border" : "border-dashed border-amber-400")}
    >
      <header className="px-4 pt-3">
        <div className="flex items-start gap-2">
          {a.epingle && <Pin className="mt-1.5 w-4 h-4 shrink-0 text-primary" />}
          <h3 className="min-w-0 flex-1 text-lg font-semibold leading-snug break-words">
            <button type="button" onClick={onOuvrir} className="text-start hover:underline">
              <TexteEnLigne texte={a.titre} />
            </button>
          </h3>
          <MenuDeLaCarte entrees={entrees} />
        </div>
        <SousTitre a={a} />
      </header>
      {/* L'illustration (0.66), entre le titre et le résumé. */}
      {a.illustration && (
        <div className="px-4 pt-2">
          <img src={adresseDuFichier("article", a.id, a.illustration)} alt="" loading="lazy" className="max-h-56 w-full rounded-md bg-muted object-cover" />
        </div>
      )}
      <TexteEnLigne as="p" texte={a.resume} className="max-w-[72ch] px-4 pt-2 text-sm text-foreground/90 break-words" />
      <footer className="flex items-center gap-2 px-4 pt-2 pb-3">
        <div className="min-w-0 flex-1">
          <Etiquettes libelles={a.etiquettes} onEtiquette={onEtiquette} active={active} />
        </div>
        {a.publieLe && (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="tabular-nums">{a.commentaires}</span>
          </span>
        )}
      </footer>
      {confirmation}
    </article>
  );
}

/**
 * **L'article ouvert** (plan § 4) — la lecture d'un document publié
 * (0.32.6) : la mesure d'usage, la table des matières, *Plein écran*,
 * *Présentation*, et son PDF. Dans la mesure et le défilement du texte :
 * l'en-tête de l'article avant, le fil après ; les `#étiquettes` du texte
 * rendu y sont cliquables.
 */
function LectureDArticle({
  id,
  version,
  onRetour,
  onEtiquette,
  onModifier,
  onChange,
  onRetire,
}: {
  id: string;
  /** Relire l'article quand elle change. */
  version: number;
  onRetour: () => void;
  onEtiquette: (e: string) => void;
  onModifier: () => void;
  onChange: () => void;
  onRetire: () => void;
}) {
  const t = useTranslations("lms");
  const [a, setA] = useState<ArticleLu | null>(null);
  const [erreur, setErreur] = useState(false);
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const [compose, setCompose] = useState(false);

  /** La page d'un projet lié (0.32.15), dans l'adresse ; vide : sa racine. */
  const [page, setPage] = useEtatDeLEcran("page");
  const [ancre, setAncre] = useState<string | null>(null);
  const relire = useCallback(async () => {
    const r = await apiFetch(`/api/lms/blog/${id}${page ? `?page=${encodeURIComponent(page)}` : ""}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(true);
    setA((await r.json()) as ArticleLu);
  }, [id, page]);
  useEffect(() => {
    void relire();
  }, [relire, version]);
  useEffect(() => {
    let vivant = true;
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  const texte = a?.texte;
  const source = useMemo(() => (texte === undefined ? null : creerSource(texte)), [texte]);
  const images = useMemo(() => {
    if (!a) return undefined;
    const murales = imagesDuMur("article", a.id, a.fichiers, a.illustration);
    // Lié à Contenu (0.32.15) : les images du dossier de la page lue, au nom de l'auteur.
    for (const nom of a.document ? fichiersAppeles(a.texte, a.document.fichiers) : []) {
      murales.set(nom, `${getPathPrefix()}/api/lms/blog/${a.id}/document/${encodeURIComponent(nom)}${a.document?.page ? `?page=${encodeURIComponent(a.document.page)}` : ""}`);
    }
    return murales;
  }, [a]);
  const projet = useMemo<ProjetALire | undefined>(
    () =>
      a?.document?.projet
        ? {
            arbre: a.document.projet,
            courante: a.document.page,
            nomDeLaRacine: a.document.nom.replace(/\.md$/i, ""),
            ancre,
            ouvrir: (chemin, voulue) => {
              setAncre(voulue ?? null);
              setPage(chemin);
            },
          }
        : undefined,
    [a, ancre, setPage]
  );
  const liens = useMemo(() => (a ? liensDuMur("article", a.id, a.fichiers) : undefined), [a]);

  /** **Le PDF** : celui d'un document des éditeurs (0.32). */
  const blobDuPdf = async () => {
    const r = await apiFetch(`/api/lms/blog/${id}/pdf`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) throw new Error(String(r.status));
    return r.blob();
  };
  const pdf = async () => {
    if (!a) return;
    setCompose(true);
    try {
      enregistrerLeBlob(await blobDuPdf(), `${a.titre}.pdf`);
    } catch {
      // Le bouton revient ; rien n'est perdu.
    } finally {
      setCompose(false);
    }
  };

  const menu = useMenuDArticle(
    a ?? { id, titre: "", epingle: false, gestes: { modifier: false, retirer: false, epingler: false } },
    onModifier,
    () => {
      onChange();
      void relire();
    },
    onRetire
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        <button type="button" onClick={onRetour} title={t("article_retour")} aria-label={t("article_retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold" title={a?.titre}>{a?.titre}</h2>
        {a && <OeilPdf titre={a.titre} cle={`article:${a.id}`} nomDuFichier={`${a.titre}.pdf`} charger={blobDuPdf} />}
        {a && (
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
        {a && <MenuDeLaCarte entrees={menu.entrees} />}
      </div>
      {erreur ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !a || !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : a.document === null ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("article_document_disparu")}</p>
      ) : (
        <div
          className="flex min-h-0 flex-1 flex-col"
          onClick={(e) => {
            const cible = (e.target as HTMLElement).closest<HTMLElement>("[data-etiquette]");
            if (cible?.dataset.etiquette) onEtiquette(cible.dataset.etiquette);
          }}
        >
          <VisionneuseMarkdown
            key={a.document?.page ?? ""}
            source={source}
            images={images}
            liens={liens}
            encadres={encadres}
            lecture
            projet={projet}
            className="mx-4 mb-4 min-h-0 flex-1 rounded-md border border-border"
            apresRendu={etiquettesCliquables}
            avant={
              <header className="mb-5 space-y-2 border-b border-border pb-3">
                <div className="flex items-start gap-2">
                  {a.epingle && <Pin className="mt-2 w-5 h-5 shrink-0 text-primary" />}
                  <TexteEnLigne as="h1" texte={a.titre} className="min-w-0 flex-1 text-2xl font-semibold leading-tight break-words" />
                </div>
                <SousTitre a={a} />
                <Etiquettes libelles={a.etiquettes} onEtiquette={onEtiquette} />
                {/* Les pièces jointes en tête, sous le titre (27 oct.) : visibles sans dérouler l'article. */}
                <ListeDesPieces genre="article" id={a.id} fichiers={a.fichiers} enTete />
              </header>
            }
            apres={
              <>
                {a.commenter && (
                  <section className="mt-6 border-t border-border pt-3">
                    <h2 className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium">
                      <MessageSquare className="w-4 h-4" />
                      {t("flux_commentaires")}
                    </h2>
                    <Fil adresse={`/api/lms/blog/${a.id}/fil`} />
                  </section>
                )}
              </>
            }
          />
        </div>
      )}
      {menu.confirmation}
    </div>
  );
}

/** Les `#étiquettes` du texte rendu deviennent cliquables — hors code, formules et liens. */
function etiquettesCliquables(racine: HTMLElement) {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("code, pre, a, button, .katex, .md-source") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const noeuds: Text[] = [];
  while (marcheur.nextNode()) noeuds.push(marcheur.currentNode as Text);
  for (const n of noeuds) {
    const texte = n.data;
    const trouvees = [...texte.matchAll(MOTIF_D_ETIQUETTE)];
    if (!trouvees.length) continue;
    const fragment = document.createDocumentFragment();
    let depuis = 0;
    for (const m of trouvees) {
      const debut = (m.index ?? 0) + m[1].length;
      const libelle = m[2].replace(/[-/]+$/, "");
      fragment.append(texte.slice(depuis, debut));
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.dataset.etiquette = libelle;
      bouton.className = "text-primary hover:underline";
      bouton.textContent = `#${libelle}`;
      fragment.append(bouton);
      depuis = debut + 1 + libelle.length;
    }
    fragment.append(texte.slice(depuis));
    n.replaceWith(fragment);
  }
}
