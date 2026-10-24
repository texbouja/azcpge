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
    // **Une inclusion du dépôt de la séance** (0.22.9) : un bloc, que le
    // bouton *Insérer un fichier* pose dans le texte riche.
    case 'inclusion':
      return n.attrs?.nom ? `![[${String(n.attrs.nom)}${n.attrs.page ? `#${Number(n.attrs.page)}` : ''}${n.attrs.taille ? `|${String(n.attrs.taille)}` : ''}]]` : '';
    case 'codeBlock':
      return `\`\`\`${String(n.attrs?.language ?? '')}\n${(n.content ?? []).map((x) => x.text ?? '').join('')}\n\`\`\``;
    case 'blockquote':
      return (
        blocs(n.content)
          .split('\n')
          .map((l) => `> ${l}`.trimEnd())
          .join('\n')
          // Le marqueur d'un encadré (0.32.2) n'est pas du texte à échapper.
          .replace(/^((?:> )+)\\\[!([A-Za-z0-9-]+)\\\]([+-]?)/, '$1[!$2]$3')
      );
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

// ─── Du Markdown au texte riche ──────────────────────────────────────────────
//
// **L'inverse exact de ce qui précède**, pour que l'aller-retour entre les deux
// modes rende ce qu'il a reçu : sans lui, le Markdown entrait tel quel dans
// l'éditeur, échappements compris, et chaque passage en ajoutait une couche
// (`$` → `\$` → `\\\$`…). On lit la grammaire qu'écrit `tiptapEnMarkdown` —
// titres, listes, citations, code, tableaux, gras, italique, barré, liens,
// images, formules `$…$` et `$$…$$`, échappements. Ce qu'on ne reconnaît pas
// reste du texte : rien ne se perd.

type Marque = { type: string; attrs?: Record<string, unknown> };

const texteDe = (text: string, marks: Marque[]): NoeudTiptap => (marks.length ? { type: 'text', text, marks } : { type: 'text', text });

/** La fermeture d'un délimiteur à partir de `debut`, hors caractère échappé. */
function fermeture(s: string, delim: string, debut: number): number {
  for (let i = debut; i <= s.length - delim.length; i++) {
    if (s[i] === '\\') {
      i++;
      continue;
    }
    if (s.startsWith(delim, i) && i > debut) return i;
  }
  return -1;
}

/** Le texte entre crochets équilibrés, à partir de `[` en `debut` : l'indice du `]`. */
function crochet(s: string, debut: number): number {
  let profondeur = 0;
  for (let i = debut; i < s.length; i++) {
    if (s[i] === '\\') {
      i++;
      continue;
    }
    if (s[i] === '[') profondeur++;
    if (s[i] === ']' && --profondeur === 0) return i;
  }
  return -1;
}

