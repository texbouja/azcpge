import { tags as t } from "@lezer/highlight";
import type { BlockContext, Element, InlineContext, Line, MarkdownConfig } from "@lezer/markdown";

/**
 * **Les formules et les inclusions dans la grammaire Markdown** (0.32.1) —
 * `$…$`, `$$…$$` (en ligne ou en bloc), leurs commandes `\frac`, et
 * `![[figure.png]]`, reconnus par l'analyseur de CodeMirror : la coloration
 * les distingue, et l'emphase ne se lit plus dans un `a_1 * b_2`.
 */
const DOLLAR = 36;
const ANTISLASH = 92;

/** Les commandes `\nom` d'un morceau de formule, en éléments. */
function commandes(cx: { elt: (type: string, from: number, to: number) => Element }, texte: string, debut: number): Element[] {
  const elts: Element[] = [];
  for (const m of texte.matchAll(/\\(?:[A-Za-z]+|.)/g)) elts.push(cx.elt("MathCommand", debut + m.index!, debut + m.index! + m[0].length));
  return elts;
}

export const Maths: MarkdownConfig = {
  defineNodes: [
    { name: "InlineMath", style: t.special(t.string) },
    { name: "BlockMath", block: true, style: t.special(t.string) },
    { name: "MathMark", style: t.processingInstruction },
    { name: "MathCommand", style: t.keyword },
    { name: "Inclusion", style: t.link },
  ],
  parseInline: [
    {
      name: "InlineMath",
      parse(cx: InlineContext, next: number, pos: number) {
        if (next !== DOLLAR) return -1;
        const double = cx.char(pos + 1) === DOLLAR;
        const ouvre = double ? 2 : 1;
        // « $ 5 » n'est pas une formule : rien d'espacé juste après le dollar.
        if (!double && (cx.char(pos + 1) === 32 || cx.char(pos + 1) === -1)) return -1;
        for (let i = pos + ouvre; i < cx.end; i++) {
          const c = cx.char(i);
          if (c === ANTISLASH) {
            i++;
            continue;
          }
          if (c !== DOLLAR) continue;
          if (double && cx.char(i + 1) !== DOLLAR) continue;
          const fin = i + ouvre;
          const dedans = cx.slice(pos + ouvre, i);
          if (!dedans.trim()) return -1;
          return cx.addElement(cx.elt("InlineMath", pos, fin, [cx.elt("MathMark", pos, pos + ouvre), ...commandes(cx, dedans, pos + ouvre), cx.elt("MathMark", i, fin)]));
        }
        return -1;
      },
      before: "Escape",
    },
    {
      name: "Inclusion",
      parse(cx: InlineContext, next: number, pos: number) {
        if (next !== 33 || cx.char(pos + 1) !== 91 || cx.char(pos + 2) !== 91) return -1;
        const fin = cx.slice(pos, cx.end).indexOf("]]");
        return fin > 3 ? cx.addElement(cx.elt("Inclusion", pos, pos + fin + 2)) : -1;
      },
      before: "Image",
    },
  ],
  parseBlock: [
    {
      name: "BlockMath",
      parse(cx: BlockContext, line: Line) {
        const ouverture = /^(\s*)\$\$/.exec(line.text);
        if (!ouverture) return false;
        const debut = cx.lineStart;
        const morceaux: Array<{ depart: number; texte: string }> = [];
        const reste = line.text.slice(ouverture[0].length);
        // `$$ … $$` sur une seule ligne.
        const seule = reste.indexOf("$$");
        if (seule >= 0) {
          morceaux.push({ depart: debut + ouverture[0].length, texte: reste.slice(0, seule) });
          const fin = debut + ouverture[0].length + seule + 2;
          cx.addElement(cx.elt("BlockMath", debut, debut + line.text.length, [cx.elt("MathMark", debut + ouverture[1].length, debut + ouverture[0].length), ...commandes(cx, morceaux[0].texte, morceaux[0].depart), cx.elt("MathMark", fin - 2, fin)]));
          cx.nextLine();
          return true;
        }
        morceaux.push({ depart: debut + ouverture[0].length, texte: reste });
        let fin = debut + line.text.length;
        let fermeture: [number, number] | null = null;
        while (cx.nextLine()) {
          const i = line.text.indexOf("$$");
          if (i >= 0) {
            morceaux.push({ depart: cx.lineStart, texte: line.text.slice(0, i) });
            fermeture = [cx.lineStart + i, cx.lineStart + i + 2];
            fin = cx.lineStart + line.text.length;
            cx.nextLine();
            break;
          }
          morceaux.push({ depart: cx.lineStart, texte: line.text });
          fin = cx.lineStart + line.text.length;
        }
        cx.addElement(
          cx.elt("BlockMath", debut, fin, [
            cx.elt("MathMark", debut + ouverture[1].length, debut + ouverture[0].length),
            ...morceaux.flatMap((m) => commandes(cx, m.texte, m.depart)),
            ...(fermeture ? [cx.elt("MathMark", fermeture[0], fermeture[1])] : []),
          ])
        );
        return true;
      },
      before: "FencedCode",
    },
  ],
};
