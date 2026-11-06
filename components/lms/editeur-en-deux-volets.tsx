"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { creerSource } from "@/lib/lms/source-de-texte";

const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **L'éditeur et son aperçu, en deux volets** (7 nov. 2026) — dans les
 * fenêtres d'édition du Mur, comme dans celles des colles : le texte à
 * gauche, son rendu à droite sur un ordinateur ; *Texte* et *Aperçu* en
 * onglets sur un téléphone. Le plein écran ne garde que les deux volets, la
 * barre d'outils au-dessus des deux.
 *
 * L'éditeur ne lit `valeur` qu'à sa création (`cle` le recrée) ; l'aperçu
 * suit la frappe, après la pause de la visionneuse.
 */
export function EditeurEnDeuxVolets({
  valeur,
  onChange,
  cle,
  encadres,
  fichiers,
  images,
  className,
}: {
  valeur: string;
  onChange: (texte: string) => void;
  cle?: string | number;
  encadres?: readonly TypeDEncadre[];
  fichiers?: string[];
  images?: ReadonlyMap<string, string>;
  /** La hauteur des deux volets, hors plein écran. */
  className?: string;
}) {
  const t = useTranslations("lms");
  const [plein, setPlein] = useState(false);
  const [volet, setVolet] = useState<"texte" | "apercu">("texte");
  const [emplacement, setEmplacement] = useState<HTMLDivElement | null>(null);
  // Le texte vit hors de l'état React : une frappe ne refait pas l'écran, la
  // visionneuse s'abonne et rend après sa pause. Un autre texte posé (`cle`) en fait une neuve.
  const source = useMemo(() => creerSource(valeur), [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  const ecrire = (texte: string) => {
    onChange(texte);
    source.ecrire(texte);
  };

  return (
    <div className={cn("flex min-h-0 flex-col", plein ? "fixed inset-0 z-50 bg-background" : (className ?? "h-[65vh]"))}>
      {plein && <div ref={setEmplacement} className="flex-none" />}
      <div role="tablist" className={cn("inline-flex flex-none self-start rounded-md border border-border p-0.5 text-sm lg:hidden", plein ? "mx-2 mt-2" : "mb-2")}>
        {(["texte", "apercu"] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={volet === v} onClick={() => setVolet(v)} className={cn("rounded px-2.5 py-1", volet === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {t(v === "texte" ? "editeur_markdown" : "editeur_apercu")}
          </button>
        ))}
      </div>
      <div className={cn("grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-3 lg:grid-cols-2", plein && "p-2 lg:p-3")}>
        <div className={cn("flex min-h-0 min-w-0 flex-col", volet !== "texte" && "hidden lg:flex")}>
          <EditeurMarkdown
            key={cle}
            valeur={valeur}
            onChange={ecrire}
            encadres={encadres}
            fichiers={fichiers}
            pleineHauteur
            pleinEcran={plein}
            onPleinEcran={setPlein}
            barreDans={plein ? emplacement : null}
          />
        </div>
        <VisionneuseMarkdown source={source} encadres={encadres} images={images} className={cn("min-w-0 rounded-md border border-border", volet !== "apercu" && "hidden lg:flex")} />
      </div>
    </div>
  );
}
