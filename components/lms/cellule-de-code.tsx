"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { EditorView } from "@codemirror/view";
import { Play, RotateCcw, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Execution, Issue, Sortie } from "@/lib/lms/execution";
import { SortieDeCellule } from "@/components/lms/sortie-de-cellule";
import { InteractionDeCellule, lireLaDescription } from "@/components/lms/interaction-de-cellule";

/**
 * **Une cellule de code** (chantier 0.70.1) — le code d'un bloc
 * ```python exec, modifiable, et ce qu'il rend. ▶ (ou Maj+Entrée) l'exécute
 * hors du socle (`lib/lms/execution.ts`) ; ↺ rend le code du texte ; ■
 * interrompt, et le Python de la page repart de zéro. Rien ne s'enregistre.
 */
/** Les lignes d'un même flux se suivent dans un seul bloc, comme dans Jupyter. */
function ajouter(avant: Sortie[], s: Sortie): Sortie[] {
  const der = avant[avant.length - 1];
  if (der && der.genre === s.genre && der.zone === s.zone && (s.genre === "flux" || s.genre === "erreur-flux")) return [...avant.slice(0, -1), { ...der, texte: `${der.texte}\n${s.texte}` }];
  return [...avant, s];
}

export function CelluleDeCode({ code, execution, enregistrer }: { code: string; execution: () => Execution; enregistrer: (lancer: () => Promise<Issue>) => () => void }) {
  const t = useTranslations("lms");
  const hote = useRef<HTMLDivElement>(null);
  const vue = useRef<EditorView | null>(null);
  const [modifie, setModifie] = useState(false);
  const [numero, setNumero] = useState<number | "*" | null>(null);
  const [sorties, setSorties] = useState<Sortie[]>([]);
  const [issue, setIssue] = useState<Issue | null>(null);
  /** Les interactions que Python a perdues (■) : leurs contrôles se figent. */
  const [perdues, setPerdues] = useState<ReadonlySet<string>>(new Set());
  const lancerRef = useRef<() => Promise<Issue>>(async () => "interrompue");

  lancerRef.current = () => {
    const source = vue.current?.state.doc.toString() ?? code;
    setSorties([]);
    setIssue(null);
    setPerdues(new Set());
    setNumero("*");
    return execution()
      .executer(source, {
        surDebut: (n) => setNumero(n),
        surSortie: (s) => setSorties((avant) => ajouter(avant, s)),
      })
      .then((fin) => {
        setIssue(fin);
        if (fin === "interrompue") setNumero(null);
        return fin;
      });
  };

  useEffect(() => enregistrer(() => lancerRef.current()), [enregistrer]);

  /**
   * Une interaction, réexécutée : ses nouvelles sorties remplacent les
   * anciennes d'un coup, à la fin. Un échec sans sortie : Python ne la connaît
   * plus (relancé) — elle est perdue.
   */
  const rejouer = (id: string) => async (valeurs: Record<string, unknown>) => {
    let tampon: Sortie[] = [];
    const fin = await execution().interagir(id, valeurs, (s) => (tampon = ajouter(tampon, s)));
    if (fin !== "ok" && tampon.length === 0) setPerdues((avant) => new Set(avant).add(id));
    else setSorties((avant) => [...avant.filter((s) => s.zone !== id), ...tampon]);
    return fin;
  };

  useEffect(() => {
    let cree: EditorView | null = null;
    let vivant = true;
    let suivreLeTheme: MutationObserver | null = null;
    (async () => {
      const [{ EditorView, minimalSetup }, { python }, { keymap, lineNumbers }, { syntaxHighlighting, HighlightStyle }, { Compartment }, { tags }] = await Promise.all([
        import("codemirror"),
        import("@codemirror/lang-python"),
        import("@codemirror/view"),
        import("@codemirror/language"),
        import("@codemirror/state"),
        import("@lezer/highlight"),
      ]);
      // Des couleurs lisibles sur les deux fonds : variables CSS, que le thème sombre redéfinit (editeur.css).
      const surlignage = HighlightStyle.define([
        { tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: "var(--cm-py-mot-cle)" },
        { tag: [tags.string, tags.special(tags.string)], color: "var(--cm-py-chaine)" },
        { tag: [tags.number, tags.bool, tags.null], color: "var(--cm-py-nombre)" },
        { tag: tags.comment, color: "var(--cm-py-commentaire)", fontStyle: "italic" },
        { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.definition(tags.function(tags.variableName))], color: "var(--cm-py-fonction)" },
        { tag: [tags.className, tags.definition(tags.className)], color: "var(--cm-py-classe)" },
      ]);
      if (!vivant || !hote.current) return;
      // Le thème de la plateforme, clair ou sombre, comme l'éditeur (0.32.9).
      const sombre = new Compartment();
      const estSombre = () => document.documentElement.classList.contains("dark");
      cree = new EditorView({
        doc: code,
        parent: hote.current,
        extensions: [
          minimalSetup,
          lineNumbers(),
          python(),
          syntaxHighlighting(surlignage),
          keymap.of([{ key: "Shift-Enter", run: () => (void lancerRef.current(), true) }]),
          sombre.of(EditorView.darkTheme.of(estSombre())),
          EditorView.theme({
            "&": { fontSize: "13px" },
            ".cm-content": { caretColor: "var(--color-foreground)", fontFamily: "var(--font-mono)" },
            ".cm-gutters": { background: "transparent", border: "none" },
            ".cm-selectionLayer .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection": { background: "var(--color-selection)" },
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) setModifie(u.state.doc.toString() !== code);
          }),
        ],
      });
      const v = cree;
      vue.current = v;
      suivreLeTheme = new MutationObserver(() => v.dispatch({ effects: sombre.reconfigure(EditorView.darkTheme.of(estSombre())) }));
      suivreLeTheme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    })();
    return () => {
      vivant = false;
      suivreLeTheme?.disconnect();
      cree?.destroy();
      vue.current = null;
    };
  }, [code]);

  const retablir = () => {
    const v = vue.current;
    if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } });
  };

  const enCours = numero === "*";
  const bouton = "rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40";
  return (
    <div className="md-cellule-vive not-prose">
      <div className="flex items-center gap-1 border-b border-border px-1.5 py-1">
        <span className="min-w-8 font-mono text-xs tabular-nums text-muted-foreground">[{numero ?? " "}]</span>
        {enCours ? (
          <button type="button" onClick={() => execution().interrompre()} title={t("cellule_interrompre")} aria-label={t("cellule_interrompre")} className={bouton}>
            <Square className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button type="button" onClick={() => void lancerRef.current()} title={t("cellule_executer")} aria-label={t("cellule_executer")} className={cn(bouton, "text-primary")}>
            <Play className="h-3.5 w-3.5" />
          </button>
        )}
        {modifie && (
          <button type="button" onClick={retablir} title={t("cellule_retablir")} aria-label={t("cellule_retablir")} className={bouton}>
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div ref={hote} className="overflow-x-auto" />
      {(sorties.length > 0 || issue === "interrompue") && (
        <div className="space-y-1 border-t border-border px-2 py-1.5">
          {sorties.map((s, i) => {
            if (s.zone) return null;
            if (s.genre !== "interact") return <SortieDeCellule key={i} sortie={s} />;
            const d = lireLaDescription(s.texte);
            if (!d) return null;
            return (
              <InteractionDeCellule key={d.id} description={d} vivante={!perdues.has(d.id)} rejouer={rejouer(d.id)}>
                {sorties.map((z, j) => (z.zone === d.id ? <SortieDeCellule key={j} sortie={z} /> : null))}
              </InteractionDeCellule>
            );
          })}
          {issue === "interrompue" && <p className="font-mono text-xs text-muted-foreground">{t("cellule_interrompue")}</p>}
        </div>
      )}
    </div>
  );
}