function enNoeuds(s: string, marks: Marque[] = []): NoeudTiptap[] {
  const sortie: NoeudTiptap[] = [];
  let tampon = '';
  const vider = () => {
    if (tampon) sortie.push(texteDe(tampon, marks));
    tampon = '';
  };
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length && /[\\`*_[\]#<>$|~!()+\-.{}]/.test(s[i + 1])) {
      tampon += s[i + 1];
      i += 2;
      continue;
    }
    if (c === '\n') {
      // Deux espaces (ou une barre) en fin de ligne : un saut forcé ; sinon, un espace.
      if (tampon.endsWith('  ')) {
        tampon = tampon.replace(/ +$/, '');
        vider();
        sortie.push({ type: 'hardBreak' });
      } else tampon = tampon.replace(/ +$/, '') + ' ';
      i++;
      continue;
    }
    if (c === '`') {
      const fin = s.indexOf('`', i + 1);
      if (fin > i + 1) {
        vider();
        sortie.push(texteDe(s.slice(i + 1, fin), [...marks, { type: 'code' }]));
        i = fin + 1;
        continue;
      }
    }
    if (c === '$' && s[i + 1] !== '$') {
      const fin = fermeture(s, '$', i + 1);
      if (fin > i + 1 && !s.slice(i + 1, fin).includes('\n')) {
        vider();
        sortie.push({ type: 'inlineMath', attrs: { latex: s.slice(i + 1, fin) } });
        i = fin + 1;
        continue;
      }
    }
    if (c === '!' && s[i + 1] === '[') {
      const fin = crochet(s, i + 1);
      const m = fin > 0 ? /^\(([^)\s]+)\)/.exec(s.slice(fin + 1)) : null;
      if (m) {
        vider();
        sortie.push({ type: 'image', attrs: { src: m[1], alt: s.slice(i + 2, fin) } });
        i = fin + 1 + m[0].length;
        continue;
      }
    }
    if (c === '[') {
      const fin = crochet(s, i);
      const m = fin > 0 ? /^\(([^)\s]+)\)/.exec(s.slice(fin + 1)) : null;
      if (m) {
        vider();
        sortie.push(...enNoeuds(s.slice(i + 1, fin), [...marks, { type: 'link', attrs: { href: m[1] } }]));
        i = fin + 1 + m[0].length;
        continue;
      }
    }
    const paire = (['**', '~~', '__'] as const).find((d) => s.startsWith(d, i));
    const delim = paire ?? (c === '*' || c === '_' ? c : null);
    if (delim) {
      const fin = fermeture(s, delim, i + delim.length);
      if (fin > 0 && s[i + delim.length] !== ' ') {
        const type = delim === '~~' ? 'strike' : delim.length === 2 ? 'bold' : 'italic';
        vider();
        sortie.push(...enNoeuds(s.slice(i + delim.length, fin), [...marks, { type }]));
        i = fin + delim.length;
        continue;
      }
    }
    tampon += c;
    i++;
  }
  vider();
  // Deux textes voisins de mêmes marques n'en font qu'un.
  return sortie.reduce<NoeudTiptap[]>((acc, n) => {
    const avant = acc[acc.length - 1];
    if (avant?.type === 'text' && n.type === 'text' && JSON.stringify(avant.marks ?? []) === JSON.stringify(n.marks ?? [])) {
      avant.text = (avant.text ?? '') + (n.text ?? '');
    } else acc.push(n);
    return acc;
  }, []);
}

const paragraphe = (s: string): NoeudTiptap => {
  const content = enNoeuds(s.trim());
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};

const PUCE = /^(\s*)([-*+]|\d+[.)])\s+/;
const CELLULES = (ligne: string) =>
  ligne
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim());

