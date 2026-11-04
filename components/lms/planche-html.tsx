"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { imageBlobUrl } from "@/lib/file-preview";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";
import { numeroterLesEncadres, rendreMarkdown } from "@/lib/lms/rendu-markdown";
import { ENCADRES_INTEGRES, feuilleDesEncadres, type TypeDEncadre } from "@/lib/lms/encadres";
import { pagesCitees } from "@/lib/sis/inclusions";
import { pagesEnImages } from "@/lib/lms/pages-pdf-ecran";
import { usePreambule } from "@/hooks/use-preambule";
import { useLiensDuTexte } from "@/hooks/use-liens-du-texte";
import "katex/dist/katex.min.css";
import "@/components/lms/editeur/editeur.css";

/**
 * **Une planche, rendue pour l'écran** (chantier 0.19) — à la place de
 * l'image que Typst composait : le rendu HTML des éditeurs (formules,
 * encadrés, images), replié à la largeur de qui la montre. *Planche* et
 * *Évaluer* le partagent ; le papier (PDF, rapports) reste à Typst.
 *
 * En tête, l'élève et le programme de la semaine (Sadik, 11 oct.) — le reste
 * de l'en-tête du PDF est déjà en haut de l'écran.
 *
 * **Les inclusions** (`![[figure.png]]`, `![[sujet.pdf#2]]`) se lisent au
 * dépôt de la séance, par le client JMAP de qui regarde, et seulement celles
 * que le texte appelle : une image à son adresse, un PDF page à page, dessiné
 * ici par pdf.js. Un fichier lu le reste tant que la planche est ouverte.
 */
export interface DepotLisible {
  id: string;
  nom: string;
  type: string;
  blobId: string | null;
}

export interface PlancheHtmlProps {
  /** Le Markdown de la planche, inclusions comprises. */
  texte: string;
  eleve?: string | null;
  /** Les notions de la semaine, une ligne. */
  programme?: string | null;
  depots: DepotLisible[];
  /** Le compte où vit le dépôt (`lms`). */
  compte: string | null;
  className?: string;
  /** Des images déjà adressées, par nom (0.66) : celles d'une annonce du Mur, servies par le socle. */
  images?: ReadonlyMap<string, string>;
}

/** Les types d'encadré du centre, lus une fois par page. */
let encadresDuCentre: Promise<TypeDEncadre[]> | null = null;
/** **La couleur des encadrés, pour toute la page** : une feuille dans `<head>`, que chaque rendu `.md-rendu` reçoit. */
function poserLaFeuille(types: TypeDEncadre[]): TypeDEncadre[] {
  if (typeof document === "undefined") return types;
  let feuille = document.getElementById("encadres-du-centre");
  if (!feuille) {
    feuille = document.createElement("style");
    feuille.id = "encadres-du-centre";
    document.head.appendChild(feuille);
  }
  feuille.textContent = feuilleDesEncadres(types);
  return types;
}

export function lireLesEncadres(): Promise<TypeDEncadre[]> {
  encadresDuCentre ??= apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
    .then(async (r) => poserLaFeuille(r.ok ? ((await r.json()) as { types: TypeDEncadre[] }).types : [...ENCADRES_INTEGRES]))
    .catch(() => {
      encadresDuCentre = null;
      return poserLaFeuille([...ENCADRES_INTEGRES]);
    });
  return encadresDuCentre;
}

const estPdf = (d: DepotLisible) => d.type === "application/pdf" || /\.pdf$/i.test(d.nom);

/** Les fichiers que le texte appelle, lus au dépôt : `images` et `pages`, à identité stable. */
function useInclusions(texte: string, depots: DepotLisible[], compte: string | null) {
  const client = useAuthStore((s) => s.client);
  const lus = useRef(new Map<string, { image?: string; pages?: string[] } | "en_cours" | "echec">());
  const [version, setVersion] = useState(0);

  // Un fichier se lit une fois par jeu de pages citées : elles se recadrent (0.22.13).
  const appeles = useMemo(() => {
    const cites = pagesCitees(texte, new Set(depots.map((d) => d.nom)));
    return depots.flatMap((d) => {
      if (!cites.has(d.nom) || !d.blobId) return [];
      // Cité entier : toutes ses pages se recadrent, comme chez l'élève.
      const pages = cites.get(d.nom) ?? null;
      return [{ d, cle: `${d.id}|${pages ? [...pages].sort((a, b) => a - b).join(",") : "toutes"}`, recadrer: pages ? new Set(pages) : ("toutes" as const) }];
    });
  }, [texte, depots]);
  const cleDe = useMemo(() => new Map(appeles.map((a) => [a.d.id, a.cle])), [appeles]);

  useEffect(() => {
    if (!client || !compte) return;
    for (const { d, cle, recadrer } of appeles) {
      if (lus.current.has(cle)) continue;
      lus.current.set(cle, "en_cours");
      void (async () => {
        try {
          const blob = await client.fetchBlob(d.blobId!, d.nom, d.type, compte);
          lus.current.set(cle, estPdf(d) ? { pages: await pagesEnImages(blob, recadrer) } : { image: await imageBlobUrl(blob, d.type ?? undefined) });
        } catch {
          lus.current.set(cle, "echec");
        }
        setVersion((v) => v + 1);
      })();
    }
  }, [appeles, client, compte]);

  // Les adresses d'objet se libèrent quand la planche se ferme.
  useEffect(() => {
    const tous = lus.current;
    return () => {
      for (const l of tous.values()) {
        if (typeof l !== "object") continue;
        if (l.image) URL.revokeObjectURL(l.image);
        l.pages?.forEach((u) => URL.revokeObjectURL(u));
      }
    };
  }, []);

  return useMemo(() => {
    void version;
    const images = new Map<string, string>();
    const pages = new Map<string, string[]>();
    for (const d of depots) {
      const l = lus.current.get(cleDe.get(d.id) ?? "");
      if (typeof l !== "object") continue;
      if (l.image) images.set(d.nom, l.image);
      if (l.pages) pages.set(d.nom, l.pages);
    }
    return { images, pages };
  }, [depots, cleDe, version]);
}

export function PlancheHtml({ texte, eleve, programme, depots, compte, className, images: donnees }: PlancheHtmlProps) {
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  useEffect(() => {
    let vivant = true;
    void lireLesEncadres().then((t) => vivant && setEncadres(t));
    return () => {
      vivant = false;
    };
  }, []);

  const inclusions = useInclusions(texte, depots, compte);
  const pages = inclusions.pages;
  const images = useMemo(() => (donnees ? new Map([...inclusions.images, ...donnees]) : inclusions.images), [inclusions.images, donnees]);
  const macros = usePreambule();
  const html = useMemo(() => rendreMarkdown(texte, { images, pages, encadres, macros }), [texte, images, pages, encadres, macros]);

  const corps = useRef<HTMLDivElement>(null);
  useLiensDuTexte(corps);
  useLayoutEffect(() => {
    if (corps.current) numeroterLesEncadres(corps.current, encadres ?? ENCADRES_INTEGRES);
  }, [html, encadres]);

  return (
    <article className={cn("rounded-md bg-background", className)}>
      {(eleve || programme) && (
        <header className="mb-3 border-b border-border pb-2">
          {eleve && <h3 className="text-base font-semibold">{eleve}</h3>}
          {programme && <p className="text-sm text-muted-foreground">{programme}</p>}
        </header>
      )}
      <div ref={corps} className="md-rendu" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
