"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { EditorView } from "@codemirror/view";
import {
  Bold,
  Code,
  ImagePlus,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Redo2,
  Replace,
  Search,
  SeparatorHorizontal,
  SquareCode,
  Strikethrough,
  MessageSquareQuote,
  Table,
  Undo2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ENCADRES_INTEGRES, TYPES_D_OBSIDIAN, type TypeDEncadre } from "@/lib/lms/encadres";
import * as geste from "@/components/lms/editeur/commandes";
import "@/components/lms/editeur/editeur.css";

/**
 * **L'éditeur de texte pur** de la planche en Markdown (0.22, lot 6) et des
 * éditeurs (0.32) — CodeMirror 6, chargé à l'ouverture de cet écran
 * seulement : le texte reste tel qu'on l'écrit, formules `$…$` comprises.
 *
 * **`[[` propose les fichiers du dépôt de la séance** (0.22.9) — ou du
 * dossier du document (0.32) : le choix écrit `![[nom]]` à la place de ce
 * qui était tapé. **Et les planches de la banque** (0.30) : le choix écrit
 * le lien, puis le remplace par le texte copié dès que `inclure` le rend.
 *
 * **0.32.1** : une barre d'outils, la coloration du Markdown et des
 * formules, rechercher / remplacer à la manière de VS Code, la pleine
 * hauteur.
 */
interface Vue {
  dispatch: (t: unknown) => void;
  state: { sliceDoc: (a: number, b: number) => string; doc: { toString: () => string } };
}

/**
 * Mémoïsé (0.32.3) : la frappe met à jour le parent à chaque touche, et CodeMirror
 * tient son texte lui-même — rien à refaire ici tant que ses propriétés ne changent pas.
 */
