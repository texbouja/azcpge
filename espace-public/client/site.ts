/**
 * **Le script du site** (chantier 0.98) : la bascule du thème, et
 * CodeMirror sur les blocs de code d'un texte rendu. La page se lit sans
 * lui.
 */
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { syntaxHighlighting, type LanguageSupport } from '@codemirror/language';
import { classHighlighter } from '@lezer/highlight';

// — Le thème : celui qu'on a choisi, sinon celui du système —
const racine = document.documentElement;
const choisi = (): string | null => {
  try {
    return localStorage.getItem('theme');
  } catch {
    return null;
  }
};
const systeme = window.matchMedia('(prefers-color-scheme: dark)');
const poser = () => {
  const t = choisi();
  const sombre = t === 'dark' || (t !== 'light' && systeme.matches);
  racine.classList.toggle('dark', sombre);
  for (const b of document.querySelectorAll<HTMLElement>('[data-bascule-du-theme]')) {
    const libelle = sombre ? 'Thème clair' : 'Thème sombre';
    b.title = libelle;
    b.setAttribute('aria-label', libelle);
  }
};
systeme.addEventListener('change', poser);
window.addEventListener('storage', (e) => e.key === 'theme' && poser());
document.addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest('[data-bascule-du-theme]');
  if (!b) return;
  const sombre = !racine.classList.contains('dark');
  try {
    // Revenir au thème du système, c'est oublier le choix.
    if (sombre === systeme.matches) localStorage.removeItem('theme');
    else localStorage.setItem('theme', sombre ? 'dark' : 'light');
  } catch {
    /* rien */
  }
  poser();
  // Sans stockage, le choix vaut pour la page.
  racine.classList.toggle('dark', sombre);
});
poser();

// — Les blocs de code : CodeMirror, en lecture seule —
const LANGUES: Record<string, () => Promise<LanguageSupport>> = {
  python: () => import('@codemirror/lang-python').then((m) => m.python()),
  py: () => import('@codemirror/lang-python').then((m) => m.python()),
  markdown: () => import('@codemirror/lang-markdown').then((m) => m.markdown()),
  md: () => import('@codemirror/lang-markdown').then((m) => m.markdown()),
  yaml: () => import('@codemirror/lang-yaml').then((m) => m.yaml()),
  javascript: () => import('@codemirror/lang-javascript').then((m) => m.javascript()),
  js: () => import('@codemirror/lang-javascript').then((m) => m.javascript()),
  html: () => import('@codemirror/lang-html').then((m) => m.html()),
  css: () => import('@codemirror/lang-css').then((m) => m.css())
};

async function monter(pre: HTMLPreElement) {
  const code = pre.querySelector('code');
  if (!code) return;
  const langue = /\blanguage-([\w-]+)/.exec(code.className)?.[1]?.toLowerCase();
  const charger = langue ? LANGUES[langue] : undefined;
  if (!charger) return;
  const support = await charger().catch(() => null);
  if (!support) return;
  const boite = document.createElement('div');
  boite.className = 'md-cellule-montee';
  pre.replaceWith(boite);
  new EditorView({
    parent: boite,
    state: EditorState.create({
      doc: (code.textContent ?? '').replace(/\n$/, ''),
      extensions: [
        support,
        // Des classes `tok-*`, que la feuille colore en clair et en sombre.
        syntaxHighlighting(classHighlighter),
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.lineWrapping
      ]
    })
  });
}

for (const pre of document.querySelectorAll<HTMLPreElement>('.md-rendu pre')) void monter(pre);
