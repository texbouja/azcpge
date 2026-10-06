import { tiptapEnMarkdown, type NoeudTiptap } from '@/lib/sis/tiptap-markdown';

/**
 * **Les trois contenus d'une planche** (chantier 0.22.8) — le texte riche,
 * le Markdown, le fichier. Chaque onglet garde le sien ; l'énoncé les cumule
 * dans cet ordre : un texte d'introduction, le corps de l'énoncé, une figure
 * à la fin (Sadik, 6 oct.). Un seul onglet employé reste un énoncé entier.
 *
 * Pur : les lignes d'avant la migration 0113 se lisent par leur `source`,
 * selon leur mode.
 */
export interface ContenuDePlanche {
  riche: string | null;
  markdown: string | null;
  fichier: string | null;
  fichierNom: string | null;
}

export function contenuDeLaPlanche(p: {
  mode: string;
  source: string | null;
  riche?: string | null;
  markdown?: string | null;
  fichier: string | null;
  fichierNom: string | null;
}): ContenuDePlanche {
  return {
    riche: p.riche ?? (p.mode === 'riche' ? p.source : null),
    markdown: p.markdown ?? (p.mode === 'markdown' ? p.source : null),
    fichier: p.fichier,
    fichierNom: p.fichierNom
  };
}

/** Le JSON de l'éditeur dit-il quelque chose ? Une planche ouverte puis laissée vide, non. */
export const richeAContenu = (json: string | null | undefined) => !!json && /"(text|latex)"\s*:\s*"[^"]/.test(json);

/** Le riche, en Markdown ; vide s'il est illisible. */
export function richeEnMarkdown(json: string | null | undefined): string {
  if (!richeAContenu(json)) return '';
  try {
    return tiptapEnMarkdown(JSON.parse(json as string) as NoeudTiptap);
  } catch {
    return '';
  }
}

/** **Le texte de l'énoncé** : le riche, puis le Markdown — ce que Typst compose avant le fichier. */
export function texteDeLaPlanche(c: Pick<ContenuDePlanche, 'riche' | 'markdown'>): string {
  return [richeEnMarkdown(c.riche), c.markdown ?? '']
    .map((x) => x.trim())
    .filter(Boolean)
    .join('\n\n');
}