function lireBlocs(lignes: string[]): NoeudTiptap[] {
  const sortie: NoeudTiptap[] = [];
  let i = 0;
  const debutDeBloc = (l: string) => /^(#{1,6}\s|```|\$\$|>|(-{3,}|\*{3,})\s*$|\|)/.test(l.trim()) || PUCE.test(l);
  while (i < lignes.length) {
    const l = lignes[i];
    const t = l.trim();
    if (!t) {
      i++;
      continue;
    }
    if (t.startsWith('```')) {
      const langue = t.slice(3).trim();
      const corps: string[] = [];
      for (i++; i < lignes.length && !lignes[i].trim().startsWith('```'); i++) corps.push(lignes[i]);
      i++;
      const text = corps.join('\n');
      sortie.push({ type: 'codeBlock', attrs: { language: langue || null }, ...(text ? { content: [{ type: 'text', text }] } : {}) });
      continue;
    }
    if (t.startsWith('$$')) {
      const seule = /^\$\$(.+)\$\$$/.exec(t);
      if (seule) {
        sortie.push({ type: 'blockMath', attrs: { latex: seule[1].trim() } });
        i++;
        continue;
      }
      const corps: string[] = [t.slice(2)];
      for (i++; i < lignes.length && !lignes[i].trim().endsWith('$$'); i++) corps.push(lignes[i]);
      if (i < lignes.length) corps.push(lignes[i].trim().slice(0, -2));
      i++;
      sortie.push({ type: 'blockMath', attrs: { latex: corps.join('\n').trim() } });
      continue;
    }
    // Une inclusion seule sur sa ligne redevient le bloc qu'écrit *Insérer
    // un fichier* (0.32) : un document passe d'un éditeur à l'autre sans la perdre.
    const inclusion = /^!\[\[([^\]#|\n]+?)(?:#(\d+))?(?:\|([^\]\n]*))?\]\]$/.exec(t);
    if (inclusion) {
      // La taille se garde telle qu'écrite (0.32.12) : l'éditeur ne la perd pas en enregistrant.
      sortie.push({ type: 'inclusion', attrs: { nom: inclusion[1].trim(), page: inclusion[2] ? Number(inclusion[2]) : null, taille: inclusion[3]?.trim() || null } });
      i++;
      continue;
    }
    // Un commentaire (la source d'une planche de la banque) n'a pas de nœud riche : il ne se montre pas.
    if (/^<!--.*-->$/.test(t)) {
      i++;
      continue;
    }
    const titre = /^(#{1,6})\s+(.*)$/.exec(t);
    if (titre) {
      sortie.push({ type: 'heading', attrs: { level: titre[1].length }, content: enNoeuds(titre[2].replace(/\s+#+\s*$/, '')) });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      sortie.push({ type: 'horizontalRule' });
      i++;
      continue;
    }
    if (t.startsWith('>')) {
      const corps: string[] = [];
      for (; i < lignes.length && lignes[i].trim().startsWith('>'); i++) corps.push(lignes[i].trim().replace(/^>\s?/, ''));
      // Le titre d'un encadré (0.32.2) est sa ligne à lui : collé au contenu, il l'avalerait.
      if (/^\[![A-Za-z0-9-]+\][+-]?/.test(corps[0] ?? '') && corps[1]?.trim()) corps.splice(1, 0, '');
      sortie.push({ type: 'blockquote', content: lireBlocs(corps) });
      continue;
    }
    if (t.startsWith('|') && i + 1 < lignes.length && /^\|?\s*:?-{3,}/.test(lignes[i + 1].trim())) {
      const rangs = [CELLULES(l)];
      for (i += 2; i < lignes.length && lignes[i].trim().startsWith('|'); i++) rangs.push(CELLULES(lignes[i]));
      sortie.push({
        type: 'table',
        content: rangs.map((r, n) => ({
          type: 'tableRow',
          content: r.map((cell) => ({ type: n === 0 ? 'tableHeader' : 'tableCell', content: [paragraphe(cell)] }))
        }))
      });
      continue;
    }
    const puce = PUCE.exec(l);
    if (puce) {
      const ordonnee = /\d/.test(puce[2]);
      const retrait = puce[1].length;
      const items: string[][] = [];
      while (i < lignes.length) {
        const m = PUCE.exec(lignes[i]);
        if (m && m[1].length === retrait && /\d/.test(m[2]) === ordonnee) {
          items.push([lignes[i].slice(m[0].length)]);
          i++;
          continue;
        }
        // La suite d'un élément : en retrait, ou une ligne vide suivie d'un retrait.
        const suivante = lignes[i];
        if (items.length && suivante.trim() && /^\s/.test(suivante) && (suivante.length - suivante.trimStart().length) > retrait) {
          items[items.length - 1].push(suivante.slice(Math.min(suivante.length - suivante.trimStart().length, retrait + 2 + (ordonnee ? 1 : 0))));
          i++;
          continue;
        }
        const apres = lignes[i + 1] ?? '';
        if (items.length && !suivante.trim() && apres.trim() && apres.length - apres.trimStart().length > retrait) {
          items[items.length - 1].push('');
          i++;
          continue;
        }
        break;
      }
      const debut = ordonnee ? Number(/\d+/.exec(puce[2])?.[0] ?? 1) : 1;
      sortie.push({
        type: ordonnee ? 'orderedList' : 'bulletList',
        ...(ordonnee ? { attrs: { start: debut } } : {}),
        content: items.map((corps) => ({ type: 'listItem', content: lireBlocs(corps) }))
      });
      continue;
    }
    const corps: string[] = [];
    for (; i < lignes.length && lignes[i].trim() && !(corps.length && debutDeBloc(lignes[i])); i++) corps.push(lignes[i]);
    sortie.push(paragraphe(corps.join('\n')));
  }
  return sortie;
}

export function markdownEnTiptap(markdown: string): NoeudTiptap {
  const content = lireBlocs(markdown.replace(/\r\n?/g, '\n').split('\n'));
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}