export const EditeurMarkdown = memo(function EditeurMarkdown({
  valeur,
  onChange,
  fichiers = [],
  banque = [],
  inclure,
  detailBanque,
  pleineHauteur = false,
  encadres,
  barre = true,
  onVue,
  lectureSeule = false,
  pleinEcran,
  onPleinEcran,
}: {
  valeur: string;
  onChange: (texte: string) => void;
  fichiers?: string[];
  /** Les planches de la banque, `Nom#Planche N`. */
  banque?: string[];
  /** Le texte copié d'une planche de la banque, ou rien. */
  inclure?: (lien: string) => Promise<string | null>;
  detailBanque?: string;
  /** Toute la hauteur de son parent, le texte défilant dedans. */
  pleineHauteur?: boolean;
  barre?: boolean;
  /** Les types d'encadré du centre : `> [!` les propose (0.32.2). */
  encadres?: readonly TypeDEncadre[];
  /** La vue CodeMirror, à qui la pilote — la recherche inverse (0.35). */
  onVue?: (vue: EditorView | null) => void;
  /** Un document d'un autre compte : il se lit, ne se modifie pas (12 oct.). */
  lectureSeule?: boolean;
  /**
   * **Le plein écran** (6 nov.), piloté par l'écran qui l'englobe — l'écran
   * d'un document y garde ses onglets *Texte* et *Aperçu*. Sans pilote,
   * l'éditeur prend seul tout l'écran.
   */
  pleinEcran?: boolean;
  onPleinEcran?: (plein: boolean) => void;
}) {
  const t = useTranslations("lms");
  const hote = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // La liste suit le dépôt sans recréer l'éditeur.
  const fichiersRef = useRef(fichiers);
  fichiersRef.current = fichiers;
  const banqueRef = useRef({ banque, inclure, detailBanque });
  banqueRef.current = { banque, inclure, detailBanque };
  const encadresRef = useRef(encadres ?? ENCADRES_INTEGRES);
  encadresRef.current = encadres ?? ENCADRES_INTEGRES;
  const initiale = useRef(valeur);
  // Fixée à la création : l'éditeur se remonte à chaque document (`key`).
  const figee = useRef(lectureSeule);
  const onVueRef = useRef(onVue);
  onVueRef.current = onVue;
  const [vue, setVue] = useState<EditorView | null>(null);
  const [pleinInterne, setPleinInterne] = useState(false);
  const plein = pleinEcran ?? pleinInterne;
  const basculerPlein = onPleinEcran ?? setPleinInterne;
  const seul = !onPleinEcran && plein;
  // Échap sort du plein écran — sauf quand la recherche de l'éditeur l'attend.
  useEffect(() => {
    if (!plein) return;
    const echap = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".cm-panel.cm-search, .cm-panels .cm-search")) basculerPlein(false);
    };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [plein, basculerPlein]);
  const libelles = useRef({
    rechercher: t("md_rechercher"),
    remplacer: t("md_remplacer"),
    casse: t("md_casse"),
    mot: t("md_mot_entier"),
    regex: t("md_regex"),
    precedent: t("md_precedent"),
    suivant: t("md_suivant"),
    fermer: t("fermer"),
    remplacerUn: t("md_remplacer_un"),
    remplacerTout: t("md_remplacer_tout"),
    deplier: t("md_deplier_remplacer"),
    aucun: t("md_aucun_resultat"),
    position: (n: number, total: number) => t("md_position", { n, total }),
  });

  const libellesDeLEntete = useRef({
    illisible: (message: string) => t("yaml_illisible", { message }),
    typeInconnu: (types: string) => t("yaml_type_inconnu", { types }),
  });

  useEffect(() => {
    let cree: EditorView | null = null;
    let vivant = true;
    let suivreLeTheme: MutationObserver | null = null;
    (async () => {
      const [{ EditorView, basicSetup }, { markdown, markdownLanguage }, { keymap, ViewPlugin, Decoration }, { syntaxHighlighting }, { Maths }, { surlignageMarkdown }, { rechercheVSCode }, { yamlFrontmatter }, { enteteYaml }, { EditorState, Compartment }, { sensParLigne }] = await Promise.all([
        import("codemirror"),
        import("@codemirror/lang-markdown"),
        import("@codemirror/view"),
        import("@codemirror/language"),
        import("@/components/lms/editeur/maths"),
        import("@/components/lms/editeur/surlignage"),
        import("@/components/lms/editeur/recherche"),
        import("@codemirror/lang-yaml"),
        import("@/components/lms/editeur/entete"),
        import("@codemirror/state"),
        import("@/components/lms/editeur/sens-par-ligne"),
      ]);
      if (!vivant || !hote.current) return;
      // `> [!` propose les types d'encadré : ceux du centre, puis ceux d'Obsidian (0.32.2).
      const typesDEncadre = markdownLanguage.data.of({
        autocomplete: (ctx: { pos: number; state: { doc: { lineAt: (p: number) => { from: number; text: string } } }; matchBefore: (re: RegExp) => { from: number; to: number; text: string } | null }) => {
          const tape = ctx.matchBefore(/\[![a-z0-9-]*/);
          if (!tape) return null;
          const ligne = ctx.state.doc.lineAt(ctx.pos);
          if (!/^\s*(>\s*)+$/.test(ligne.text.slice(0, tape.from - ligne.from))) return null;
          const options = [
            ...encadresRef.current.map((t) => ({ nom: t.nom, detail: t.libelle })),
            ...Object.keys(TYPES_D_OBSIDIAN).map((nom) => ({ nom, detail: "Obsidian" })),
          ];
          return {
            from: tape.from + 2,
            options: options.map((o, rang) => ({
              label: o.nom,
              detail: o.detail,
              type: "keyword",
              boost: -rang / 100,
              // Le `]` que CodeMirror ferme d'office à la frappe de `[` s'avale aussi.
              apply: (view: Vue, _c: unknown, _from: number, to: number) => {
                const fermant = view.state.sliceDoc(to, to + 1) === "]" ? 1 : 0;
                view.dispatch({ changes: { from: tape.from, to: to + fermant, insert: `[!${o.nom}] ` }, selection: { anchor: tape.from + o.nom.length + 4 } });
              },
            })),
            filter: true,
          };
        },
      });
      const inclusions = markdownLanguage.data.of({
        autocomplete: (ctx: { matchBefore: (re: RegExp) => { from: number; to: number; text: string } | null; explicit: boolean }) => {
          const tape = ctx.matchBefore(/!?\[\[[^\]\n]*/);
          if (!tape) return null;
          // Le filtre lit ce qui suit `[[` ; le choix remplace depuis `[[` (ou `!`).
          const apres = tape.from + tape.text.indexOf("[[") + 2;
          // Les `]]` que CodeMirror a fermés d'office, à la frappe de `[[`, s'avalent aussi.
          const poser = (view: Vue, to: number, nom: string) => {
            const fermants = /^\]{0,2}/.exec(view.state.sliceDoc(to, to + 2))?.[0].length ?? 0;
            const lien = `![[${nom}]]`;
            view.dispatch({ changes: { from: tape.from, to: to + fermants, insert: lien } });
            return lien;
          };
          const { banque: planches, inclure: copier, detailBanque: detail } = banqueRef.current;
          return {
            from: apres,
            options: [
              ...fichiersRef.current.map((nom) => ({
                label: nom,
                type: "file",
                apply: (view: Vue, _c: unknown, _from: number, to: number) => void poser(view, to, nom),
              })),
              ...planches.map((cle) => ({
                label: cle,
                type: "text",
                detail,
                apply: (view: Vue, _c: unknown, _from: number, to: number) => {
                  const lien = poser(view, to, cle);
                  // Le lien reste si la copie échoue : l'enregistrement la retentera.
                  void copier?.(lien).then((texte) => {
                    if (!texte) return;
                    const ici = view.state.doc.toString().indexOf(lien, Math.max(0, tape.from - 200));
                    if (ici >= 0) view.dispatch({ changes: { from: ici, to: ici + lien.length, insert: texte } });
                  });
                },
              })),
            ],
            filter: true,
          };
        },
      });
      // **Le thème de la plateforme, clair ou sombre** (14 oct. 2026) : sans
      // `darkTheme`, CodeMirror garde ses couleurs claires — en thème sombre,
      // une sélection lavande sous un texte clair, qui disparaît. Il suit la
      // classe `.dark` de la page ; la sélection prend le jeton du thème.
      const sombre = new Compartment();
      const estSombre = () => document.documentElement.classList.contains("dark");
      const selectionDuTheme = EditorView.theme({
        ".cm-selectionLayer .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection":
          { background: "var(--color-selection)" },
        ".cm-content": { caretColor: "var(--color-foreground)" },
        ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--color-foreground)" },
        // Les numéros de ligne, discrets et serrés (6 nov.) : la place va au texte.
        ".cm-lineNumbers .cm-gutterElement": { fontSize: "0.7em", padding: "0.38em 0.45em 0 0.3em", minWidth: "1.8em" },
        ".cm-foldGutter .cm-gutterElement": { width: "0.9em" },
      });
      cree = new EditorView({
        doc: initiale.current,
        parent: hote.current,
        extensions: [
          rechercheVSCode(libelles.current),
          basicSetup,
          // L'en-tête YAML (0.32.7), en tête du Markdown.
          yamlFrontmatter({ content: markdown({ base: markdownLanguage, extensions: [Maths] }) }),
          enteteYaml(libellesDeLEntete.current),
          syntaxHighlighting(surlignageMarkdown),
          inclusions,
          typesDEncadre,
          keymap.of([
            { key: "Mod-b", run: (v) => geste.entourer(v, "**", "**", "gras") },
            { key: "Mod-i", run: (v) => geste.entourer(v, "*", "*", "italique") },
            { key: "Mod-k", run: geste.lien },
            { key: "Mod-m", run: geste.formuleEnLigne },
          ]),
          EditorView.lineWrapping,
          // Une ligne arabe s'écrit de droite à gauche, une ligne française de gauche à droite.
          sensParLigne({ EditorView, ViewPlugin, Decoration }),
          sombre.of(EditorView.darkTheme.of(estSombre())),
          selectionDuTheme,
          ...(figee.current ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : []),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      });
      const vue = cree;
      suivreLeTheme = new MutationObserver(() => vue.dispatch({ effects: sombre.reconfigure(EditorView.darkTheme.of(estSombre())) }));
      suivreLeTheme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      setVue(cree);
      onVueRef.current?.(cree);
    })();
    return () => {
      vivant = false;
      suivreLeTheme?.disconnect();
      onVueRef.current?.(null);
      cree?.destroy();
    };
  }, []);

  return (
    <div
      className={cn(
        "md-editeur flex flex-col overflow-hidden rounded-md border border-border",
        seul ? "fixed inset-0 z-50 rounded-none border-0 bg-background" : pleineHauteur ? "h-full min-h-0" : "min-h-[240px]"
      )}
    >
      {barre && <BarreDOutils vue={vue} plein={plein} onPlein={basculerPlein} />}
      <div ref={hote} className={cn("text-sm [&_.cm-editor.cm-focused]:outline-none", pleineHauteur || seul ? "min-h-0 flex-1 [&_.cm-editor]:h-full" : "[&_.cm-editor]:min-h-[240px]")} />
    </div>
  );
});

