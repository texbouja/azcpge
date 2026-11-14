"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ListTree, ListVideo, Maximize, Minimize, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";
import { numeroterLesEncadres, rendreDiapositives, rendreParBlocs, type Bloc } from "@/lib/lms/rendu-markdown";
import { usePreambule } from "@/hooks/use-preambule";
import { useLiensDuTexte } from "@/hooks/use-liens-du-texte";
import { ListeDeTitres } from "@/components/lms/liste-de-titres";
import { CelluleDeCode } from "@/components/lms/cellule-de-code";
import { useConfig } from "@/hooks/use-config";
import { Execution, type Issue } from "@/lib/lms/execution";
import { ENCADRES_INTEGRES, feuilleDesEncadres, type TypeDEncadre } from "@/lib/lms/encadres";
import type { Cible } from "@/lib/lms/recherche-inverse";
import type { SourceDeTexte } from "@/lib/lms/source-de-texte";
import { cibleDansLeProjet, type PageDuProjet, type Projet } from "@/lib/lms/projet";
import { lancerLaVideo, preparerLesVideos } from "@/lib/medias/cadres-video";
import "katex/dist/katex.min.css";
import "@/components/lms/editeur/editeur.css";

/**
 * **La visionneuse** (0.32.1) — le rendu markdown-it + KaTeX d'un texte, à
 * chaque frappe, sous sa propre barre :
 *
 * - *Présentation* : une diapositive 16:9 à la fois, coupée au `---` ; un
 *   pager (‹ 2 / 5 ›, et les flèches du clavier) ; une diapositive trop
 *   longue défile ;
 * - *Plein écran* : le navigateur passe en plein écran sur le seul contenu
 *   de la visionneuse ; la barre s'efface, le pager flotte en bas ; Échap
 *   en sort.
 *
 * Le HTML vient de `rendreParBlocs` (`rendreDiapositives`), nettoyé.
 *
 * **La réactivité** (0.32.3, 0.32.4) : la visionneuse lit le texte à sa
 * source, **après une pause de frappe** et quand le navigateur a le temps —
 * une touche ne refait rien ici ; seuls les blocs changés se remplacent
 * (`poserLesBlocs`), et un bloc hors de la vue ne coûte rien au navigateur
 * (`content-visibility`) ; un encadré déplié **le reste** d'un rendu à
 * l'autre.
 */
const MEMOIRE_PRESENTATION = "azcpge.lms.editeur.presentation";
const PAUSE_DE_FRAPPE = 400;

