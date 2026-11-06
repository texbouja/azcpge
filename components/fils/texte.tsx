"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { markdownEnTiptap, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { macrosDuPreambule } from "@/lib/lms/preambule";
import { usePreambule } from "@/hooks/use-preambule";
import { decouper } from "@/lib/fils/citations";
import { sensDuTexte } from "@/lib/sis/sens-du-texte";
import { sansCommentaires } from "@/lib/sis/commentaires-html";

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
 * lit par son texte. Une citation (`@identifiant`, 0.23.1) se montre sous le
 * nom de la personne quand la route le donne ; sinon, elle reste du texte.
 */

type Noms = Readonly<Record<string, string>>;
const AUCUN: Noms = {};

/** Le texte d'un nœud, ses citations nommées. */
function avecCitations(texte: string, noms: Noms): ReactNode {
  const morceaux = decouper(texte, noms);
  if (morceaux.length === 1 && "texte" in morceaux[0]) return texte;
  return morceaux.map((m, i) =>
    "texte" in m ? (
      <Fragment key={i}>{m.texte}</Fragment>
    ) : (
      <span key={i} title={`@${m.cle}`} className="rounded bg-primary/10 px-0.5 font-medium text-primary">
        @{m.nom}
      </span>
    )
  );
}

const LIEN_SUR = /^(https:\/\/|mailto:)/i;

function formule(latex: string, bloc: boolean): string {
  return katex.renderToString(latex, { output: "html", throwOnError: false, strict: "ignore", displayMode: bloc, macros: { ...macrosDuPreambule() } });
}

function enLigne(noeuds: NoeudTiptap[] | undefined, noms: Noms = AUCUN): ReactNode[] {
  return (noeuds ?? []).map((n, i) => {
    if (n.type === "inlineMath") return <span key={i} dangerouslySetInnerHTML={{ __html: formule(String(n.attrs?.latex ?? ""), false) }} />;
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type === "image") return <Fragment key={i}>{String(n.attrs?.alt ?? "")}</Fragment>;
    if (n.type !== "text") return <Fragment key={i}>{enLigne(n.content, noms)}</Fragment>;
    let rendu: ReactNode = (n.marks ?? []).some((m) => m.type === "code") ? (n.text ?? "") : avecCitations(n.text ?? "", noms);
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

/** Le texte d'un nœud, formules exclues : de quoi juger son sens. */
const texteDe = (n: NoeudTiptap): string => (n.type === "text" ? (n.text ?? "") : (n.content ?? []).map(texteDe).join(" "));

/**
 * Le sens d'écriture se pose sur le bloc le plus extérieur (`haut`), au
 * premier caractère fort de son texte ; ses blocs intérieurs en héritent.
 */
function enBlocs(noeuds: NoeudTiptap[] | undefined, noms: Noms = AUCUN, haut = true): ReactNode[] {
  return (noeuds ?? []).map((n, i) => {
    const dir = haut ? (sensDuTexte(texteDe(n)) ?? undefined) : undefined;
    switch (n.type) {
      case "paragraph":
        return (
          <p key={i} dir={dir} className="whitespace-pre-line">
            {enLigne(n.content, noms)}
          </p>
        );
      case "heading":
        return (
          <p key={i} dir={dir} className="font-semibold">
            {enLigne(n.content, noms)}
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
          <blockquote key={i} dir={dir} className="space-y-2 border-s-2 border-border ps-3 text-muted-foreground">
            {enBlocs(n.content, noms, false)}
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
          <ul key={i} dir={dir} className="list-disc space-y-1 ps-5">
            {(n.content ?? []).map((item, j) => (
              <li key={j} className="space-y-1">
                {enBlocs(item.content, noms, false)}
              </li>
            ))}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={i} dir={dir} start={Number(n.attrs?.start ?? 1)} className="list-decimal space-y-1 ps-5">
            {(n.content ?? []).map((item, j) => (
              <li key={j} className="space-y-1">
                {enBlocs(item.content, noms, false)}
              </li>
            ))}
          </ol>
        );
      case "table":
        return (
          <div key={i} className="overflow-x-auto">
            <table dir={dir} className="border-collapse text-xs">
              <tbody>
                {(n.content ?? []).map((rang, j) => (
                  <tr key={j}>
                    {(rang.content ?? []).map((cell, k) =>
                      cell.type === "tableHeader" ? (
                        <th key={k} className="border border-border px-2 py-1 text-start font-semibold">
                          {enBlocs(cell.content, noms, false)}
                        </th>
                      ) : (
                        <td key={k} className="border border-border px-2 py-1">
                          {enBlocs(cell.content, noms, false)}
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
        return n.content?.some((x) => x.type && x.type !== "text") ? <Fragment key={i}>{enBlocs(n.content, noms, haut)}</Fragment> : <p key={i}>{enLigne(n.content, noms)}</p>;
    }
  });
}

export function TexteDeMessage({ texte, citations = AUCUN }: { texte: string; citations?: Noms }) {
  // Un commentaire HTML est une note de l'auteur : il ne s'affiche pas.
  const doc = useMemo(() => markdownEnTiptap(sansCommentaires(texte)), [texte]);
  usePreambule();
  // La mesure de lecture (13 oct.) : 72 caractères au plus par ligne.
  return <div className="min-w-0 max-w-[72ch] space-y-2 break-words text-sm leading-relaxed">{enBlocs(doc.content, citations)}</div>;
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
