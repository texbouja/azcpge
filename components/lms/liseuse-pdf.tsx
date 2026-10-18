"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ListTree,
  Loader2,
  Maximize,
  Minimize,
  MoreHorizontal,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { sectionDeLaPage, sommaireDuPdf, type DocumentPdf, type EntreeDeSommaire } from "@/lib/lms/sommaire-pdf";
import "pdfjs-dist/web/pdf_viewer.css";
import "@/components/lms/liseuse-pdf.css";
import "@/components/lms/editeur/editeur.css";

/**
 * **La liseuse PDF du LMS** (chantier 0.37 ; 0.37.1) — un support de lecture
 * prolongée, non un aperçu.
 *
 * **pdf.js fait ce qu'il sait faire** (Sadik, 14 oct. 2026) : son
 * `PDFViewer` dessine les pages à l'approche de la vue, pose le calque de
 * texte (sélection, copie) et le calque des liens (destinations internes,
 * adresses — et celles écrites en clair, `enableAutoLinking`), zoome au
 * pincement ; `PDFFindController` cherche et surligne ; `PDFLinkService`
 * mène aux destinations, à la hauteur exacte.
 *
 * **Le socle n'y met que l'intégration** : la barre de la plateforme, le
 * panneau — sommaire du PDF et marque-pages du lecteur, gardés en base
 * (`/api/lms/marque-pages`) —, le plein écran, et *Retour* après un saut.
 */

/** iOS limite la surface des canevas : au-delà, la page s'affiche blanche. */
const SURFACE_IOS = 4_194_304;
const ZOOMS = ["auto", "page-width", "page-fit", "0.5", "0.75", "1", "1.25", "1.5", "2", "3", "4"] as const;
const PRESETS = new Set(["auto", "page-width", "page-fit", "page-actual"]);

type Pdfjs = typeof import("pdfjs-dist");
type Visionneuse = typeof import("pdfjs-dist/web/pdf_viewer.mjs");
type Viewer = InstanceType<Visionneuse["PDFViewer"]>;
type Bus = InstanceType<Visionneuse["EventBus"]>;

/**
 * **Les pages bord à bord** sur un écran tactile, un cadre étroit, et en
 * plein écran : sans son cadre,
 * pdf.js ajuste la page à toute la largeur (`removePageBorders` ôte aussi les
 * 40 px qu'il réserve à la barre de défilement) ; au bureau, il garde son
 * cadre. L'ajustement en cours est recalculé.
 */
const LARGEUR_BORD_A_BORD = 640;
function ajusterLesBords(viewer: Viewer, zone: HTMLElement) {
  const tactile = window.matchMedia("(pointer: coarse)").matches;
  const sans = tactile || zone.clientWidth < LARGEUR_BORD_A_BORD || !!document.fullscreenElement;
  if (viewer.removePageBorders === sans) return;
  viewer.removePageBorders = sans;
  viewer.viewer?.classList.toggle("removePageBorders", sans);
  const ajustement = viewer.currentScaleValue;
  if (viewer.pagesCount && ajustement && PRESETS.has(ajustement)) viewer.currentScaleValue = ajustement;
}

interface Recherche {
  ouverte: boolean;
  texte: string;
  casse: boolean;
  motEntier: boolean;
  accents: boolean;
  /** `null` tant que rien n'est cherché ; `{0, 0}` : rien trouvé. */
  compte: { current: number; total: number } | null;
  enCours: boolean;
}
const RECHERCHE_VIDE: Recherche = { ouverte: false, texte: "", casse: false, motEntier: false, accents: false, compte: null, enCours: false };

