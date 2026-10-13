"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Bookmark, BookmarkCheck, ListTree, Loader2, Maximize, Minimize, X, ZoomIn, ZoomOut } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { sectionDeLaPage, sommaireDuPdf, type DocumentPdf, type EntreeDeSommaire } from "@/lib/lms/sommaire-pdf";
import "@/components/lms/editeur/editeur.css";

/**
 * **La liseuse PDF du LMS** (chantier 0.37) — le cadre de la visionneuse
 * (0.32.6) pour un PDF : les pages l'une sous l'autre, la page où l'on est,
 * *Marque-page*, *Plein écran* ; le panneau — à droite sur grand écran,
 * derrière son bouton sinon — porte le sommaire du PDF et les marque-pages
 * du lecteur, gardés en base (`/api/lms/marque-pages`).
 *
 * Une page ne se dessine qu'à l'approche de la vue, et s'efface en s'en
 * éloignant : un polycopié de deux cents pages ne pèse que ce qu'on lit.
 * pdf.js se charge à l'ouverture, comme dans *Fichiers*.
 */

/** Une page lisible : au-delà, la page grandit sans rien apporter. */
const LARGEUR_MAX = 900;
/** iOS limite la surface des canevas : une page reste sous 4 Mpx. */
const SURFACE_MAX = 4_000_000;
/**
 * **Le zoom** : 1, la page à la largeur du cadre ; au-delà, elle déborde et
 * défile. Au téléphone, où une page à la largeur de l'écran ne se lit pas, un
 * double toucher passe à 200 % et revient, deux doigts zooment librement.
 */
const ZOOMS = [1, 1.25, 1.5, 2, 3];
const ZOOM_MAX = 4;

type DocumentPdfJs = import("pdfjs-dist").PDFDocumentProxy;

