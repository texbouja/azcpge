"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { markdownEnTiptap, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { macrosDuPreambule } from "@/lib/lms/preambule";
import { usePreambule } from "@/hooks/use-preambule";

/**
 * **Le texte d'un message, rendu** (chantier 0.23, lot 1 — lots § 1.4.1).
 *
 * Le Markdown tel qu'écrit, lu par le parseur des planches
 * (`markdownEnTiptap`), puis parcouru en éléments React : React échappe le
 * texte, **rien de ce qu'un utilisateur a écrit n'entre en `innerHTML`**. Le
 * seul HTML injecté est celui de KaTeX, inerte, pour les formules `$…$` et
 * `$$…$$` — les réglages du courrier : une formule fausse s'affiche en
 * rouge, elle ne casse pas le fil. Les commandes du préambule du centre y
 * valent (0.32.11) ; le composant se recompose quand il arrive.
 *
 * Un commentaire n'est pas un document : un titre se rend en paragraphe
 * gras, un lien ne s'ouvre que vers `https://` ou `mailto:`, une image se
 * lit par son texte.
 */

const LIEN_SUR = /^(https:\/\/|mailto:)/i;

function formule(latex: string, bloc: boolean): string {
  return katex.renderToString(latex, { output: "html", throwOnError: false, strict: "ignore", displayMode: bloc, macros: { ...macrosDuPreambule() } });
}

function enLigne(noeuds: NoeudTiptap[] | undefined): ReactNode[] {
  return (noeuds ?? []).map((n, i) => {
    if (n.type === "inlineMath") return <span key={i} dangerouslySetInnerHTML={{ __html: formule(String(n.attrs?.latex ?? ""), false) }} />;
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type === "image") return <Fragment key={i}>{String(n.attrs?.alt ?? "")}</Fragment>;
    if (n.type !== "text") return <Fragment key={i}>{enLigne(n.content)}</Fragment>;
    let rendu: ReactNode = n.text ?? "";
    for (const m of n.marks ?? []) {
      if (m.type === "code") rendu = <code className="rounded bg-muted px-1 font-mono text-[0.9em]">{rendu}</code>;
      else if (m.type === "bold") rendu = <strong>{rendu}</strong>;
      else if (m.type === "italic") rendu = <em>{rendu}</em>;
      else if (m.type === "strike") rendu = <s>{rendu}</s>;
      else if (m.type === "link") {
        const href = String(m.attrs?.href ?? "");
        if (LIEN_SUR.test(href))
          rendu = (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              {rendu}
            </a>
          );
      }
    }
    return <Fragment key={i}>{rendu}</Fragment>;
  });
}

function enBlocs(noeuds: NoeudTiptap[] | undefined): ReactNode[] {
  return (noeuds ?? []).map((n, i) => {
    switch (n.type) {
      case "paragraph":
        return (
          <p key={i} className="whitespace-pre-line">
            {enLigne(n.content)}
          </p>
        );
      case "heading":
        return (
          <p key={i} className="font-semibold">
            {enLigne(n.content)}
          </p>
        );
      case "blockMath":
        return <div key={i} className="overflow-x-auto" dangerouslySetInnerHTML={{ __html: formule(String(n.attrs?.latex ?? ""), true) }} />;
      case "codeBlock":
        return (
          <pre key={i} className="overflow-x-auto rounded bg-muted p-2 font-mono text-xs">
            {(n.content ?? []).map((x) => x.text ?? "").join("")}
          </pre>
        );
      case "blockquote":
        return (
          <blockquote key={i} className="space-y-2 border-l-2 border-border pl-3 text-muted-foreground">
            {enBlocs(n.content)}
          </blockquote>
        );
      case "horizontalRule":
        return <hr key={i} className="border-border" />;
      // L'inclusion d'un fichier du dépôt de la séance (0.22.9) : son nom ;
      // le fichier se lit à côté, parmi ceux de l'énoncé.
      case "inclusion":
        return (
          <p key={i} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium">
            ▣ {String(n.attrs?.nom ?? "")}
          </p>
        );
      case "bulletList":
        return (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {(n.content ?? []).map((item, j) => (
              <li key={j} className="space-y-1">
                {enBlocs(item.content)}
              </li>
            ))}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={i} start={Number(n.attrs?.start ?? 1)} className="list-decimal space-y-1 pl-5">
            {(n.content ?? []).map((item, j) => (
              <li key={j} className="space-y-1">
                {enBlocs(item.content)}
              </li>
            ))}
          </ol>
        );
      case "table":
        return (
          <div key={i} className="overflow-x-auto">
            <table className="border-collapse text-xs">
              <tbody>
                {(n.content ?? []).map((rang, j) => (
                  <tr key={j}>
                    {(rang.content ?? []).map((cell, k) =>
                      cell.type === "tableHeader" ? (
                        <th key={k} className="border border-border px-2 py-1 text-left font-semibold">
                          {enBlocs(cell.content)}
                        </th>
                      ) : (
                        <td key={k} className="border border-border px-2 py-1">
                          {enBlocs(cell.content)}
                        </td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return n.content?.some((x) => x.type && x.type !== "text") ? <Fragment key={i}>{enBlocs(n.content)}</Fragment> : <p key={i}>{enLigne(n.content)}</p>;
    }
  });
}

export function TexteDeMessage({ texte }: { texte: string }) {
  const doc = useMemo(() => markdownEnTiptap(texte), [texte]);
  usePreambule();
  // La mesure de lecture (13 oct.) : 72 caractères au plus par ligne.
  return <div className="min-w-0 max-w-[72ch] space-y-2 break-words text-sm leading-relaxed">{enBlocs(doc.content)}</div>;
}

/**
 * **Un document de l'éditeur riche, rendu** (0.22.2, lot 2) — l'énoncé d'une
 * planche, tel que le colleur l'a écrit : le même parcours que le Markdown,
 * sur le JSON de l'éditeur. Un JSON illisible ne rend rien.
 */
export function TexteRiche({ json }: { json: string }) {
  const doc = useMemo(() => {
    try {
      return JSON.parse(json) as NoeudTiptap;
    } catch {
      return null;
    }
  }, [json]);
  usePreambule();
  return <div className="min-w-0 max-w-[72ch] space-y-2 break-words text-sm leading-relaxed">{enBlocs(doc?.content)}</div>;
}
