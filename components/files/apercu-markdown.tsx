"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { creerSource } from "@/lib/lms/source-de-texte";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";

/**
 * **L'aperçu d'un `.md` dans Files** (azcpge, 0.32.8) — la visionneuse des
 * éditeurs à la place du rendu Markdown de Bulwark : formules (KaTeX),
 * encadrés, en-tête YAML écarté, table des matières, *Présentation*, *Plein
 * écran*. Les types d'encadré du centre se lisent s'ils sont permis à qui
 * regarde ; sinon, les intégrés.
 */
export default function ApercuMarkdown({ texte }: { texte: string }) {
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  useEffect(() => {
    let vivant = true;
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok && vivant ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);
  const source = useMemo(() => creerSource(texte), [texte]);
  return <VisionneuseMarkdown source={source} encadres={encadres} lecture className="h-[85vh] w-full max-w-5xl rounded-lg border border-border" />;
}