interface Outil {
  cle: string;
  icone: LucideIcon;
  geste: (v: EditorView) => unknown;
}

const BARRE_REPLIEE = "md-barre-repliee";
const lireRepliee = () => {
  try {
    return localStorage.getItem(BARRE_REPLIEE) === "1";
  } catch {
    return false;
  }
};

/**
 * **La barre d'outils** — une ligne qui défile (6 nov.), le plein écran et le
 * chevron qui la replie en haut à droite. Repliée, elle ne garde que ces
 * deux-là : qui écrit en Markdown n'en a pas besoin. Le choix se retient,
 * sur cet appareil.
 */
function BarreDOutils({ vue, plein, onPlein }: { vue: EditorView | null; plein: boolean; onPlein: (plein: boolean) => void }) {
  const t = useTranslations("lms");
  const [repliee, setRepliee] = useState(lireRepliee);
  const replier = (r: boolean) => {
    setRepliee(r);
    try {
      localStorage.setItem(BARRE_REPLIEE, r ? "1" : "0");
    } catch {
      /* sans stockage : le choix vaut pour la page */
    }
  };
  const [historique, setHistorique] = useState<typeof import("@codemirror/commands") | null>(null);
  const [recherche, setRecherche] = useState<typeof import("@/components/lms/editeur/recherche") | null>(null);
  useEffect(() => {
    void Promise.all([import("@codemirror/commands"), import("@/components/lms/editeur/recherche")]).then(([h, r]) => {
      setHistorique(h);
      setRecherche(r);
    });
  }, []);

  // Rechercher / remplacer d'abord, à gauche ; les titres et les formules
  // passent au clavier (« # », Ctrl+M) : la barre doit tenir sur l'écran.
  const groupes: Outil[][] = [
    [
      { cle: "md_rechercher", icone: Search, geste: (v) => import("@codemirror/search").then((s) => s.openSearchPanel(v)) },
      { cle: "md_remplacer", icone: Replace, geste: (v) => recherche?.ouvrirLeRemplacement(v) },
    ],
    [
      { cle: "md_annuler", icone: Undo2, geste: (v) => historique?.undo(v) },
      { cle: "md_retablir", icone: Redo2, geste: (v) => historique?.redo(v) },
    ],
    [
      { cle: "md_gras", icone: Bold, geste: (v) => geste.entourer(v, "**", "**", "gras") },
      { cle: "md_italique", icone: Italic, geste: (v) => geste.entourer(v, "*", "*", "italique") },
      { cle: "md_barre", icone: Strikethrough, geste: (v) => geste.entourer(v, "~~", "~~", "barré") },
      { cle: "md_code", icone: Code, geste: (v) => geste.entourer(v, "`", "`", "code") },
    ],
    [
      { cle: "md_puces", icone: List, geste: geste.puces },
      { cle: "md_numeros", icone: ListOrdered, geste: geste.numeros },
      { cle: "md_taches", icone: ListChecks, geste: geste.taches },
      { cle: "md_citation", icone: Quote, geste: geste.citation },
    ],
    [
      { cle: "md_lien", icone: Link, geste: geste.lien },
      { cle: "md_inclusion", icone: ImagePlus, geste: geste.inclusion },
      { cle: "md_encadre", icone: MessageSquareQuote, geste: geste.encadre },
      { cle: "md_tableau", icone: Table, geste: geste.tableau },
      { cle: "md_code_bloc", icone: SquareCode, geste: geste.codeEnBloc },
      { cle: "md_separateur", icone: SeparatorHorizontal, geste: geste.separateur },
    ],
  ];

  const bouton = "flex-none rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40";
  return (
    <div role="toolbar" aria-label={t("md_barre_outils")} className="flex flex-none items-center border-b border-border bg-muted/40 px-1 py-0.5">
      <div className={cn("flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 overflow-x-auto py-0.5 [scrollbar-width:thin]", repliee && "invisible h-0 py-0")}>
        {!repliee &&
          groupes.map((groupe, i) => (
            <div key={i} className={cn("flex flex-none items-center gap-0.5", i > 0 && "ms-1 border-s border-border ps-1")}>
              {groupe.map((o) => (
                <button
                  key={o.cle}
                  type="button"
                  disabled={!vue}
                  // Le clic ne prend pas le focus : la sélection de l'éditeur reste celle sur laquelle agir.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => vue && void o.geste(vue)}
                  title={t(o.cle)}
                  aria-label={t(o.cle)}
                  className={bouton}
                >
                  <o.icone className="h-4 w-4" />
                </button>
              ))}
            </div>
          ))}
      </div>
      <div className="ms-1 flex flex-none items-center gap-0.5 border-s border-border ps-1">
        <button type="button" onClick={() => onPlein(!plein)} title={t(plein ? "md_quitter_plein_ecran" : "md_plein_ecran")} aria-label={t(plein ? "md_quitter_plein_ecran" : "md_plein_ecran")} className={bouton}>
          {plein ? <X className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => replier(!repliee)} aria-expanded={!repliee} title={t(repliee ? "md_deplier_barre" : "md_replier_barre")} aria-label={t(repliee ? "md_deplier_barre" : "md_replier_barre")} className={bouton}>
          {repliee ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
