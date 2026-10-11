"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, FileText, Folder } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * **Le fil d'Ariane de l'éditeur** (0.32.5, 0.32.9) — celui d'un onglet de
 * VS Code : `Fichiers › Contenu › Cours › Suites.md` — tout ce que *Files*
 * montre, les partages sous `Partagés`. Un clic sur une étape ouvre ce que contient
 * le dossier où elle se trouve — ses dossiers, à déplier, et ses documents ;
 * l'étape courante y est marquée. Le document porte un point tant qu'il
 * reste à enregistrer.
 */
export interface DocumentDuFil {
  id: string;
  nom: string;
  /** Le dossier depuis la racine de *Fichiers* : `Contenu/Cours`, `Partagés/lms/…`. */
  chemin: string;
}

interface Dossier {
  nom: string;
  chemin: string;
  dossiers: Dossier[];
  documents: DocumentDuFil[];
}

const RACINE = "Fichiers";

function arbre(documents: readonly DocumentDuFil[]): Dossier {
  const racine: Dossier = { nom: RACINE, chemin: "", dossiers: [], documents: [] };
  for (const d of documents) {
    let ici = racine;
    for (const morceau of d.chemin ? d.chemin.split("/") : []) {
      const chemin = ici.chemin ? `${ici.chemin}/${morceau}` : morceau;
      let suivant = ici.dossiers.find((x) => x.nom === morceau);
      if (!suivant) ici.dossiers.push((suivant = { nom: morceau, chemin, dossiers: [], documents: [] }));
      ici = suivant;
    }
    ici.documents.push(d);
  }
  const trier = (x: Dossier) => {
    x.dossiers.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    x.documents.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    x.dossiers.forEach(trier);
  };
  trier(racine);
  return racine;
}

function trouver(racine: Dossier, chemin: string): Dossier {
  let ici = racine;
  for (const morceau of chemin ? chemin.split("/") : []) ici = ici.dossiers.find((x) => x.nom === morceau) ?? ici;
  return ici;
}

const parentDe = (chemin: string) => (chemin.includes("/") ? chemin.slice(0, chemin.lastIndexOf("/")) : "");

function Branche({
  dossier,
  profondeur,
  ouverts,
  basculer,
  courant,
  cheminCourant,
  onOuvrir,
}: {
  dossier: Dossier;
  profondeur: number;
  ouverts: ReadonlySet<string>;
  basculer: (chemin: string) => void;
  courant: string | null;
  cheminCourant: string;
  onOuvrir: (id: string) => void;
}) {
  const retrait = { paddingInlineStart: `${0.5 + profondeur * 0.9}rem` };
  return (
    <>
      {dossier.dossiers.map((d) => {
        const ouvert = ouverts.has(d.chemin);
        return (
          <li key={`d:${d.chemin}`}>
            <button
              type="button"
              onClick={() => basculer(d.chemin)}
              style={retrait}
              className={cn("flex w-full items-center gap-1.5 rounded py-1 pe-2 text-start hover:bg-muted", cheminCourant === d.chemin && "font-medium")}
            >
              {ouvert ? <ChevronDown className="h-3.5 w-3.5 flex-none" /> : <ChevronRight className="h-3.5 w-3.5 flex-none" />}
              <Folder className="h-3.5 w-3.5 flex-none text-muted-foreground" />
              <span className="truncate">{d.nom}</span>
            </button>
            {ouvert && (
              <ul>
                <Branche dossier={d} profondeur={profondeur + 1} ouverts={ouverts} basculer={basculer} courant={courant} cheminCourant={cheminCourant} onOuvrir={onOuvrir} />
              </ul>
            )}
          </li>
        );
      })}
      {dossier.documents.map((d) => (
        <li key={d.id}>
          <button
            type="button"
            onClick={() => onOuvrir(d.id)}
            style={{ paddingInlineStart: `calc(${retrait.paddingInlineStart} + 1.25rem)` }}
            className={cn("flex w-full items-center gap-1.5 rounded py-1 pe-2 text-start hover:bg-muted", d.id === courant && "bg-primary/10 text-primary")}
          >
            <FileText className="h-3.5 w-3.5 flex-none text-muted-foreground" />
            <span className="truncate">{d.nom}</span>
          </button>
        </li>
      ))}
    </>
  );
}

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
  /** L'étape ouverte : le chemin du dossier dont la liste se montre, et l'étape sous laquelle elle s'ancre. */
  const [liste, setListe] = useState<{ dossier: string; etape: number } | null>(null);
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());
  const cadre = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!liste) return;
    const dehors = (e: MouseEvent) => !cadre.current?.contains(e.target as Node) && setListe(null);
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setListe(null);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", touche);
    };
  }, [liste]);

  // Une étape ouvre le dossier qui la contient ; les dossiers du chemin courant y sont dépliés.
  const ouvrirLaListe = (dossier: string, etape: number) => {
    if (liste?.etape === etape) return setListe(null);
    const deplies = new Set<string>();
    let c = doc?.chemin ?? "";
    while (c && c !== dossier) {
      deplies.add(c);
      c = parentDe(c);
    }
    setOuverts(deplies);
    setListe({ dossier, etape });
  };

  const etape = (libelle: string, index: number, dossier: string, icone?: React.ReactNode, fin = false) => (
    <span key={index} className="flex min-w-0 items-center">
      {index > 0 && <ChevronRight className="mx-0.5 h-3.5 w-3.5 flex-none text-muted-foreground" />}
      <button
        type="button"
        onClick={() => ouvrirLaListe(dossier, index)}
        aria-expanded={liste?.etape === index}
        className={cn("flex min-w-0 items-center gap-1 rounded px-1 py-0.5 hover:bg-muted", fin ? "text-foreground" : "text-muted-foreground", liste?.etape === index && "bg-muted")}
      >
        {icone}
        <span className="truncate">{libelle}</span>
      </button>
    </span>
  );

  const ancre = liste ? trouver(racine, liste.dossier) : null;

  return (
    <div ref={cadre} className="relative min-w-0">
      <nav aria-label={RACINE} className="flex min-w-0 items-center text-sm">
        {etape(RACINE, 0, "")}
        {morceaux.map((m, i) => etape(m, i + 1, morceaux.slice(0, i).join("/")))}
        {doc &&
          etape(
            doc.nom,
            morceaux.length + 1,
            doc.chemin,
            <FileText className="h-3.5 w-3.5 flex-none text-muted-foreground" />,
            true,
          )}
        {doc && modifie && <span className="ms-1 h-2 w-2 flex-none rounded-full bg-foreground/70" aria-hidden="true" />}
      </nav>
      {ancre && liste && (
        <ul className="absolute start-0 top-full z-30 mt-1 max-h-[60vh] w-[min(22rem,calc(100vw-2rem))] overflow-auto rounded-md border border-border bg-popover p-1 text-sm shadow-lg">
          <Branche
            dossier={ancre}
            profondeur={0}
            ouverts={ouverts}
            basculer={(c) =>
              setOuverts((o) => {
                const n = new Set(o);
                if (n.has(c)) n.delete(c);
                else n.add(c);
                return n;
              })
            }
            courant={courant}
            cheminCourant={doc?.chemin ?? ""}
            onOuvrir={(id) => {
              setListe(null);
              if (id !== courant) onOuvrir(id);
            }}
          />
        </ul>
      )}
    </div>
  );
}