const auRepos = (f: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(f, { timeout: 500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(f, 0);
  return () => window.clearTimeout(id);
};

/** Le texte de la source, une fois la frappe posée : tout de suite au départ, ensuite après la pause. */
function useTextePose(source: SourceDeTexte, ms: number): string {
  const [pose, setPose] = useState(() => source.lire());
  useEffect(() => {
    let minuteur: number | undefined;
    let annuler: (() => void) | undefined;
    const suivre = () => {
      window.clearTimeout(minuteur);
      annuler?.();
      minuteur = window.setTimeout(() => {
        annuler = auRepos(() => setPose(source.lire()));
      }, ms);
    };
    setPose(source.lire());
    const fin = source.abonner(suivre);
    return () => {
      fin();
      window.clearTimeout(minuteur);
      annuler?.();
    };
  }, [source, ms]);
  return pose;
}

/**
 * **Les blocs posés** : ceux de tête et de queue dont le rendu n'a pas
 * changé restent en place — leurs formules ne se recomposent ni ne se
 * remettent en page ; seuls ceux du milieu se remplacent. La clé est le
 * rendu, non la source : une image ou un type d'encadré arrivé après coup
 * change le rendu d'un bloc dont le texte n'a pas bougé.
 */
const sources = new WeakMap<Element, string>();
/** La source Markdown de chaque bloc posé : la recherche inverse la cherche dans le texte (0.35). */
const sourcesMarkdown = new WeakMap<Element, string>();
/** Le code d'une cellule (0.70.1), lu dans le bloc avant qu'elle n'y soit montée. */
const codesDesCellules = new WeakMap<Element, string>();
function poserLesBlocs(cible: HTMLElement, blocs: readonly Bloc[]) {
  const cle = (b: Bloc) => `${b.genre}\u0000${b.html}`;
  const anciens = Array.from(cible.children);
  let debut = 0;
  while (debut < anciens.length && debut < blocs.length && sources.get(anciens[debut]) === cle(blocs[debut])) debut++;
  let fin = 0;
  while (fin < anciens.length - debut && fin < blocs.length - debut && sources.get(anciens[anciens.length - 1 - fin]) === cle(blocs[blocs.length - 1 - fin])) fin++;
  const avant = anciens[anciens.length - fin] ?? null;
  for (const n of anciens.slice(debut, anciens.length - fin)) n.remove();
  for (const b of blocs.slice(debut, blocs.length - fin)) {
    const div = document.createElement("div");
    div.className = `md-bloc md-bloc-${b.genre}`;
    div.innerHTML = b.html;
    sources.set(div, cle(b));
    sourcesMarkdown.set(div, b.source);
    cible.insertBefore(div, avant);
  }
}

/**
 * **La cible d'un Ctrl+clic** (0.35) : le bloc cliqué, sa source, son rang
 * parmi les blocs de même source, et le début du texte cliqué — l'élément
 * de liste, la rangée, le paragraphe —, formules ôtées : il désigne la ligne
 * dans un bloc de plusieurs lignes.
 */
function cibleDuClic(corps: HTMLElement, cliquee: EventTarget | null): Cible | null {
  if (!(cliquee instanceof Element)) return null;
  const bloc = cliquee.closest(".md-bloc");
  if (!bloc || bloc.parentElement !== corps) return null;
  const source = sourcesMarkdown.get(bloc);
  if (source === undefined) return null;
  let rang = 0;
  for (let b = bloc.previousElementSibling; b; b = b.previousElementSibling) if (sourcesMarkdown.get(b) === source) rang++;
  const element = cliquee.closest("li, tr, p, h1, h2, h3, h4, h5, h6");
  let extrait: string | null = null;
  if (element && bloc.contains(element)) {
    const copie = element.cloneNode(true) as Element;
    copie.querySelectorAll(".katex, ul, ol").forEach((n) => n.remove());
    const mots = (copie.textContent ?? "").replace(/\s+/g, " ").trim().split(" ").slice(0, 4).join(" ");
    extrait = mots || null;
  }
  return { source, rang, extrait };
}

/**
 * **L'état des encadrés pliés, gardé d'un rendu à l'autre** : par type et par
 * rang dans le texte (le 2e `proof`). Le rendu remplace le HTML entier ; ce
 * que le lecteur a déplié ou replié se repose aussitôt, avant d'être peint.
 */
function useEncadresGardes(racine: React.RefObject<HTMLElement | null>, rendu: unknown) {
  const etats = useRef(new Map<string, boolean>());
  const cle = (d: HTMLDetailsElement, tous: HTMLDetailsElement[]) => {
    const nom = d.dataset.callout ?? "";
    return `${nom}#${tous.filter((x) => x.dataset.callout === nom).indexOf(d)}`;
  };
  useEffect(() => {
    const r = racine.current;
    if (!r) return;
    const suivre = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (!(d instanceof HTMLDetailsElement) || !d.classList.contains("callout")) return;
      etats.current.set(cle(d, Array.from(r.querySelectorAll<HTMLDetailsElement>("details.callout"))), d.open);
    };
    r.addEventListener("toggle", suivre, true);
    return () => r.removeEventListener("toggle", suivre, true);
  }, [racine]);
  useLayoutEffect(() => {
    const r = racine.current;
    if (!r || !etats.current.size) return;
    const tous = Array.from(r.querySelectorAll<HTMLDetailsElement>("details.callout"));
    for (const d of tous) {
      const voulu = etats.current.get(cle(d, tous));
      if (voulu !== undefined && d.open !== voulu) d.open = voulu;
    }
  }, [racine, rendu]);
}

/** Un projet, tel que la visionneuse le parcourt. */
export interface ProjetALire {
  arbre: Projet;
  /** Le chemin de la page lue, relatif au dossier de la racine ; vide pour la racine. */
  courante: string;
  /** Le nom du fichier racine, sans `.md` : `[[index]]` y ramène. */
  nomDeLaRacine?: string;
  /** Ouvre une page du projet ; `ancre`, le titre où aller. */
  ouvrir: (chemin: string, ancre?: string) => void;
  /** Le titre où aller dans la page qu'on vient d'ouvrir. */
  ancre?: string | null;
}

/** Les pages du projet, à plat, chacune avec sa profondeur : l'ordre de la table. */
function pagesAPlat(racine: PageDuProjet): Array<{ page: PageDuProjet; profondeur: number }> {
  const sortie: Array<{ page: PageDuProjet; profondeur: number }> = [];
  const descendre = (p: PageDuProjet, n: number) => {
    sortie.push({ page: p, profondeur: n });
    p.enfants.forEach((e) => descendre(e, n + 1));
  };
  descendre(racine, 0);
  return sortie;
}

export const VisionneuseMarkdown = memo(function VisionneuseMarkdown({
  source,
  images,
  liens,
  encadres,
  className,
  lecture = false,
  onRechercheInverse,
  avant,
  apres,
  apresRendu,
  projet,
}: {
  /** Le texte, lu à sa source (0.32.4) : la frappe ne repasse pas par ici. */
  source: SourceDeTexte;
  images?: ReadonlyMap<string, string>;
  /** Les fichiers joints, par nom : un lien vers l'un d'eux le télécharge (0.66). */
  liens?: ReadonlyMap<string, string>;
  /** Les types d'encadré du centre (0.32.2). */
  encadres?: readonly TypeDEncadre[];
  className?: string;
  /**
   * **La lecture d'un document publié** (0.32.6) : la mesure d'usage — 72
   * caractères —, et la table des matières, jusqu'aux `###` : colonne à
   * droite sur grand écran, bouton à droite de *Plein écran* sinon.
   */
  lecture?: boolean;
  /** **La recherche inverse** (0.35) : un Ctrl+clic (⌘+clic) sur un bloc dit d'où il vient. */
  onRechercheInverse?: (cible: Cible) => void;
  /** Ce qui se lit avant et après le texte, dans sa mesure et son défilement : l'en-tête et le fil d'un article (0.36). */
  avant?: ReactNode;
  apres?: ReactNode;
  /** Appelé après chaque pose des blocs, sur le corps rendu : les `#étiquettes` d'un article s'y font cliquables (0.36). */
  apresRendu?: (corps: HTMLElement) => void;
  /**
   * **Le projet en plusieurs pages** (0.32.15) dont ce texte est une page :
   * la table montre le projet entier — ses pages, et les titres de la page
   * lue dépliés dessous —, et `[[page]]` y navigue.
   */
  projet?: ProjetALire;
}) {
  const t = useTranslations("lms");
  const cadre = useRef<HTMLDivElement>(null);
  useLiensDuTexte(cadre);
  const [presentation, setPresentation] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  /** L'image qu'on a touchée, ouverte en grand (0.63.1). */
  const [agrandie, setAgrandie] = useState<{ src: string; alt: string } | null>(null);
  useEffect(() => {
    if (!agrandie) return;
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && setAgrandie(null);
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [agrandie]);
  const [page, setPage] = useState(0);
  /** La table des matières (0.32.6), lue dans le rendu ; le titre où l'on lit ; la table ouverte, sur petit écran. */
  const [titres, setTitres] = useState<Array<{ id: string; niveau: number; texte: string; html: string }>>([]);
  const [titreCourant, setTitreCourant] = useState<string | null>(null);
  const [tableOuverte, setTableOuverte] = useState(false);
  const defile = useRef<HTMLDivElement>(null);
  /** Après un clic dans la table, le titre choisi reste marqué le temps du défilement. */
  const choisiJusqua = useRef(0);

  useEffect(() => {
    try {
      setPresentation(localStorage.getItem(MEMOIRE_PRESENTATION) === "1");
    } catch {
      /* préférence de confort */
    }
    const suivre = () => setPleinEcran(document.fullscreenElement === cadre.current && !!cadre.current);
    document.addEventListener("fullscreenchange", suivre);
    return () => document.removeEventListener("fullscreenchange", suivre);
  }, []);

  const basculerPresentation = () => {
    setPresentation((p) => {
      try {
        localStorage.setItem(MEMOIRE_PRESENTATION, p ? "0" : "1");
      } catch {
        /* préférence de confort */
      }
      return !p;
    });
  };

  const basculerPleinEcran = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void cadre.current?.requestFullscreen().catch(() => undefined);
  };

  const rendu = useTextePose(source, PAUSE_DE_FRAPPE);
  const macros = usePreambule();
  const blocs = useMemo(() => (presentation ? null : rendreParBlocs(rendu, { images, liens, encadres, macros })), [rendu, images, liens, encadres, macros, presentation]);
  const diapositives = useMemo(() => (presentation ? rendreDiapositives(rendu, { images, liens, encadres, macros }) : []), [rendu, images, liens, encadres, macros, presentation]);
  const corps = useRef<HTMLDivElement>(null);
  const diapo = useRef<HTMLDivElement>(null);

  // **Les cellules de code** (0.70.1) : chaque ```python exec du rendu reçoit
  // sa cellule, montée par un portail dans son bloc. Le Python de la page
  // s'exécute hors du socle, une page d'exécution par visionneuse.
  const { pythonExecUrl } = useConfig();
  const [cellules, setCellules] = useState<HTMLElement[]>([]);
  const executionRef = useRef<Execution | null>(null);
  const execution = useCallback(() => (executionRef.current ??= new Execution(pythonExecUrl)), [pythonExecUrl]);
  useEffect(
    () => () => {
      executionRef.current?.fermer();
      executionRef.current = null;
    },
    [pythonExecUrl],
  );
  const lanceurs = useRef(new Map<HTMLElement, () => Promise<Issue>>());
  const enregistreurs = useRef(new WeakMap<HTMLElement, (lancer: () => Promise<Issue>) => () => void>());
  const enregistreurDe = (hote: HTMLElement) => {
    let f = enregistreurs.current.get(hote);
    if (!f) {
      f = (lancer) => {
        lanceurs.current.set(hote, lancer);
        return () => lanceurs.current.delete(hote);
      };
      enregistreurs.current.set(hote, f);
    }
    return f;
  };
  /** Toutes les cellules, dans l'ordre du texte ; on s'arrête à la première qui échoue, comme Jupyter. */
  const toutExecuter = async () => {
    for (const hote of cellules) {
      const lancer = lanceurs.current.get(hote);
      if (lancer && (await lancer()) !== "ok") break;
    }
  };
  const apresRenduRef = useRef(apresRendu);
  apresRenduRef.current = apresRendu;
  useLayoutEffect(() => {
    if (corps.current && blocs) {
      poserLesBlocs(corps.current, blocs);
      numeroterLesEncadres(corps.current, encadres ?? ENCADRES_INTEGRES);
      preparerLesVideos(corps.current, { lire: t("video_lire"), ouvrir: t("video_ouvrir") });
      if (pythonExecUrl) {
        const trouvees = Array.from(corps.current.querySelectorAll<HTMLElement>(".md-cellule"));
        for (const el of trouvees) {
          if (codesDesCellules.has(el)) continue;
          codesDesCellules.set(el, el.querySelector("code")?.textContent ?? "");
          el.replaceChildren();
          el.classList.add("md-cellule-montee");
        }
        setCellules((avant) => (avant.length === trouvees.length && avant.every((el, i) => el === trouvees[i]) ? avant : trouvees));
      }
      apresRenduRef.current?.(corps.current);
      if (projet) {
        // Les liens de page : vers une page du projet, ou marqués absents.
        for (const a of Array.from(corps.current.querySelectorAll<HTMLAnchorElement>("a.md-lien-page"))) {
          const cible = cibleDansLeProjet(projet.arbre, a.dataset.page ?? "", projet.courante, projet.nomDeLaRacine);
          if (cible === null && a.dataset.page) a.dataset.absente = "";
          else delete a.dataset.absente;
          // Sans libellé, le lien prend le titre de sa page, et non le nom de son fichier.
          const titre = cible === null ? null : projet.arbre.ordre.find((x) => x.chemin === cible)?.titre;
          if (titre && a.textContent === a.dataset.page) a.textContent = titre;
        }
      }
      if (lecture || projet) {
        // Les titres jusqu'à `###`, nommés dans l'ordre du texte : la table se lit dans le rendu.
        const lus = Array.from(corps.current.querySelectorAll<HTMLElement>("h1, h2, h3")).map((h, i) => {
          h.id = `md-titre-${i + 1}`;
          // Le titre tel qu'il est rendu, ses formules comprises (26 oct.) : son texte brut
          // mêlait le MathML de KaTeX et la source LaTeX. Sans ses identifiants ni ses liens.
          const copie = h.cloneNode(true) as HTMLElement;
          copie.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
          copie.querySelectorAll("a, button").forEach((e) => e.replaceWith(...Array.from(e.childNodes)));
          return { id: h.id, niveau: Number(h.tagName[1]), texte: h.textContent?.trim() ?? "", html: copie.innerHTML.trim() };
        });
        setTitres((avant) => (JSON.stringify(avant) === JSON.stringify(lus) ? avant : lus));
      }
    }
  }, [blocs, encadres, lecture, pythonExecUrl, t, projet]);

  // Le titre où l'on lit : le dernier passé sous le haut de la zone de lecture.
  useEffect(() => {
    const zone = defile.current;
    if (!(lecture || projet) || !zone || !titres.length) return;
    let attente = 0;
    const suivre = () => {
      cancelAnimationFrame(attente);
      attente = requestAnimationFrame(() => {
        if (performance.now() < choisiJusqua.current) return;
        const cadreZone = zone.getBoundingClientRect();
        // Tout en bas, la fin du texte ne monte plus jusqu'en haut : le dernier titre visible l'emporte.
        // Pas avant d'avoir défilé : la hauteur des blocs hors de la vue n'est qu'estimée, et un
        // texte à peine plus long que l'écran paraîtrait déjà au bout.
        const enBas = zone.scrollTop > 0 && zone.scrollTop + zone.clientHeight >= zone.scrollHeight - 2;
        const limite = enBas ? cadreZone.bottom - 24 : cadreZone.top + 24;
        let courant = titres[0].id;
        for (const t of titres) {
          const h = document.getElementById(t.id);
          if (h && h.getBoundingClientRect().top <= limite) courant = t.id;
        }
        setTitreCourant(courant);
      });
    };
    suivre();
    zone.addEventListener("scroll", suivre, { passive: true });
    return () => {
      cancelAnimationFrame(attente);
      zone.removeEventListener("scroll", suivre);
    };
  }, [lecture, projet, titres, presentation]);

  // Sur petit écran, la table ouverte se referme d'un clic ou d'un toucher au dehors, et à Échap :
  // en plein écran, elle couvrirait sinon les boutons du haut.
  const tableFlottante = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!tableOuverte) return;
    const dehors = (e: Event) => {
      const cible = e.target as Element | null;
      if (tableFlottante.current?.contains(cible) || cible?.closest?.("[data-bouton-sommaire]")) return;
      setTableOuverte(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setTableOuverte(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("touchstart", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("touchstart", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [tableOuverte]);

  const allerAuTitre = (id: string) => {
    setTableOuverte(false);
    setTitreCourant(id);
    choisiJusqua.current = performance.now() + 1200;
    document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  // **L'ancre d'une page qu'on vient d'ouvrir** (`[[page#Titre]]`) : le titre de ce nom, une fois la page rendue.
  const ancreServie = useRef<string | null>(null);
  useEffect(() => {
    const ancre = projet?.ancre;
    if (!ancre || ancreServie.current === `${projet.courante}#${ancre}` || !titres.length) return;
    const voulu = titres.find((x) => x.texte.toLowerCase() === ancre.toLowerCase());
    if (!voulu) return;
    ancreServie.current = `${projet.courante}#${ancre}`;
    allerAuTitre(voulu.id);
  }, [projet?.ancre, projet?.courante, titres]);

  const avecTable = !presentation && ((lecture && titres.length > 0) || !!projet);
  const entreesDuProjet = projet
    ? pagesAPlat(projet.arbre.racine).flatMap(({ page, profondeur }) => {
        const lue = page.chemin === projet.courante;
        const ligne = {
          cle: `page:${page.chemin}`,
          texte: page.titre || projet.nomDeLaRacine || "",
          niveau: profondeur,
          fort: true,
          actif: lue && (!titres.length || titreCourant === titres[0]?.id),
          absente: !page.trouvee,
          aller: () => (lue ? (defile.current?.scrollTo({ top: 0, behavior: "smooth" }), setTableOuverte(false)) : page.trouvee && (setTableOuverte(false), projet.ouvrir(page.chemin))),
        };
        if (!lue) return [ligne];
        // Sous la page lue, ses titres ; le premier `#` est celui de la page, que sa ligne dit déjà.
        const siens = titres.filter((x, i) => !(i === 0 && x.niveau === 1));
        return [ligne, ...siens.map((x) => ({ cle: x.id, texte: x.texte, html: x.html, niveau: profondeur + x.niveau, actif: x.id === titreCourant, aller: () => allerAuTitre(x.id) }))];
      })
    : null;
  const table = <ListeDeTitres entrees={entreesDuProjet ?? titres.map((x) => ({ cle: x.id, texte: x.texte, html: x.html, niveau: x.niveau, actif: x.id === titreCourant, aller: () => allerAuTitre(x.id) }))} />;
  const boutonDeTable = (flottant: boolean) =>
    avecTable && (
      <button
        type="button"
        onClick={() => setTableOuverte((o) => !o)}
        data-bouton-sommaire
        aria-expanded={tableOuverte}
        title={t("sommaire")}
        aria-label={t("sommaire")}
        className={cn("rounded p-1.5 xl:hidden", flottant ? "md-sommaire-flottant" : "hover:bg-muted hover:text-foreground", tableOuverte && !flottant && "bg-muted text-foreground")}
      >
        <ListTree className={flottant ? "h-4 w-4" : "h-3.5 w-3.5"} />
      </button>
    );
  useEncadresGardes(cadre, presentation ? diapositives : blocs);
  const feuille = useMemo(() => (encadres ? feuilleDesEncadres([...encadres]) : null), [encadres]);
  const total = diapositives.length;
  // La page reste dans les bornes quand le texte perd des diapositives.
  const ici = Math.min(page, Math.max(0, total - 1));
  useLayoutEffect(() => {
    if (diapo.current) {
      numeroterLesEncadres(diapo.current, encadres ?? ENCADRES_INTEGRES);
      preparerLesVideos(diapo.current, { lire: t("video_lire"), ouvrir: t("video_ouvrir") });
    }
  }, [diapositives, ici, encadres, t]);

  const aller = useCallback((pas: number) => setPage((p) => Math.max(0, Math.min(total - 1, Math.min(p, total - 1) + pas))), [total]);

  // Au clavier : ← → (et Page ↑ ↓, espace) d'une diapositive à l'autre, quand la visionneuse a la main.
  useEffect(() => {
    if (!presentation) return;
    const touche = (e: KeyboardEvent) => {
      const dedans = cadre.current?.contains(document.activeElement) || document.fullscreenElement === cadre.current;
      if (!dedans) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        aller(1);
      } else if (["ArrowLeft", "PageUp"].includes(e.key)) {
        e.preventDefault();
        aller(-1);
      } else if (e.key === "Home") setPage(0);
      else if (e.key === "End") setPage(total - 1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [presentation, aller, total]);

  const pager = presentation && total > 0 && (
    <div className={cn("flex items-center gap-1 text-xs tabular-nums", pleinEcran && "md-pager-flottant")}>
      <button type="button" onClick={() => aller(-1)} disabled={ici === 0} title={t("md_diapo_precedente")} aria-label={t("md_diapo_precedente")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[3.5rem] text-center">
        {ici + 1} / {total}
      </span>
      <button type="button" onClick={() => aller(1)} disabled={ici >= total - 1} title={t("md_diapo_suivante")} aria-label={t("md_diapo_suivante")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div ref={cadre} tabIndex={-1} className={cn("md-visionneuse flex min-h-0 flex-col overflow-hidden bg-background outline-none", pleinEcran && "md-plein-ecran", projet && "md-projet", className)}>
      {feuille && <style>{feuille}</style>}
      {!pleinEcran && (
        <div className="flex flex-none items-center gap-1 border-b border-border bg-muted/40 px-1 py-1 text-muted-foreground">
          {pager}
          <div className="ms-auto flex items-center gap-1">
            <button
              type="button"
              onClick={basculerPresentation}
              aria-pressed={presentation}
              title={t("editeur_presentation_titre")}
              className={cn("inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs", presentation ? "bg-primary text-primary-foreground" : "hover:bg-muted hover:text-foreground")}
            >
              <Presentation className="h-3.5 w-3.5" />
              {t("editeur_presentation")}
            </button>
            <button type="button" onClick={basculerPleinEcran} title={t("md_plein_ecran")} aria-label={t("md_plein_ecran")} className="rounded p-1.5 hover:bg-muted hover:text-foreground">
              <Maximize className="h-3.5 w-3.5" />
            </button>
            {cellules.length > 0 && !presentation && (
              <button type="button" onClick={() => void toutExecuter()} title={t("cellules_tout_executer")} aria-label={t("cellules_tout_executer")} className="rounded p-1.5 hover:bg-muted hover:text-foreground">
                <ListVideo className="h-3.5 w-3.5" />
              </button>
            )}
            {boutonDeTable(false)}
          </div>
        </div>
      )}
      {pleinEcran && (
        <button type="button" onClick={basculerPleinEcran} title={t("md_quitter_plein_ecran")} aria-label={t("md_quitter_plein_ecran")} className="md-sortie-plein-ecran rounded p-1.5">
          <Minimize className="h-4 w-4" />
        </button>
      )}
      {pleinEcran && boutonDeTable(true)}

      {presentation ? (
        <div className="md-scene min-h-0 flex-1">
          {total > 0 && (
            <section key={ici} className="md-diapo md-rendu">
              <div ref={diapo} className="md-diapo-corps" onClick={(e) => lancerLaVideo(e.target)} dangerouslySetInnerHTML={{ __html: diapositives[ici] }} />
              <span className="md-diapo-numero">{ici + 1}</span>
            </section>
          )}
          {pleinEcran && pager}
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1">
          {avecTable && tableOuverte && (
            <nav ref={tableFlottante} aria-label={t("sommaire")} className="absolute end-2 top-2 z-20 max-h-[70%] w-[min(20rem,calc(100%-1rem))] overflow-y-auto rounded-md border border-border bg-popover p-2 shadow-lg xl:hidden">
              {table}
            </nav>
          )}
          <div ref={defile} className={cn("min-h-0 flex-1 overflow-auto", pleinEcran ? "px-3 py-4 sm:px-[8vw] sm:py-[6vh]" : "px-3 py-3 sm:px-5 sm:py-4")}>
            {/* La mesure se compte dans la police du texte : l'en-tête et le fil s'y alignent. */}
            <div className={cn(lecture && "mx-auto max-w-[72ch] text-[15px]")}>
              {avant}
              <div
                ref={corps}
                className="md-rendu"
                onClick={(e) => {
                  // Une vidéo : son lecteur, au clic seulement (0.67).
                  if (lancerLaVideo(e.target)) return;
                  // Un lien de page (0.32.15) : la page du projet, à son titre s'il en nomme un.
                  const lienDePage = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a.md-lien-page") : null;
                  if (lienDePage && projet && !(e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    const cible = cibleDansLeProjet(projet.arbre, lienDePage.dataset.page ?? "", projet.courante, projet.nomDeLaRacine);
                    const ancre = lienDePage.dataset.ancre;
                    if (cible === projet.courante && ancre) {
                      const voulu = titres.find((x) => x.texte.toLowerCase() === ancre.toLowerCase());
                      if (voulu) allerAuTitre(voulu.id);
                    } else if (cible !== null) projet.ouvrir(cible, ancre);
                    return;
                  }
                  // Une image se touche : elle s'ouvre en grand.
                  if (e.target instanceof HTMLImageElement && e.target.classList.contains("md-image") && !(e.ctrlKey || e.metaKey)) {
                    setAgrandie({ src: e.target.src, alt: e.target.alt });
                    return;
                  }
                  if (!onRechercheInverse || !(e.ctrlKey || e.metaKey) || !corps.current) return;
                  const cible = cibleDuClic(corps.current, e.target);
                  if (!cible) return;
                  // Un Ctrl+clic sur un lien ne l'ouvre pas : il cherche.
                  e.preventDefault();
                  onRechercheInverse(cible);
                }}
              />
              {apres}
            </div>
          </div>
          {/* À droite (Sadik, 10 oct.) : la barre latérale de l'application tient la gauche. */}
          {avecTable && (
            <nav aria-label={t("sommaire")} className="hidden w-64 flex-none overflow-y-auto px-3 py-4 xl:block">
              {table}
            </nav>
          )}
        </div>
      )}
      {agrandie &&
        createPortal(
          <div className="md-agrandie" role="dialog" aria-modal="true" aria-label={agrandie.alt} onClick={() => setAgrandie(null)}>
            <img src={agrandie.src} alt={agrandie.alt} />
          </div>,
          document.body
        )}
      {!presentation && cellules.map((hote) => createPortal(<CelluleDeCode code={codesDesCellules.get(hote) ?? ""} execution={execution} enregistrer={enregistreurDe(hote)} />, hote))}
    </div>
  );
});
