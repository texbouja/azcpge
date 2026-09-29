/**
 * **Du texte riche au Markdown** (chantier 0.22, lot 6) — le JSON de
 * l'éditeur (tiptap) rendu en Markdown, formules comprises : `$…$` en ligne,
 * `$$…$$` en bloc. C'est ce qui permet de passer une planche du texte riche
 * au Markdown sans perte, et de composer une planche riche par le même
 * chemin qu'une planche Markdown (cmarker + mitex).
 *
 * Pur. Un nœud inconnu rend son texte : rien de ce que le colleur a écrit ne
 * se perd en silence.
 */
export interface NoeudTiptap {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: NoeudTiptap[];
}

/** Échappe ce que Markdown lirait comme une mise en forme ou une formule. */
function echapper(texte: string): string {
  return texte.replace(/([\\`*_[\]#<>$|])/g, '\\$1');
}

function enLigne(noeuds: NoeudTiptap[] = []): string {
  return noeuds
    .map((n) => {
      if (n.type === 'text') {
        let t = n.text ?? '';
        const marques = new Set((n.marks ?? []).map((m) => m.type));
        if (marques.has('code')) return `\`${t}\``;
        t = echapper(t);
        if (marques.has('bold')) t = `**${t}**`;
        if (marques.has('italic')) t = `*${t}*`;
        if (marques.has('strike')) t = `~~${t}~~`;
        const lien = (n.marks ?? []).find((m) => m.type === 'link');
        if (lien?.attrs?.href) t = `[${t}](${String(lien.attrs.href)})`;
        return t;
      }
      if (n.type === 'inlineMath') return `$${String(n.attrs?.latex ?? '').trim()}$`;
      if (n.type === 'hardBreak') return '  \n';
      if (n.type === 'image') return n.attrs?.src ? `![${String(n.attrs.alt ?? '')}](${String(n.attrs.src)})` : '';
      return enLigne(n.content);
    })
    .join('');
}

function bloc(n: NoeudTiptap): string {
  switch (n.type) {
    case 'paragraph':
      return enLigne(n.content);
    case 'heading': {
      const niveau = Math.min(6, Math.max(1, Number(n.attrs?.level ?? 1)));
      return `${'#'.repeat(niveau)} ${enLigne(n.content)}`;
    }
    case 'blockMath':
      return `$$\n${String(n.attrs?.latex ?? '').trim()}\n$$`;
    case 'codeBlock':
      return `\`\`\`${String(n.attrs?.language ?? '')}\n${(n.content ?? []).map((x) => x.text ?? '').join('')}\n\`\`\``;
    case 'blockquote':
      return blocs(n.content)
        .split('\n')
        .map((l) => `> ${l}`.trimEnd())
        .join('\n');
    case 'horizontalRule':
      return '---';
    case 'bulletList':
    case 'orderedList': {
      const debut = Number(n.attrs?.start ?? 1);
      return (n.content ?? [])
        .map((item, i) => {
          const puce = n.type === 'orderedList' ? `${debut + i}. ` : '- ';
          const corps = blocs(item.content).split('\n');
          return [puce + corps[0], ...corps.slice(1).map((l) => (l ? ' '.repeat(puce.length) + l : l))].join('\n');
        })
        .join('\n');
    }
    case 'table': {
      const lignes = (n.content ?? []).map((r) => (r.content ?? []).map((cell) => blocs(cell.content).replace(/\n+/g, ' ')));
      if (!lignes.length) return '';
      const largeur = Math.max(...lignes.map((l) => l.length));
      const ligne = (l: string[]) => `| ${[...l, ...Array(largeur - l.length).fill('')].join(' | ')} |`;
      return [ligne(lignes[0]), `|${' --- |'.repeat(largeur)}`, ...lignes.slice(1).map(ligne)].join('\n');
    }
    default:
      // Nœud inconnu : son contenu, en blocs s'il en a, sinon en ligne.
      return n.content?.some((x) => x.type && x.type !== 'text') ? blocs(n.content) : enLigne(n.content);
  }
}

function blocs(noeuds: NoeudTiptap[] = []): string {
  return noeuds.map((n) => bloc(n)).filter((x) => x !== '').join('\n\n');
}

export function tiptapEnMarkdown(doc: NoeudTiptap | null | undefined): string {
  if (!doc) return '';
  return blocs(doc.type === 'doc' ? doc.content : [doc]).trim() + '\n';
}
