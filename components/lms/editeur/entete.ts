import { EditorState, type Extension } from "@codemirror/state";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { yamlLanguage } from "@codemirror/lang-yaml";
import { tags as t } from "@lezer/highlight";
import type { CompletionContext, CompletionResult } from "@codemirror/autocomplete";
import { linter, type Diagnostic } from "@codemirror/lint";
import { CLES_DE_L_ENTETE, TYPES_DE_DOCUMENT, separerEntete } from "@/lib/lms/entete";

/**
 * **L'en-tête YAML dans l'éditeur** (0.32.7) — la complétion de ses clés et
 * des valeurs de `type`, et le soulignement de ce qui ne se lit pas : un
 * YAML fautif, un type inconnu. La coloration est celle de
 * `yamlFrontmatter`, posée avec la langue.
 */
export interface LibellesDeLEntete {
  illisible: (message: string) => string;
  typeInconnu: (types: string) => string;
}

/** La dernière ligne de l'en-tête (1-indexée) ; 0 s'il n'y en a pas. */
function finDeLEntete(state: EditorState): number {
  if (!/^\uFEFF?---\s*$/.test(state.doc.line(1).text)) return 0;
  for (let n = 2; n <= Math.min(state.doc.lines, 400); n++) if (/^(---|\.\.\.)\s*$/.test(state.doc.line(n).text)) return n;
  return 0;
}

function completer(ctx: CompletionContext): CompletionResult | null {
  const fin = finDeLEntete(ctx.state);
  const ligne = ctx.state.doc.lineAt(ctx.pos);
  if (!fin || ligne.number <= 1 || ligne.number >= fin) return null;
  const avant = ligne.text.slice(0, ctx.pos - ligne.from);
  const valeur = /^type:\s*([\w-]*)$/.exec(avant);
  if (valeur) {
    return {
      from: ctx.pos - valeur[1].length,
      options: TYPES_DE_DOCUMENT.map((x) => ({ label: x.nom, detail: x.libelle, type: "enum" })),
      filter: true,
    };
  }
  const cle = /^([\w-]*)$/.exec(avant);
  if (cle && (cle[1] || ctx.explicit)) {
    return {
      from: ligne.from,
      options: CLES_DE_L_ENTETE.map((x) => ({ label: x.nom, detail: x.libelle, type: "property", apply: `${x.nom}: ` })),
      filter: true,
    };
  }
  return null;
}

/**
 * Les valeurs de l'en-tête : le YAML les marque `content`, comme le
 * Markdown ses paragraphes — la teinte ne vaut que dans le YAML.
 */
const surlignageYaml = HighlightStyle.define([{ tag: [t.content, t.string, t.number, t.bool, t.null, t.atom], class: "md-t-yaml-valeur" }], { scope: yamlLanguage });

export function enteteYaml(libelles: LibellesDeLEntete): Extension {
  return [
    syntaxHighlighting(surlignageYaml),
    // Hors de toute langue : l'en-tête est du YAML, le reste du Markdown.
    EditorState.languageData.of(() => [{ autocomplete: completer }]),
    linter(
      (vue) => {
        const fin = finDeLEntete(vue.state);
        if (!fin) return [];
        const { entete } = separerEntete(vue.state.sliceDoc(0, vue.state.doc.line(fin).to));
        if (!entete) return [];
        const diagnostics: Diagnostic[] = [];
        if (entete.erreur) {
          // La ligne du YAML, dans le document : il commence à la deuxième.
          const n = Math.min(fin - 1, Math.max(2, (entete.erreur.ligne ?? 1) + 1));
          const l = vue.state.doc.line(n);
          diagnostics.push({ from: l.from, to: l.to, severity: "error", message: libelles.illisible(entete.erreur.message) });
        }
        const type = entete.donnees?.type;
        if (type !== undefined && !TYPES_DE_DOCUMENT.some((x) => x.nom === type)) {
          for (let n = 2; n < fin; n++) {
            const l = vue.state.doc.line(n);
            if (/^type\s*:/.test(l.text)) diagnostics.push({ from: l.from, to: l.to, severity: "warning", message: libelles.typeInconnu(TYPES_DE_DOCUMENT.map((x) => x.nom).join(", ")) });
          }
        }
        return diagnostics;
      },
      { delay: 500 },
    ),
  ];
}
