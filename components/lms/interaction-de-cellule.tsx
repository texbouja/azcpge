"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Un contrôle, tel que la page d'exécution le décrit (`interaction.py`). */
export interface DescriptionDeControle {
  nom: string;
  genre: "curseur" | "curseur-liste" | "case" | "choix" | "texte";
  etiquette: string;
  defaut: unknown;
  /** `curseur-liste`, `choix` : les libellés, la valeur étant le rang. */
  valeurs?: string[];
  min?: number;
  max?: number;
  pas?: number;
}
export interface DescriptionDInteraction {
  id: string;
  controles: DescriptionDeControle[];
}

/** La description venue de Python, relue sans confiance ; `null` si elle ne tient pas. */
export function lireLaDescription(texte: string): DescriptionDInteraction | null {
  try {
    const d = JSON.parse(texte) as DescriptionDInteraction;
    if (typeof d?.id !== "string" || !Array.isArray(d.controles)) return null;
    const genres = ["curseur", "curseur-liste", "case", "choix", "texte"];
    if (!d.controles.every((c) => typeof c?.nom === "string" && genres.includes(c.genre))) return null;
    return d;
  } catch {
    return null;
  }
}

const nombre = (x: number) => (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6))));

/**
 * **Une interaction** (chantier 0.70.3) — les contrôles d'une fonction
 * `@interact`, dessinés ici depuis leur description, et ses sorties.
 * Un changement réexécute la fonction ; pendant une réexécution, seule la
 * dernière valeur attend son tour. Python relancé (■), l'interaction n'existe
 * plus : ses contrôles se figent jusqu'à ce que la cellule soit réexécutée.
 */
export function InteractionDeCellule({
  description,
  vivante,
  rejouer,
  children,
}: {
  description: DescriptionDInteraction;
  vivante: boolean;
  rejouer: (valeurs: Record<string, unknown>) => Promise<unknown>;
  children: ReactNode;
}) {
  const [valeurs, setValeurs] = useState<Record<string, unknown>>(() => Object.fromEntries(description.controles.map((c) => [c.nom, c.defaut])));
  const [occupee, setOccupee] = useState(false);
  const enCours = useRef(false);
  const enAttente = useRef<Record<string, unknown> | null>(null);

  const lancer = async (v: Record<string, unknown>) => {
    if (enCours.current) {
      enAttente.current = v;
      return;
    }
    enCours.current = true;
    setOccupee(true);
    let suivantes: Record<string, unknown> | null = v;
    while (suivantes) {
      enAttente.current = null;
      await rejouer(suivantes);
      suivantes = enAttente.current;
    }
    enCours.current = false;
    setOccupee(false);
  };

  const changer = (nom: string, valeur: unknown) => {
    const v = { ...valeurs, [nom]: valeur };
    setValeurs(v);
    void lancer(v);
  };

  return (
    <div className={cn("md-interaction space-y-2", occupee && "md-interaction-occupee")}>
      <div className="space-y-1.5" aria-disabled={!vivante}>
        {description.controles.map((c) => (
          <Controle key={c.nom} c={c} valeur={valeurs[c.nom]} desactive={!vivante} changer={(v) => changer(c.nom, v)} />
        ))}
      </div>
      <div className={cn("space-y-1 transition-opacity", occupee && "opacity-60")}>{children}</div>
    </div>
  );
}

function Controle({ c, valeur, desactive, changer }: { c: DescriptionDeControle; valeur: unknown; desactive: boolean; changer: (v: unknown) => void }) {
  const id = useId();
  const etiquette = (
    <label htmlFor={id} className="min-w-[3rem] shrink-0 font-mono text-xs text-muted-foreground">
      {c.etiquette}
    </label>
  );
  const ligne = "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm";

  if (c.genre === "curseur" || c.genre === "curseur-liste") {
    const liste = c.genre === "curseur-liste";
    const n = Number(valeur);
    const affiche = liste ? (c.valeurs?.[n] ?? "") : nombre(n);
    return (
      <div className={ligne}>
        {etiquette}
        <input
          id={id}
          type="range"
          disabled={desactive}
          min={liste ? 0 : c.min}
          max={liste ? Math.max(0, (c.valeurs?.length ?? 1) - 1) : c.max}
          step={liste ? 1 : c.pas}
          value={n}
          onChange={(e) => changer(Number(e.target.value))}
          className="min-w-[8rem] flex-1 accent-primary"
        />
        <output htmlFor={id} className="min-w-[3.5rem] font-mono text-xs tabular-nums">
          {affiche}
        </output>
      </div>
    );
  }
  if (c.genre === "case") {
    return (
      <div className={ligne}>
        {etiquette}
        <input id={id} type="checkbox" disabled={desactive} checked={valeur === true} onChange={(e) => changer(e.target.checked)} className="h-4 w-4 accent-primary" />
      </div>
    );
  }
  if (c.genre === "choix") {
    const valeurs = c.valeurs ?? [];
    const rang = Number(valeur);
    return (
      <div className={ligne}>
        {etiquette}
        {valeurs.length <= 5 ? (
          <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-1">
            {valeurs.map((v, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={i === rang}
                disabled={desactive}
                onClick={() => changer(i)}
                className={cn("rounded border px-2 py-0.5 text-xs", i === rang ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}
              >
                {v}
              </button>
            ))}
          </div>
        ) : (
          <select id={id} disabled={desactive} value={rang} onChange={(e) => changer(Number(e.target.value))} className="rounded border border-border bg-background px-2 py-1 text-sm">
            {valeurs.map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        )}
      </div>
    );
  }
  return (
    <div className={ligne}>
      {etiquette}
      <Champ id={id} defaut={valeur == null ? "" : String(valeur)} desactive={desactive} changer={changer} />
    </div>
  );
}

/** Un champ : la saisie part à Entrée, ou quand on le quitte. */
function Champ({ id, defaut, desactive, changer }: { id: string; defaut: string; desactive: boolean; changer: (v: unknown) => void }) {
  const [texte, setTexte] = useState(defaut);
  const envoye = useRef(defaut);
  const envoyer = () => {
    if (texte === envoye.current) return;
    envoye.current = texte;
    changer(texte);
  };
  return (
    <input
      id={id}
      value={texte}
      disabled={desactive}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={envoyer}
      onKeyDown={(e) => e.key === "Enter" && envoyer()}
      className="min-w-[8rem] flex-1 rounded border border-border bg-background px-2 py-1 font-mono text-sm"
    />
  );
}
