import { EditorSelection, type ChangeSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { startCompletion } from "@codemirror/autocomplete";

/**
 * **Les gestes de la barre d'outils** (0.32.1) — chacun agit sur chaque
 * sélection : entourer (et défaire si c'est déjà entouré), préfixer des
 * lignes (et défaire), insérer un bloc.
 */

/** `**gras**` : entoure la sélection, ou la défait ; sans sélection, un mot à remplacer, sélectionné. */
export function entourer(view: EditorView, avant: string, apres = avant, defaut = ""): boolean {
  const { state } = view;
  view.dispatch(
    state.changeByRange((r) => {
      const dedans = state.sliceDoc(r.from, r.to);
      const autour = state.sliceDoc(r.from - avant.length, r.from) === avant && state.sliceDoc(r.to, r.to + apres.length) === apres;
      if (autour && !r.empty) {
        return {
          changes: [
            { from: r.from - avant.length, to: r.from },
            { from: r.to, to: r.to + apres.length },
          ],
          range: EditorSelection.range(r.from - avant.length, r.to - avant.length),
        };
      }
      const texte = r.empty ? defaut : dedans;
      return {
        changes: { from: r.from, to: r.to, insert: `${avant}${texte}${apres}` },
        range: EditorSelection.range(r.from + avant.length, r.from + avant.length + texte.length),
      };
    })
  );
  view.focus();
  return true;
}

/** Les lignes touchées par la sélection. */
function lignes(view: EditorView) {
  const { state } = view;
  const vues = new Set<number>();
  const liste = [];
  for (const r of state.selection.ranges) {
    for (let n = state.doc.lineAt(r.from).number; n <= state.doc.lineAt(r.to).number; n++) {
      if (vues.has(n)) continue;
      vues.add(n);
      liste.push(state.doc.line(n));
    }
  }
  return liste;
}

/**
 * Préfixe chaque ligne (`> `, `- `, `1. `…) ; si toutes l'ont déjà, le
 * retire. `motif` reconnaît un préfixe de la même famille, que le nouveau
 * remplace (`## ` devient `### `).
 */
export function prefixer(view: EditorView, prefixe: (i: number) => string, motif: RegExp): boolean {
  const touchees = lignes(view);
  const toutes = touchees.every((l) => {
    const m = motif.exec(l.text);
    return m && m[0] === prefixe(touchees.indexOf(l));
  });
  const specs: ChangeSpec[] = touchees.map((l, i) => {
    const m = motif.exec(l.text);
    const ancien = m ? m[0].length : 0;
    return { from: l.from, to: l.from + ancien, insert: toutes ? "" : prefixe(i) };
  });
  // Le curseur passe après le préfixe posé : la frappe suit le « # ».
  const changes = view.state.changes(specs);
  view.dispatch({ changes, selection: view.state.selection.map(changes, 1) });
  view.focus();
  return true;
}

export const puces = (view: EditorView) => prefixer(view, () => "- ", /^\s*[-*+]\s+(\[[ xX]\]\s+)?/);
export const numeros = (view: EditorView) => prefixer(view, (i) => `${i + 1}. `, /^\s*\d+[.)]\s+/);
export const citation = (view: EditorView) => prefixer(view, () => "> ", /^>\s?/);
export const taches = (view: EditorView) => prefixer(view, () => "- [ ] ", /^\s*[-*+]\s+\[[ xX]\]\s+/);

/**
 * Insère un bloc à la place de la sélection, séparé de ce qui l'entoure par
 * une ligne vide — un tableau collé à une formule ne se lirait plus ;
 * `curseur` : où le laisser dans le bloc.
 */
export function bloc(view: EditorView, texte: string, curseur = texte.length): boolean {
  const { state } = view;
  view.dispatch(
    state.changeByRange((r) => {
      const ligne = state.doc.lineAt(r.from);
      const avantLigne = state.sliceDoc(ligne.from, r.from);
      const precedente = ligne.number > 1 ? state.doc.line(ligne.number - 1).text : "";
      const avant = avantLigne.trim() ? "\n\n" : ligne.number > 1 && precedente.trim() ? "\n" : "";
      const fin = state.doc.lineAt(r.to);
      const apresLigne = state.sliceDoc(r.to, fin.to);
      const suivante = fin.number < state.doc.lines ? state.doc.line(fin.number + 1).text : "";
      const apres = apresLigne.trim() ? "\n\n" : suivante.trim() ? "\n" : "";
      const insere = `${avant}${texte}${apres}`;
      return { changes: { from: r.from, to: r.to, insert: insere }, range: EditorSelection.cursor(r.from + avant.length + curseur) };
    })
  );
  view.focus();
  return true;
}

export const formuleEnLigne = (view: EditorView) => entourer(view, "$", "$", "x");
export const separateur = (view: EditorView) => bloc(view, "---\n\n", 5);
export const tableau = (view: EditorView) => bloc(view, "| Colonne | Colonne |\n| --- | --- |\n|  |  |", 2);
export const codeEnBloc = (view: EditorView) => bloc(view, "```\n\n```", 4);

/** `[texte](adresse)` : la sélection devient le texte, l'adresse se sélectionne. */
export function lien(view: EditorView): boolean {
  const { state } = view;
  view.dispatch(
    state.changeByRange((r) => {
      const texte = state.sliceDoc(r.from, r.to) || "lien";
      const insere = `[${texte}](https://)`;
      const debut = r.from + texte.length + 3;
      return { changes: { from: r.from, to: r.to, insert: insere }, range: EditorSelection.range(debut, debut + 8) };
    })
  );
  view.focus();
  return true;
}

/** `![[` : l'inclusion d'un fichier du dossier, que la complétion propose aussitôt. */
export function inclusion(view: EditorView): boolean {
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert: "![[]]" }, selection: { anchor: from + 3 } });
  view.focus();
  startCompletion(view);
  return true;
}

/**
 * **Un encadré** (0.32.2) : `> [!` sur sa ligne, la complétion propose les
 * types ; la sélection devient son contenu.
 */
export function encadre(view: EditorView): boolean {
  const { state } = view;
  const r = state.selection.main;
  const dedans = state.sliceDoc(r.from, r.to);
  const corps = dedans ? `\n${dedans.split("\n").map((l) => `> ${l}`).join("\n")}` : "\n> ";
  const ligne = state.doc.lineAt(r.from);
  const avant = r.from === ligne.from && !ligne.text.trim() ? "" : "\n\n";
  const insere = `${avant}> [!]${corps}`;
  view.dispatch({ changes: { from: r.from, to: r.to, insert: insere }, selection: { anchor: r.from + avant.length + 4 } });
  view.focus();
  startCompletion(view);
  return true;
}
