"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, FileText, Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import { aDeplier, arbre, dossierDe, gesteDeLaTouche, lignesVisibles, RACINE_DU_FIL, type DocumentDuFil } from "@/lib/lms/arbre-des-documents";

export type { DocumentDuFil } from "@/lib/lms/arbre-des-documents";

/**
 * **Le fil d'Ariane de l'éditeur** (0.32.5, 0.32.9, 0.32.10) — celui d'un
 * onglet de VS Code : `Fichiers › Contenu › Cours › Suites.md`, et l'arbre
 * des documents derrière chaque étape. Un clic sur une étape ouvre le
 * dossier où elle se trouve — ses dossiers, à déplier, et ses documents ;
 * le document courant y est désigné. Le document porte un point tant qu'il
 * reste à enregistrer.
 *
 * L'arbre est celui de `lib/lms/arbre-des-documents.ts` ; ici, l'affichage
 * et le motif d'arbre de WAI-ARIA : une seule ligne atteignable par
 * tabulation, les flèches pour le reste.
 */
export function FilDAriane({
  documents,
  courant,
  modifie,
  onOuvrir,
}: {
  documents: readonly DocumentDuFil[];
  courant: string | null;
  modifie: boolean;
  onOuvrir: (id: string) => void;
}) {
  const racine = useMemo(() => arbre(documents), [documents]);
  const doc = documents.find((d) => d.id === courant) ?? null;
  const morceaux = doc?.chemin ? doc.chemin.split("/") : [];
  /** L'étape ouverte : le dossier dont l'arbre se montre, et l'étape sous laquelle il s'ancre. */
  const [liste, setListe] = useState<{ dossier: string; etape: number } | null>(null);
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());
  /** La ligne désignée au clavier — la seule que la tabulation atteint. */
  const [designee, setDesignee] = useState(0);
  const cadre = useRef<HTMLDivElement>(null);
  const arbreRef = useRef<HTMLUListElement>(null);
  const idDeLArbre = useId();

  const ancre = liste ? dossierDe(racine, liste.dossier) : null;
  const lignes = useMemo(() => (ancre ? lignesVisibles(ancre, ouverts) : []), [ancre, ouverts]);

  const listeOuverte = useRef(liste);
  listeOuverte.current = liste;
  const fermer = useCallback((rendreLaMain: boolean) => {
    const l = listeOuverte.current;
    setListe(null);
    if (l && rendreLaMain) cadre.current?.querySelector<HTMLButtonElement>(`[data-etape="${l.etape}"]`)?.focus();
  }, []);
  /** Un dossier replié peut emporter la ligne désignée : la dernière visible la remplace. */
  const atteignable = Math.min(designee, Math.max(0, lignes.length - 1));

  // Un dossier qui disparaît de la liste — un document retiré, renommé — ferme l'arbre plutôt que d'en montrer un autre.
  useEffect(() => {
    if (liste && !ancre) setListe(null);
  }, [liste, ancre]);

  useEffect(() => {
    if (!liste) return;
    const dehors = (e: PointerEvent) => !cadre.current?.contains(e.target as Node) && fermer(false);
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [liste, fermer]);

  // À l'ouverture, le document courant est désigné et amené à l'écran ; sinon la première ligne.
  const vientDOuvrir = useRef(false);
  useLayoutEffect(() => {
    if (!liste || !vientDOuvrir.current) return;
    vientDOuvrir.current = false;
    const i = Math.max(0, lignes.findIndex((l) => l.genre === "document" && l.id === courant));
    setDesignee(i);
    const ligne = arbreRef.current?.querySelector<HTMLElement>(`[data-ligne="${i}"]`);
    ligne?.scrollIntoView({ block: "nearest" });
    ligne?.focus({ preventScroll: true });
  }, [liste, lignes, courant]);

  const ouvrirLArbre = (dossier: string, etape: number) => {
    if (liste?.etape === etape) return setListe(null);
    setOuverts(aDeplier(doc?.chemin ?? "", dossier));
    vientDOuvrir.current = true;
    setListe({ dossier, etape });
  };

  const basculer = (chemin: string) =>
    setOuverts((o) => {
      const n = new Set(o);
      if (n.has(chemin)) n.delete(chemin);
      else n.add(chemin);
      return n;
    });

  const choisir = (id: string) => {
    fermer(false);
    if (id !== courant) onOuvrir(id);
  };

  const designer = (i: number) => {
    setDesignee(i);
    const ligne = arbreRef.current?.querySelector<HTMLElement>(`[data-ligne="${i}"]`);
    ligne?.focus({ preventScroll: true });
    ligne?.scrollIntoView({ block: "nearest" });
  };

  const touche = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      return fermer(e.key === "Escape");
    }
    const geste = gesteDeLaTouche(lignes, i, e.key);
    if (!geste) return;
    e.preventDefault();
    if (geste.genre === "aller") designer(geste.index);
    else if (geste.genre === "basculer") basculer(geste.chemin);
    else choisir(geste.id);
  };

  const etape = (libelle: string, index: number, dossier: string, icone?: React.ReactNode, fin = false) => (
    <span key={index} className="flex min-w-0 items-center">
      {index > 0 && <ChevronRight className="mx-0.5 h-3.5 w-3.5 flex-none text-muted-foreground" aria-hidden="true" />}
      <button
        type="button"
        data-etape={index}
        onClick={() => ouvrirLArbre(dossier, index)}
        onKeyDown={(e) => e.key === "Escape" && liste && fermer(true)}
        aria-haspopup="tree"
        aria-expanded={liste?.etape === index}
        aria-controls={liste?.etape === index ? idDeLArbre : undefined}
        title={libelle}
        className={cn(
          "flex min-w-0 items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-accent hover:text-accent-foreground",
          fin ? "text-foreground" : "text-muted-foreground",
          liste?.etape === index && "bg-accent text-accent-foreground",
        )}
      >
        {icone}
        <span className="truncate">{libelle}</span>
      </button>
    </span>
  );

  return (
    <div ref={cadre} className="relative min-w-0">
      <nav aria-label={RACINE_DU_FIL} className="flex min-w-0 items-center text-sm">
        {etape(RACINE_DU_FIL, 0, "")}
        {morceaux.map((m, i) => etape(m, i + 1, morceaux.slice(0, i).join("/")))}
        {doc && etape(doc.nom, morceaux.length + 1, doc.chemin, <FileText className="h-3.5 w-3.5 flex-none text-muted-foreground" aria-hidden="true" />, true)}
        {doc && modifie && <span className="ms-1 h-2 w-2 flex-none rounded-full bg-foreground/70" aria-hidden="true" />}
      </nav>
      {ancre && liste && (
        <ul
          ref={arbreRef}
          id={idDeLArbre}
          role="tree"
          aria-label={ancre.chemin ? ancre.chemin.split("/").at(-1) : RACINE_DU_FIL}
          className="absolute start-0 top-full z-30 mt-1 max-h-[60vh] w-[min(22rem,calc(100vw-2rem))] overflow-auto overscroll-contain rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
        >
          {lignes.length === 0 && <li className="px-2 py-1.5 text-muted-foreground">—</li>}
          {lignes.map((l, i) => {
            const estCourant = l.genre === "document" && l.id === courant;
            const surLeChemin = l.genre === "dossier" && !!doc && (doc.chemin === l.chemin || doc.chemin.startsWith(`${l.chemin}/`));
            const retrait = { paddingInlineStart: `calc(${0.5 + (l.niveau - 1) * 0.9}rem + ${l.genre === "document" ? "1.25rem" : "0rem"})` };
            return (
              <li key={l.cle} role="none">
                <button
                  type="button"
                  role="treeitem"
                  data-ligne={i}
                  tabIndex={i === atteignable ? 0 : -1}
                  aria-level={l.niveau}
                  aria-expanded={l.genre === "dossier" ? l.ouvert : undefined}
                  aria-selected={l.genre === "document" ? estCourant : undefined}
                  title={l.nom}
                  style={retrait}
                  onClick={() => {
                    setDesignee(i);
                    if (l.genre === "dossier") basculer(l.chemin);
                    else choisir(l.id);
                  }}
                  onKeyDown={(e) => touche(e, i)}
                  className={cn(
                    "flex w-full items-center gap-1.5 rounded py-1.5 pe-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 md:py-1",
                    estCourant ? "bg-primary/10 font-medium text-primary hover:bg-primary/15" : "hover:bg-accent hover:text-accent-foreground",
                    surLeChemin && "font-medium",
                  )}
                >
                  {l.genre === "dossier" ? (
                    <>
                      {l.ouvert ? <ChevronDown className="h-3.5 w-3.5 flex-none" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5 flex-none" aria-hidden="true" />}
                      <Folder className="h-3.5 w-3.5 flex-none text-muted-foreground" aria-hidden="true" />
                    </>
                  ) : (
                    <FileText className="h-3.5 w-3.5 flex-none text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className="truncate">{l.nom}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
