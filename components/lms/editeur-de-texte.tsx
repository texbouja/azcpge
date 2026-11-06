"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import type { Editor } from "@tiptap/react";
import { markdownEnTiptap, tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { RichTextEditor } from "@/components/email/rich-text-editor";
import { SensDEcriture } from "@/components/lms/editeur/sens-d-ecriture";

const EXTENSIONS = [SensDEcriture];

// CodeMirror ne se charge qu'au besoin.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Un texte, en riche ou en Markdown** (chantier 0.25) — l'éditeur de la
 * planche (0.22) : Tiptap ou CodeMirror dans la même interface, formules
 * comprises. `source` est ce que l'auteur a écrit, tel quel : le JSON de
 * l'éditeur riche, ou le Markdown.
 */
export type ModeDeTexte = "riche" | "markdown";

/**
 * **Passer d'un mode à l'autre, sans perte** (`markdownEnTiptap` est l'inverse
 * exact de `tiptapEnMarkdown`). `fidele` dit si le Markdown reviendrait
 * identique : sinon, l'appelant prévient avant de basculer.
 */
export function convertir(source: string, vers: ModeDeTexte): { source: string; fidele: boolean } {
  if (vers === "markdown") {
    try {
      return { source: tiptapEnMarkdown(JSON.parse(source || '{"type":"doc"}') as NoeudTiptap), fidele: true };
    } catch {
      return { source: "", fidele: false };
    }
  }
  const doc = markdownEnTiptap(source);
  return { source: JSON.stringify(doc), fidele: tiptapEnMarkdown(doc).trim() === source.trim() };
}

/** Le texte d'une source, en Markdown — pour le rendre (la frise, le rappel). */
export const enMarkdown = (mode: ModeDeTexte, source: string) => (mode === "markdown" ? source : convertir(source, "markdown").source);

export function EditeurDeTexte({ mode, source, onChange, placeholder }: { mode: ModeDeTexte; source: string; onChange: (source: string) => void; placeholder?: string }) {
  const editeur = useRef<Editor | null>(null);
  // Poser le contenu déclenche `onChange` : ce n'est pas une saisie.
  const pose = useRef(false);

  if (mode === "markdown") return <EditeurMarkdown valeur={source} onChange={onChange} />;

  return (
    <div className="rounded-md border border-border">
      <RichTextEditor
        content=""
        extensionsEnPlus={EXTENSIONS}
        avecPleinEcran
        placeholder={placeholder}
        onChange={() => {
          if (!editeur.current || pose.current) return;
          onChange(JSON.stringify(editeur.current.getJSON()));
        }}
        onEditorReady={(ed) => {
          editeur.current = ed;
          if (!source) return;
          pose.current = true;
          try {
            ed.commands.setContent(JSON.parse(source));
          } catch {
            /* source illisible : l'éditeur reste vide */
          } finally {
            pose.current = false;
          }
        }}
      />
    </div>
  );
}
