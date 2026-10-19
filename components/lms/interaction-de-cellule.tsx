"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play } from "lucide-react";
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
 *
 * **L'animation** (0.70.3, lot 5) : ▶ près d'un curseur le fait avancer d'un
 * cran à chaque sortie rendue, en boucle — une famille de courbes qui suit son
 * paramètre. Un curseur à la fois ; les autres contrôles restent à la main.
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
  // La vérité des valeurs : l'animation et la main les changent toutes deux.
  const valeursRef = useRef(valeurs);
  const [occupee, setOccupee] = useState(false);
  const enCours = useRef(false);
  const enAttente = useRef<Record<string, unknown> | null>(null);
  const vidange = useRef<Promise<void>>(Promise.resolve());

  /** Réexécute ; la promesse se tient quand la file est vide — la dernière valeur rendue. */
  const lancer = (v: Record<string, unknown>): Promise<void> => {
    if (enCours.current) {
      enAttente.current = v;
      return vidange.current;
    }
    enCours.current = true;
    setOccupee(true);
    vidange.current = (async () => {
      let suivantes: Record<string, unknown> | null = v;
      while (suivantes) {
        enAttente.current = null;
        await rejouer(suivantes);
        suivantes = enAttente.current;
      }
      enCours.current = false;
      setOccupee(false);
    })();
    return vidange.current;
  };

  const poser = (nom: string, valeur: unknown) => {
    const v = { ...valeursRef.current, [nom]: valeur };
    valeursRef.current = v;
    setValeurs(v);
    return v;
  };
  const changer = (nom: string, valeur: unknown) => void lancer(poser(nom, valeur));

  // L'animation : le curseur qui avance, s'il y en a un.
  const [anime, setAnime] = useState<string | null>(null);
  const animeRef = useRef<string | null>(null);
  useEffect(() => () => void (animeRef.current = null), []);
  useEffect(() => {
    if (!vivante) {
      animeRef.current = null;
      setAnime(null);
    }
  }, [vivante]);
  const animer = async (c: DescriptionDeControle) => {
    if (animeRef.current === c.nom) {
      animeRef.current = null;
      setAnime(null);
      return;
    }
    animeRef.current = c.nom;
    setAnime(c.nom);
    while (animeRef.current === c.nom) {
      await lancer(poser(c.nom, suivante(c, valeursRef.current[c.nom])));
      // Un souffle entre deux images : la page reste à la main.
      await new Promise((r) => setTimeout(r, 30));
    }
  };

  return (
    <div className={cn("md-interaction space-y-2", occupee && "md-interaction-occupee")}>
      <div className="space-y-1.5" aria-disabled={!vivante}>
        {description.controles.map((c) => (
          <Controle key={c.nom} c={c} valeur={valeurs[c.nom]} desactive={!vivante} changer={(v) => changer(c.nom, v)} anime={anime === c.nom} animer={() => void animer(c)} />
        ))}
      </div>
      {/* En animation, la sortie ne se grise pas à chaque image : elle clignoterait. */}
      <div className={cn("space-y-1 transition-opacity", occupee && !anime && "opacity-60")}>{children}</div>
    </div>
  );
}

/** Le cran suivant d'un curseur, en boucle. Pur. */
export function suivante(c: DescriptionDeControle, valeur: unknown): number {
  const v = Number(valeur);
  if (c.genre === "curseur-liste") return (v + 1) % Math.max(1, c.valeurs?.length ?? 1);
  const min = c.min ?? 0;
  const max = c.max ?? 1;
  const pas = c.pas && c.pas > 0 ? c.pas : (max - min) / 100;
  // Au bout, on repart ; sinon on avance, le maximum compris.
  return v >= max - pas / 1000 ? min : Math.min(v + pas, max);
}

function Controle({
  c,
  valeur,
  desactive,
  changer,
  anime,
  animer,
}: {
  c: DescriptionDeControle;
  valeur: unknown;
  desactive: boolean;
  changer: (v: unknown) => void;
  anime: boolean;
  animer: () => void;
}) {
  const t = useTranslations("lms");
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
        <button
          type="button"
          disabled={desactive}
          onClick={animer}
          aria-pressed={anime}
          title={t(anime ? "interaction_arreter" : "interaction_animer")}
          aria-label={t(anime ? "interaction_arreter" : "interaction_animer")}
          className={cn("rounded p-1 hover:bg-muted disabled:opacity-40", anime ? "text-primary" : "text-muted-foreground")}
        >
          {anime ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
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