export function LiseusePdf({ blob, document: cle, className }: { blob: Blob; /** `piece:<id>` : la clé des marque-pages. */ document: string; className?: string }) {
  const t = useTranslations("lms");
  const cadre = useRef<HTMLDivElement>(null);
  const defile = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<DocumentPdfJs | null>(null);
  const [tailles, setTailles] = useState<Array<{ largeur: number; hauteur: number }>>([]);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [ici, setIci] = useState(1);
  const [sommaire, setSommaire] = useState<EntreeDeSommaire[]>([]);
  const [marques, setMarques] = useState<number[]>([]);
  const [pleinEcran, setPleinEcran] = useState(false);
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const panneauFlottant = useRef<HTMLElement>(null);
  const choisiJusqua = useRef(0);
  const [zoom, setZoom] = useState(1);
  /** Le point à garder sous le doigt (ou au centre) quand le zoom change. */
  const ancre = useRef<{ rapport: number; x: number; y: number } | null>(null);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  // Le document : pdf.js à la demande, les dimensions de chaque page, le sommaire.
  useEffect(() => {
    let vivant = true;
    let tache: import("pdfjs-dist").PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        tache = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
        const d = await tache.promise;
        if (!vivant) return;
        const dims: Array<{ largeur: number; hauteur: number }> = [];
        for (let n = 1; n <= d.numPages; n++) {
          const vue = (await d.getPage(n)).getViewport({ scale: 1 });
          dims.push({ largeur: vue.width, hauteur: vue.height });
          if (!vivant) return;
        }
        setTailles(dims);
        setDoc(d);
        setEtat("pret");
        setSommaire(await sommaireDuPdf(d as unknown as DocumentPdf));
      } catch {
        if (vivant) setEtat("erreur");
      }
    })();
    return () => {
      vivant = false;
      void tache?.destroy().catch(() => undefined);
    };
  }, [blob]);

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

  // Une page se dessine à l'approche de la vue, s'efface en s'en éloignant.
  useEffect(() => {
    const zone = defile.current;
    const pages = pagesRef.current;
    if (!doc || !zone || !pages) return;
    const enCours = new Map<number, { cancel: () => void }>();
    // Un autre zoom : les pages se redessinent à leur nouvelle taille, nettes.
    pages.querySelectorAll("[data-page] canvas").forEach((c) => c.remove());
    const dessiner = async (hote: HTMLElement, n: number) => {
      if (hote.querySelector("canvas") || enCours.has(n)) return;
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let echelle = (hote.clientWidth / base.width) * dpr;
      const surface = base.width * echelle * base.height * echelle;
      if (surface > SURFACE_MAX) echelle *= Math.sqrt(SURFACE_MAX / surface);
      const vue = page.getViewport({ scale: echelle });
      const canevas = document.createElement("canvas");
      canevas.width = Math.floor(vue.width);
      canevas.height = Math.floor(vue.height);
      canevas.className = "block h-full w-full";
      const rendu = page.render({ canvas: canevas, viewport: vue });
      enCours.set(n, rendu);
      try {
        await rendu.promise;
        if (hote.isConnected && !hote.querySelector("canvas")) hote.appendChild(canevas);
      } catch {
        /* rendu annulé : la page est sortie de la vue */
      } finally {
        enCours.delete(n);
      }
    };
    const observateur = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) {
          const hote = e.target as HTMLElement;
          const n = Number(hote.dataset.page);
          if (e.isIntersecting) void dessiner(hote, n);
          else {
            enCours.get(n)?.cancel();
            hote.querySelector("canvas")?.remove();
          }
        }
      },
      { root: zone, rootMargin: "1200px 0px" }
    );
    pages.querySelectorAll<HTMLElement>("[data-page]").forEach((p) => observateur.observe(p));
    return () => {
      observateur.disconnect();
      enCours.forEach((r) => r.cancel());
    };
  }, [doc, tailles, zoom, pleinEcran]);

  /** Zoomer vers `cible`, en gardant sous `(x, y)` — relatifs à la zone — le même point du texte. */
  const zoomer = useCallback((cible: number, x?: number, y?: number) => {
    const zone = defile.current;
    if (!zone) return;
    const suivant = Math.max(1, Math.min(ZOOM_MAX, Math.round(cible * 100) / 100));
    if (suivant === zoomRef.current) return;
    ancre.current = { rapport: suivant / zoomRef.current, x: x ?? zone.clientWidth / 2, y: y ?? zone.clientHeight / 3 };
    setZoom(suivant);
  }, []);
  useLayoutEffect(() => {
    const zone = defile.current;
    const a = ancre.current;
    if (!zone || !a) return;
    ancre.current = null;
    zone.scrollLeft = (zone.scrollLeft + a.x) * a.rapport - a.x;
    zone.scrollTop = (zone.scrollTop + a.y) * a.rapport - a.y;
  }, [zoom]);

  // Au téléphone : un double toucher passe à 200 % et revient ; deux doigts zooment.
  useEffect(() => {
    const zone = defile.current;
    if (!zone) return;
    const ecart = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    // Pendant le pincement, la largeur suit les doigts sans redessiner ; le zoom se fixe au lâcher.
    let pincement: { depart: number; zoom: number; courant: number } | null = null;
    let pince = false;
    let dernier = { t: 0, x: 0, y: 0 };
    const relatif = (cx: number, cy: number) => {
      const c = zone.getBoundingClientRect();
      return [cx - c.left, cy - c.top] as const;
    };
    const debut = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pincement = { depart: ecart(e.touches[0], e.touches[1]) || 1, zoom: zoomRef.current, courant: zoomRef.current };
        pince = true;
      }
    };
    const mouvement = (e: TouchEvent) => {
      if (!pincement || e.touches.length !== 2) return;
      e.preventDefault();
      const [x, y] = relatif((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
      const cible = Math.max(1, Math.min(ZOOM_MAX, pincement.zoom * (ecart(e.touches[0], e.touches[1]) / pincement.depart)));
      const rapport = cible / pincement.courant;
      const pages = pagesRef.current;
      if (!pages || Math.abs(rapport - 1) < 0.01) return;
      pages.style.width = `${cible * 100}%`;
      if (!document.fullscreenElement) pages.style.maxWidth = `${LARGEUR_MAX * cible}px`;
      void zone.offsetWidth;
      zone.scrollLeft = (zone.scrollLeft + x) * rapport - x;
      zone.scrollTop = (zone.scrollTop + y) * rapport - y;
      pincement.courant = cible;
    };
    const fin = (e: TouchEvent) => {
      if (pincement && e.touches.length < 2) {
        const fixe = Math.round(pincement.courant * 100) / 100;
        pincement = null;
        // La largeur est déjà là : le zoom se fixe, les pages se redessinent nettes.
        if (fixe !== zoomRef.current) setZoom(fixe);
      }
      if (e.touches.length > 0) return;
      if (pince) {
        pince = false;
        return;
      }
      if (e.changedTouches.length !== 1) return;
      const doigt = e.changedTouches[0];
      const double = e.timeStamp - dernier.t < 300 && Math.abs(doigt.clientX - dernier.x) < 30 && Math.abs(doigt.clientY - dernier.y) < 30;
      if (!double) {
        dernier = { t: e.timeStamp, x: doigt.clientX, y: doigt.clientY };
        return;
      }
      dernier = { t: 0, x: 0, y: 0 };
      e.preventDefault();
      const [x, y] = relatif(doigt.clientX, doigt.clientY);
      zoomer(zoomRef.current > 1 ? 1 : 2, x, y);
    };
    zone.addEventListener("touchstart", debut, { passive: true });
    zone.addEventListener("touchmove", mouvement, { passive: false });
    zone.addEventListener("touchend", fin, { passive: false });
    return () => {
      zone.removeEventListener("touchstart", debut);
      zone.removeEventListener("touchmove", mouvement);
      zone.removeEventListener("touchend", fin);
    };
  }, [zoomer, etat]);

  // La page où l'on est : celle qui occupe le tiers haut de la zone.
  useEffect(() => {
    const zone = defile.current;
    if (!zone || !tailles.length) return;
    let attente = 0;
    const suivre = () => {
      cancelAnimationFrame(attente);
      attente = requestAnimationFrame(() => {
        if (performance.now() < choisiJusqua.current) return;
        const repere = zone.getBoundingClientRect().top + zone.clientHeight / 3;
        let courante = 1;
        for (const p of Array.from(pagesRef.current?.children ?? []) as HTMLElement[]) {
          if (p.getBoundingClientRect().top <= repere) courante = Number(p.dataset.page);
          else break;
        }
        setIci(courante);
      });
    };
    suivre();
    zone.addEventListener("scroll", suivre, { passive: true });
    return () => {
      cancelAnimationFrame(attente);
      zone.removeEventListener("scroll", suivre);
    };
  }, [tailles]);

  useEffect(() => {
    const suivre = () => setPleinEcran(document.fullscreenElement === cadre.current && !!cadre.current);
    document.addEventListener("fullscreenchange", suivre);
    return () => document.removeEventListener("fullscreenchange", suivre);
  }, []);

  // Le panneau flottant se referme d'un toucher au dehors, et à Échap (0.36).
  useEffect(() => {
    if (!panneauOuvert) return;
    const dehors = (e: Event) => {
      const cible = e.target as Element | null;
      if (panneauFlottant.current?.contains(cible) || cible?.closest?.("[data-bouton-panneau]")) return;
      setPanneauOuvert(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setPanneauOuvert(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("touchstart", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("touchstart", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [panneauOuvert]);

  const allerA = useCallback((page: number) => {
    setPanneauOuvert(false);
    setIci(page);
    choisiJusqua.current = performance.now() + 1200;
    pagesRef.current?.querySelector(`[data-page="${page}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, []);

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
  const total = tailles.length;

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
                  onClick={() => allerA(e.page)}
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

  const boutonMarque = (
    <button
      type="button"
      onClick={() => void basculerMarque()}
      aria-pressed={marquee}
      title={t(marquee ? "liseuse_demarquer" : "liseuse_marquer")}
      aria-label={t(marquee ? "liseuse_demarquer" : "liseuse_marquer")}
      className={cn("rounded p-1.5", marquee ? "text-primary" : "hover:bg-muted hover:text-foreground")}
    >
      {marquee ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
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
  const compteur = total > 0 && <AllerALaPage ici={ici} total={total} onAller={allerA} />;

  return (
    <div ref={cadre} tabIndex={-1} className={cn("md-visionneuse flex min-h-0 flex-col overflow-hidden bg-background outline-none", pleinEcran && "md-plein-ecran", className)}>
      {!pleinEcran && (
        <div className="flex flex-none items-center gap-1 border-b border-border bg-muted/40 px-1 py-1 text-muted-foreground">
          {compteur}
          {section && <span className="hidden min-w-0 truncate text-xs sm:inline">{section.titre}</span>}
          <div className="ms-auto flex items-center gap-1">
            {total > 0 && (
              <div className="flex items-center">
                <button type="button" onClick={() => zoomer(ZOOMS.filter((z) => z < zoom - 0.01).pop() ?? 1)} disabled={zoom <= 1} title={t("liseuse_zoom_moins")} aria-label={t("liseuse_zoom_moins")} className="rounded p-1.5 hover:bg-muted hover:text-foreground disabled:opacity-30">
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => zoomer(1)} title={t("liseuse_zoom_ajuster")} className="min-w-[3rem] rounded px-1 py-1 text-center text-xs tabular-nums hover:bg-muted hover:text-foreground">
                  {Math.round(zoom * 100)} %
                </button>
                <button type="button" onClick={() => zoomer(ZOOMS.find((z) => z > zoom + 0.01) ?? ZOOM_MAX)} disabled={zoom >= ZOOM_MAX} title={t("liseuse_zoom_plus")} aria-label={t("liseuse_zoom_plus")} className="rounded p-1.5 hover:bg-muted hover:text-foreground disabled:opacity-30">
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {total > 0 && boutonMarque}
            <button type="button" onClick={basculerPleinEcran} title={t("md_plein_ecran")} aria-label={t("md_plein_ecran")} className="rounded p-1.5 hover:bg-muted hover:text-foreground">
              <Maximize className="h-3.5 w-3.5" />
            </button>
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
          {total > 0 && (
            <div className="md-pager-flottant flex items-center gap-1 text-muted-foreground">
              {compteur}
              {boutonMarque}
            </div>
          )}
        </>
      )}

      <div className="relative flex min-h-0 flex-1">
        {avecPanneau && panneauOuvert && (
          <nav ref={panneauFlottant} aria-label={t("sommaire")} className="absolute end-2 top-2 z-20 max-h-[70%] w-[min(20rem,calc(100%-1rem))] overflow-y-auto rounded-md border border-border bg-popover p-2 shadow-lg xl:hidden">
            {panneau}
          </nav>
        )}
        {/* En plein écran, pas de marge : les pages à toute la largeur, un filet entre elles. */}
        <div ref={defile} className={cn("min-h-0 flex-1 overflow-auto", pleinEcran ? "bg-neutral-800" : "bg-muted/50 px-2 py-3 sm:px-4")} style={{ touchAction: "pan-x pan-y" }}>
          {etat === "chargement" ? (
            <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
          ) : etat === "erreur" ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>
          ) : (
            <div ref={pagesRef} className={cn("mx-auto", pleinEcran ? "space-y-1" : "space-y-3")} style={{ width: `${zoom * 100}%`, maxWidth: pleinEcran ? "none" : LARGEUR_MAX * zoom }}>
              {tailles.map((d, i) => (
                <div
                  key={i}
                  data-page={i + 1}
                  className={cn("relative w-full overflow-hidden bg-white", !pleinEcran && "rounded-sm shadow-sm")}
                  style={{ aspectRatio: `${d.largeur} / ${d.hauteur}` }}
                />
              ))}
            </div>
          )}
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
