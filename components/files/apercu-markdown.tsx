"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { creerSource } from "@/lib/lms/source-de-texte";
import { fichiersAppeles } from "@/lib/lms/fichiers-appeles";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";

/**
 * **L'aperçu d'un `.md` dans Files** (azcpge, 0.32.8, 0.32.9) — la
 * visionneuse des éditeurs à la place du rendu Markdown de Bulwark :
 * formules (KaTeX), encadrés, en-tête YAML écarté, table des matières,
 * *Présentation*, *Plein écran* ; et, comme l'éditeur, les images que le
 * texte appelle, prises dans son dossier (`voisins`). Les types d'encadré
 * du centre se lisent s'ils sont permis à qui regarde ; sinon, les intégrés.
 */
const IMAGE = /\.(png|jpe?g|gif|webp|svg)$/i;

export default function ApercuMarkdown({
  texte,
  voisins = [],
  lireUnVoisin,
}: {
  texte: string;
  /** Les fichiers du dossier du document. */
  voisins?: readonly string[];
  lireUnVoisin?: (nom: string) => Promise<Blob | null>;
}) {
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());
  const lire = useRef(lireUnVoisin);
  lire.current = lireUnVoisin;

  useEffect(() => {
    let vivant = true;
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  const appeles = useMemo(() => fichiersAppeles(texte, voisins).filter((n) => IMAGE.test(n)), [texte, voisins]);
  const cle = appeles.join("|");
  useEffect(() => {
    if (!lire.current || !appeles.length) return;
    let vivant = true;
    const urls: string[] = [];
    void (async () => {
      const lues = new Map<string, string>();
      for (const nom of appeles) {
        const blob = await lire.current?.(nom).catch(() => null);
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        lues.set(nom, url);
      }
      if (vivant) setImages(lues);
      else urls.forEach((u) => URL.revokeObjectURL(u));
    })();
    return () => {
      vivant = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // Une lecture par liste d'images appelées.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const source = useMemo(() => creerSource(texte), [texte]);
  return <VisionneuseMarkdown source={source} images={images} encadres={encadres} lecture className="h-[85vh] w-full max-w-5xl rounded-lg border border-border" />;
}