export function LiseusePdf({ blob, document: cle, className }: { blob: Blob; /** `piece:<id>` : la clé des marque-pages. */ document: string; className?: string }) {
  const t = useTranslations("lms");
  const cadre = useRef<HTMLDivElement>(null);
  const defile = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const busRef = useRef<Bus | null>(null);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [total, setTotal] = useState(0);
  const [ici, setIci] = useState(1);
  const [echelle, setEchelle] = useState<{ valeur: string; pourcent: number }>({ valeur: "auto", pourcent: 100 });
  const [sommaire, setSommaire] = useState<EntreeDeSommaire[]>([]);
  const [marques, setMarques] = useState<number[]>([]);
  const [pleinEcran, setPleinEcran] = useState(false);
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [deuxPages, setDeuxPages] = useState(false);
  const [recherche, setRecherche] = useState<Recherche>(RECHERCHE_VIDE);
  /** *Retour* : où l'on était avant chaque saut — un lien, le sommaire, un marque-page. */
  const [retours, setRetours] = useState<Array<{ haut: number; gauche: number }>>([]);
  const panneauFlottant = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const noterLeRetour = useCallback(() => {
    const zone = defile.current;
    if (zone) setRetours((r) => [...r.slice(-19), { haut: zone.scrollTop, gauche: zone.scrollLeft }]);
  }, []);

  // pdf.js à la demande : la bibliothèque, puis sa visionneuse, qui la lit sur `globalThis.pdfjsLib`.
  useEffect(() => {
    let vivant = true;
    let tache: import("pdfjs-dist").PDFDocumentLoadingTask | null = null;
    let viewer: Viewer | null = null;
    (async () => {
      try {
        const pdfjs: Pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const v: Visionneuse = await import("pdfjs-dist/web/pdf_viewer.mjs");
        const container = defile.current;
        const pages = pagesRef.current;
        if (!vivant || !container || !pages) return;

        const eventBus = new v.EventBus();
        // Le service des liens, à qui la liseuse confie chaque saut ; le saut note d'abord d'où l'on part.
        class LiensAvecRetour extends v.PDFLinkService {
          override async goToDestination(dest: string | unknown[]) {
            noterLeRetour();
            return super.goToDestination(dest);
          }
          override goToPage(val: number | string) {
            noterLeRetour();
            return super.goToPage(val);
          }
        }
        const linkService = new LiensAvecRetour({ eventBus, externalLinkTarget: v.LinkTarget.BLANK, ignoreDestinationZoom: true });
        const findController = new v.PDFFindController({ eventBus, linkService });
        const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        viewer = new v.PDFViewer({
          container,
          viewer: pages,
          eventBus,
          linkService,
          findController,
          textLayerMode: 1,
          annotationMode: pdfjs.AnnotationMode.ENABLE_FORMS,
          annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
          enableAutoLinking: true,
          ...(ios ? { maxCanvasPixels: SURFACE_IOS } : {}),
        });
        linkService.setViewer(viewer);
        ajusterLesBords(viewer, container);
        viewerRef.current = viewer;
        busRef.current = eventBus;

        eventBus.on("pagesinit", () => {
          if (!viewer) return;
          viewer.currentScaleValue = "auto";
          setTotal(viewer.pagesCount);
        });
        eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => setIci(pageNumber));
        eventBus.on("scalechanging", ({ scale, presetValue }: { scale: number; presetValue?: string }) =>
          setEchelle({ valeur: presetValue ?? String(scale), pourcent: Math.round(scale * 100) })
        );
        eventBus.on("updatefindmatchescount", ({ matchesCount }: { matchesCount: { current: number; total: number } }) =>
          setRecherche((r) => ({ ...r, compte: matchesCount }))
        );
        eventBus.on("updatefindcontrolstate", ({ state, matchesCount }: { state: number; matchesCount: { current: number; total: number } }) =>
          setRecherche((r) => ({ ...r, enCours: state === v.FindState.PENDING, compte: state === v.FindState.NOT_FOUND ? { current: 0, total: 0 } : matchesCount }))
        );

        tache = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
        const d = await tache.promise;
        if (!vivant) return;
        viewer.setDocument(d);
        linkService.setDocument(d);
        findController.setDocument(d);
        setEtat("pret");
        setSommaire(await sommaireDuPdf(d as unknown as DocumentPdf));
      } catch {
        if (vivant) setEtat("erreur");
      }
    })();
    return () => {
      vivant = false;
      viewerRef.current = null;
      busRef.current = null;
      viewer?.cleanup();
      void tache?.destroy().catch(() => undefined);
    };
  }, [blob, noterLeRetour]);

  // Un cadre qui change de taille (plein écran, panneau, téléphone tourné) garde son ajustement.
  useEffect(() => {
    const zone = defile.current;
    if (!zone) return;
    const obs = new ResizeObserver(() => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      ajusterLesBords(viewer, zone);
      const ajustement = viewer.currentScaleValue;
      // Le même ajustement, recalculé sur la nouvelle taille.
      if (viewer.pagesCount && ajustement && PRESETS.has(ajustement)) viewer.currentScaleValue = ajustement;
    });
    obs.observe(zone);
    return () => obs.disconnect();
  }, []);

  // Les marque-pages du lecteur, sur ce document.
  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/lms/marque-pages?document=${encodeURIComponent(cle)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setMarques(((await r.json()) as { pages: number[] }).pages) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [cle]);

  useEffect(() => {
    const suivre = () => setPleinEcran(document.fullscreenElement === cadre.current && !!cadre.current);
    document.addEventListener("fullscreenchange", suivre);
    return () => document.removeEventListener("fullscreenchange", suivre);
  }, []);

  // Le panneau flottant et le menu se referment d'un toucher au dehors, et à Échap (0.36).
  useEffect(() => {
    if (!panneauOuvert && !menuOuvert) return;
    const dehors = (e: Event) => {
      const cible = e.target as Element | null;
      if (panneauFlottant.current?.contains(cible) || menu.current?.contains(cible) || cible?.closest?.("[data-bouton-panneau]")) return;
      setPanneauOuvert(false);
      setMenuOuvert(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPanneauOuvert(false);
      setMenuOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [panneauOuvert, menuOuvert]);

  // **La recherche**, confiée à `PDFFindController` : il cherche, compte, surligne et fait défiler.
  const chercher = useCallback((r: Recherche, type: "" | "again" | "casesensitivitychange" | "entirewordchange" | "diacriticmatchingchange", precedent = false) => {
    busRef.current?.dispatch("find", {
      source: null,
      type,
      query: r.texte,
      caseSensitive: r.casse,
      entireWord: r.motEntier,
      matchDiacritics: r.accents,
      highlightAll: true,
      findPrevious: precedent,
    });
  }, []);
  const ouvrirLaRecherche = useCallback(() => {
    setRecherche((r) => ({ ...r, ouverte: true }));
    requestAnimationFrame(() => champ.current?.select());
  }, []);
  const fermerLaRecherche = useCallback(() => {
    busRef.current?.dispatch("findbarclose", { source: null });
    setRecherche((r) => ({ ...r, ouverte: false, compte: null }));
  }, []);

  /** *Retour* : la position d'avant le dernier saut. */
  const revenir = useCallback(() => {
    const zone = defile.current;
    setRetours((r) => {
      const dernier = r.at(-1);
      if (dernier && zone) zone.scrollTo({ top: dernier.haut, left: dernier.gauche });
      return r.slice(0, -1);
    });
  }, []);

  // Le clavier de la liseuse : Ctrl+F cherche, F3 et Entrée vont à la suivante, Alt+← revient.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const c = cadre.current;
      if (!c || !c.isConnected || c.offsetParent === null && !document.fullscreenElement) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        ouvrirLaRecherche();
      } else if (e.key === "F3" && recherche.texte) {
        e.preventDefault();
        chercher(recherche, "again", e.shiftKey);
      } else if (e.altKey && e.key === "ArrowLeft" && retours.length) {
        e.preventDefault();
        revenir();
      }
    };
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [chercher, ouvrirLaRecherche, recherche, retours.length, revenir]);

  const allerA = useCallback((page: number) => {
    setPanneauOuvert(false);
    const viewer = viewerRef.current;
    if (!viewer) return;
    noterLeRetour();
    viewer.currentPageNumber = page;
  }, [noterLeRetour]);
  const allerAuSignet = (e: EntreeDeSommaire) => {
    setPanneauOuvert(false);
    const viewer = viewerRef.current;
    if (!viewer) return;
    // La destination, à sa hauteur, par le service des liens (qui note le retour) ; à défaut, la page.
    if (e.dest) void viewer.linkService.goToDestination(e.dest as string | unknown[]);
    else allerA(e.page);
  };

  const zoomer = (valeur: string) => {
    const viewer = viewerRef.current;
    if (viewer) viewer.currentScaleValue = valeur;
  };
  const tourner = (sens: 1 | -1) => {
    const viewer = viewerRef.current;
    if (viewer) viewer.pagesRotation = (viewer.pagesRotation + sens * 90 + 360) % 360;
    setMenuOuvert(false);
  };
  const basculerDeuxPages = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const suivant = !deuxPages;
    // SpreadMode : 0 aucune, 1 impaires — la page 1 seule, comme un livre.
    viewer.spreadMode = suivant ? 1 : 0;
    setDeuxPages(suivant);
    setMenuOuvert(false);
  };

  const marquee = marques.includes(ici);
  const basculerMarque = async () => {
    const page = ici;
    const avant = marques;
    setMarques((m) => (m.includes(page) ? m.filter((x) => x !== page) : [...m, page].sort((a, b) => a - b)));
    const r = await apiFetch(
      avant.includes(page) ? `/api/lms/marque-pages?document=${encodeURIComponent(cle)}&page=${page}` : "/api/lms/marque-pages",
      avant.includes(page)
        ? { method: "DELETE", headers: getActiveAccountSlotHeaders() }
        : { method: "PUT", headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() }, body: JSON.stringify({ document: cle, page }) }
    ).catch(() => null);
    if (!r?.ok) setMarques(avant);
  };
  const retirerMarque = async (page: number) => {
    const avant = marques;
    setMarques((m) => m.filter((x) => x !== page));
    const r = await apiFetch(`/api/lms/marque-pages?document=${encodeURIComponent(cle)}&page=${page}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) setMarques(avant);
  };

  const basculerPleinEcran = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void cadre.current?.requestFullscreen().catch(() => undefined);
  };

  const section = sectionDeLaPage(sommaire, ici);
  const avecPanneau = sommaire.length > 0 || marques.length > 0;
  const plusHaut = sommaire.reduce((m, e) => Math.min(m, e.niveau), 5);
  const pret = etat === "pret" && total > 0;

  const panneau = (
    <div className="space-y-4">
      {sommaire.length > 0 && (
        <section>
          <h3 className="mb-1 px-2 text-xs font-medium text-muted-foreground">{t("sommaire")}</h3>
          <ul className="space-y-0.5 text-sm">
            {sommaire.map((e, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => allerAuSignet(e)}
                  style={{ paddingInlineStart: `${0.5 + (e.niveau - plusHaut) * 0.85}rem` }}
                  className={cn(
                    "flex w-full items-baseline gap-2 rounded py-1 pe-2 text-start hover:bg-muted",
                    e === section ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{e.titre}</span>
                  <span className="flex-none text-xs tabular-nums opacity-70">{e.page}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {marques.length > 0 && (
        <section>
          <h3 className="mb-1 px-2 text-xs font-medium text-muted-foreground">{t("liseuse_marque_pages")}</h3>
          <ul className="space-y-0.5 text-sm">
            {marques.map((p) => (
              <li key={p} className="group flex items-center">
                <button type="button" onClick={() => allerA(p)} className={cn("flex min-w-0 flex-1 items-baseline gap-2 rounded px-2 py-1 text-start hover:bg-muted", p === ici ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                  <BookmarkCheck className="h-3.5 w-3.5 flex-none self-center" />
                  <span className="flex-none tabular-nums">{t("liseuse_page", { n: p })}</span>
                  {sectionDeLaPage(sommaire, p) && <span className="min-w-0 truncate text-xs opacity-80">{sectionDeLaPage(sommaire, p)?.titre}</span>}
                </button>
                <button type="button" onClick={() => void retirerMarque(p)} title={t("liseuse_demarquer")} aria-label={t("liseuse_demarquer")} className="rounded p-1 text-muted-foreground opacity-60 hover:bg-muted hover:opacity-100">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );

  const bouton = "rounded p-1.5 hover:bg-muted hover:text-foreground disabled:opacity-30";
  const boutonMarque = (
    <button type="button" onClick={() => void basculerMarque()} aria-pressed={marquee} title={t(marquee ? "liseuse_demarquer" : "liseuse_marquer")} aria-label={t(marquee ? "liseuse_demarquer" : "liseuse_marquer")} className={cn("rounded p-1.5", marquee ? "text-primary" : "hover:bg-muted hover:text-foreground")}>
      {marquee ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
    </button>
  );
  const boutonRetour = retours.length > 0 && (
    <button type="button" onClick={revenir} title={t("liseuse_retour")} aria-label={t("liseuse_retour")} className={bouton}>
      <ArrowLeft className="h-3.5 w-3.5" />
    </button>
  );
  const boutonPanneau = (flottant: boolean) =>
    avecPanneau && (
      <button
        type="button"
        onClick={() => setPanneauOuvert((o) => !o)}
        data-bouton-panneau
        aria-expanded={panneauOuvert}
        title={t("sommaire")}
        aria-label={t("sommaire")}
        className={cn("rounded p-1.5 xl:hidden", flottant ? "md-sommaire-flottant" : "hover:bg-muted hover:text-foreground", panneauOuvert && !flottant && "bg-muted text-foreground")}
      >
        <ListTree className={flottant ? "h-4 w-4" : "h-3.5 w-3.5"} />
      </button>
    );
  const compteur = pret && <AllerALaPage ici={ici} total={total} onAller={allerA} />;
  const zoom = pret && (
    <div className="flex items-center">
      <button type="button" onClick={() => viewerRef.current?.decreaseScale()} title={t("liseuse_zoom_moins")} aria-label={t("liseuse_zoom_moins")} className={bouton}>
        <ZoomOut className="h-3.5 w-3.5" />
      </button>
      <select
        value={ZOOMS.includes(echelle.valeur as (typeof ZOOMS)[number]) ? echelle.valeur : "personnalise"}
        onChange={(e) => zoomer(e.target.value)}
        aria-label={t("liseuse_zoom")}
        className="rounded bg-transparent px-0.5 py-1 text-xs tabular-nums hover:bg-muted hover:text-foreground"
      >
        <option value="auto">{t("liseuse_zoom_auto")}</option>
        <option value="page-width">{t("liseuse_zoom_ajuster")}</option>
        <option value="page-fit">{t("liseuse_zoom_page")}</option>
        {ZOOMS.filter((z) => !PRESETS.has(z)).map((z) => (
          <option key={z} value={z}>{Math.round(Number(z) * 100)} %</option>
        ))}
        {!ZOOMS.includes(echelle.valeur as (typeof ZOOMS)[number]) && <option value="personnalise" disabled>{echelle.pourcent} %</option>}
      </select>
      <button type="button" onClick={() => viewerRef.current?.increaseScale()} title={t("liseuse_zoom_plus")} aria-label={t("liseuse_zoom_plus")} className={bouton}>
        <ZoomIn className="h-3.5 w-3.5" />
      </button>
    </div>
  );
  const plus = pret && (
    <div ref={menu} className="relative">
      <button type="button" onClick={() => setMenuOuvert((o) => !o)} aria-expanded={menuOuvert} aria-haspopup="menu" title={t("liseuse_affichage")} aria-label={t("liseuse_affichage")} className={cn(bouton, menuOuvert && "bg-muted text-foreground")}>
        <MoreHorizontal className="h-3.5 w-3.5" />
      </button>
      {menuOuvert && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 w-52 rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
          <button type="button" role="menuitemcheckbox" aria-checked={deuxPages} onClick={basculerDeuxPages} className="flex w-full items-center justify-between rounded px-2 py-1.5 text-start hover:bg-accent hover:text-accent-foreground">
            {t("liseuse_deux_pages")}
            {deuxPages && <span aria-hidden="true">✓</span>}
          </button>
          <button type="button" role="menuitem" onClick={() => tourner(1)} className="block w-full rounded px-2 py-1.5 text-start hover:bg-accent hover:text-accent-foreground">
            {t("liseuse_tourner_droite")}
          </button>
          <button type="button" role="menuitem" onClick={() => tourner(-1)} className="block w-full rounded px-2 py-1.5 text-start hover:bg-accent hover:text-accent-foreground">
            {t("liseuse_tourner_gauche")}
          </button>
        </div>
      )}
    </div>
  );
  const boutonRecherche = pret && (
    <button type="button" onClick={() => (recherche.ouverte ? fermerLaRecherche() : ouvrirLaRecherche())} aria-pressed={recherche.ouverte} title={t("liseuse_rechercher")} aria-label={t("liseuse_rechercher")} className={cn(bouton, recherche.ouverte && "bg-muted text-foreground")}>
      <Search className="h-3.5 w-3.5" />
    </button>
  );

  const option = (actif: boolean, libelle: string, titre: string, changer: () => void) => (
    <button type="button" aria-pressed={actif} onClick={changer} title={titre} className={cn("rounded px-1.5 py-0.5 text-xs", actif ? "bg-primary/15 text-primary" : "hover:bg-muted hover:text-foreground")}>
      {libelle}
    </button>
  );
  const barreDeRecherche = recherche.ouverte && (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        chercher(recherche, "again");
      }}
      className="flex flex-none flex-wrap items-center gap-1 border-b border-border bg-background px-2 py-1 text-muted-foreground"
    >
      <input
        ref={champ}
        type="search"
        value={recherche.texte}
        onChange={(e) => {
          const r = { ...recherche, texte: e.target.value };
          setRecherche(r);
          chercher(r, "");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.shiftKey) {
            e.preventDefault();
            chercher(recherche, "again", true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            fermerLaRecherche();
          }
        }}
        placeholder={t("liseuse_rechercher")}
        aria-label={t("liseuse_rechercher")}
        className="min-w-0 flex-1 basis-40 rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
      />
      <span className="min-w-[4rem] text-center text-xs tabular-nums" aria-live="polite">
        {recherche.enCours ? <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" /> : recherche.compte && recherche.texte ? (recherche.compte.total ? `${recherche.compte.current} / ${recherche.compte.total}` : "0") : ""}
      </span>
      <button type="button" onClick={() => chercher(recherche, "again", true)} disabled={!recherche.texte} title={t("liseuse_precedent")} aria-label={t("liseuse_precedent")} className={bouton}>
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
      <button type="submit" disabled={!recherche.texte} title={t("liseuse_suivant")} aria-label={t("liseuse_suivant")} className={bouton}>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      <span className="flex items-center gap-0.5">
        {option(recherche.casse, "Aa", t("liseuse_casse"), () => {
          const r = { ...recherche, casse: !recherche.casse };
          setRecherche(r);
          chercher(r, "casesensitivitychange");
        })}
        {option(recherche.motEntier, "« »", t("liseuse_mot_entier"), () => {
          const r = { ...recherche, motEntier: !recherche.motEntier };
          setRecherche(r);
          chercher(r, "entirewordchange");
        })}
        {option(recherche.accents, "é", t("liseuse_accents"), () => {
          const r = { ...recherche, accents: !recherche.accents };
          setRecherche(r);
          chercher(r, "diacriticmatchingchange");
        })}
      </span>
      <button type="button" onClick={fermerLaRecherche} title={t("liseuse_fermer_recherche")} aria-label={t("liseuse_fermer_recherche")} className={bouton}>
        <X className="h-3.5 w-3.5" />
      </button>
    </form>
  );

  return (
    <div ref={cadre} tabIndex={-1} className={cn("md-visionneuse md-liseuse flex min-h-0 flex-col overflow-hidden bg-background outline-none", pleinEcran && "md-plein-ecran", className)}>
      {!pleinEcran && (
        <div className="flex flex-none items-center gap-1 border-b border-border bg-muted/40 px-1 py-1 text-muted-foreground">
          {boutonRetour}
          {compteur}
          {section && <span className="hidden min-w-0 truncate text-xs sm:inline">{section.titre}</span>}
          <div className="ms-auto flex items-center gap-0.5">
            {boutonRecherche}
            <span className="hidden sm:contents">{zoom}</span>
            {pret && boutonMarque}
            <button type="button" onClick={basculerPleinEcran} title={t("md_plein_ecran")} aria-label={t("md_plein_ecran")} className={bouton}>
              <Maximize className="h-3.5 w-3.5" />
            </button>
            {plus}
            {boutonPanneau(false)}
          </div>
        </div>
      )}
      {pleinEcran && (
        <>
          <button type="button" onClick={basculerPleinEcran} title={t("md_quitter_plein_ecran")} aria-label={t("md_quitter_plein_ecran")} className="md-sortie-plein-ecran rounded p-1.5">
            <Minimize className="h-4 w-4" />
          </button>
          {boutonPanneau(true)}
          {pret && (
            <div className="md-pager-flottant flex items-center gap-1 text-muted-foreground">
              {boutonRetour}
              {compteur}
              {boutonRecherche}
              {boutonMarque}
            </div>
          )}
        </>
      )}
      {barreDeRecherche}

      <div className="relative flex min-h-0 flex-1">
        {avecPanneau && panneauOuvert && (
          <nav ref={panneauFlottant} aria-label={t("sommaire")} className="absolute end-2 top-2 z-20 max-h-[70%] w-[min(20rem,calc(100%-1rem))] overflow-y-auto rounded-md border border-border bg-popover p-2 shadow-lg xl:hidden">
            {panneau}
          </nav>
        )}
        <div className="relative min-h-0 min-w-0 flex-1">
          {/* `PDFViewer` exige un conteneur positionné en absolu ; il y tient ses pages. */}
          <div ref={defile} className={cn("absolute inset-0 overflow-auto", pleinEcran ? "bg-neutral-800" : "bg-muted/50")}>
            <div ref={pagesRef} className="pdfViewer" />
          </div>
          {etat === "chargement" && <Loader2 className="absolute left-1/2 top-10 h-6 w-6 -translate-x-1/2 animate-spin text-muted-foreground" />}
          {etat === "erreur" && <p className="absolute inset-x-0 top-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>}
        </div>
        {/* À droite, comme la table d'un document (0.32.6). */}
        {avecPanneau && (
          <nav aria-label={t("sommaire")} className={cn("hidden w-64 flex-none overflow-y-auto border-s border-border px-2 py-4 xl:block", pleinEcran && "pt-14")}>
            {panneau}
          </nav>
        )}
      </div>
    </div>
  );
}

/**
 * **La page où l'on est, et celle où aller** — un clic sur `7 / 48` en fait un
 * champ : on tape une page, Entrée y mène ; Échap ou un clic ailleurs rend le
 * compteur.
 */
function AllerALaPage({ ici, total, onAller }: { ici: number; total: number; onAller: (page: number) => void }) {
  const t = useTranslations("lms");
  const [saisie, setSaisie] = useState<string | null>(null);
  if (saisie === null) {
    return (
      <button type="button" onClick={() => setSaisie(String(ici))} title={t("liseuse_aller_titre")} className="min-w-[4.5rem] rounded px-1.5 py-1 text-center text-xs tabular-nums hover:bg-muted hover:text-foreground">
        {t("liseuse_compteur", { n: ici, total })}
      </button>
    );
  }
  const aller = () => {
    const n = Number.parseInt(saisie, 10);
    if (Number.isFinite(n)) onAller(Math.max(1, Math.min(total, n)));
    setSaisie(null);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        aller();
      }}
      className="flex items-center gap-1 px-1 text-xs tabular-nums"
    >
      <input
        autoFocus
        type="number"
        inputMode="numeric"
        min={1}
        max={total}
        value={saisie}
        onChange={(e) => setSaisie(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => setSaisie(null)}
        onKeyDown={(e) => e.key === "Escape" && setSaisie(null)}
        aria-label={t("liseuse_aller_titre")}
        className="w-12 rounded border border-border bg-background px-1 py-0.5 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <span>/ {total}</span>
    </form>
  );
}
