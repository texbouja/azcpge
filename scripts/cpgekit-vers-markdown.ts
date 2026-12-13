/**
 * **Un sujet cpgekit en `Sujet.md`** (chantier 0.64) — la source d'un sujet
 * (fichier esclave de `cpgedev`), et son maître pour les réglages ; la fiche
 * en ligne de commande. Le titre vient de `\devoir` s'il n'est pas donné.
 *
 *   npx tsx scripts/cpgekit-vers-markdown.ts xens/xens2026mpa.tex \
 *     --maitre master.tex -o Sujet.md \
 *     --fiche concours=X-ENS --fiche filiere=MP --fiche session=2026 \
 *     --fiche "epreuve=Math A" --fiche redacteur=prenom.nom@centre \
 *     --fiche "chapitres=Réduction des endomorphismes et des matrices carrées;…"
 *
 * Un corrigé à part (`\begin{corrige}`, des `\xsol`) se donne par
 * `--corrige 2020DS3-cor.tex` : chaque solution va sous sa question.
 *
 * `--sans-fiche` : le texte seul, sans en-tête (un texte *Sur site* de
 * l'espace public, 0.98). `--figures <dossier>` : chaque figure TikZ y
 * devient une source autonome (`<sujet>-figure-<n>.tex`, classe
 * `standalone`), à compiler en `<sujet>-figure-<n>.svg`, le nom que le
 * texte inclut.
 *
 * Rien ne s'écrit si une commande est inconnue ou si une formule échoue dans
 * KaTeX : le relevé le dit, et la sortie est 1.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { stringify } from 'yaml';
import { convertir, lireLesReglages } from '@/lib/cpgekit/document';
import { rendreMarkdown } from '@/lib/lms/rendu-markdown';

const args = process.argv.slice(2);
let source: string | null = null;
let maitre: string | null = null;
let corrige: string | null = null;
let sortie: string | null = null;
let sansFiche = false;
let figures: string | null = null;
const fiche: Record<string, unknown> = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--maitre') maitre = args[++i];
  else if (a === '--corrige') corrige = args[++i];
  else if (a === '-o') sortie = args[++i];
  else if (a === '--sans-fiche') sansFiche = true;
  else if (a === '--figures') figures = args[++i];
  else if (a === '--fiche') {
    const [cle, ...v] = args[++i].split('=');
    const valeur = v.join('=');
    fiche[cle] = cle === 'chapitres' ? valeur.split(';').map((x) => x.trim()).filter(Boolean) : cle === 'session' ? Number(valeur) : valeur;
  } else source = a;
}
if (!source) {
  console.error('usage : cpgekit-vers-markdown.ts <source.tex> [--maitre master.tex] [--corrige cor.tex] [-o Sujet.md] [--fiche cle=valeur]…');
  process.exit(2);
}

const texte = readFileSync(source, 'utf8');
const cor = corrige ? readFileSync(corrige, 'utf8') : undefined;
const base = path.basename(sortie ?? source, path.extname(sortie ?? source));
const c = convertir(texte, { reglages: lireLesReglages(maitre ? readFileSync(maitre, 'utf8') : '', texte), corrige: cor, nomDeFigure: (n) => `${base}-figure-${n}.svg` });
if (c.titre && !fiche.titre) fiche.titre = c.titre;

// Ce que KaTeX refuse, tel que la visionneuse le montrerait.
const html = rendreMarkdown(c.markdown);
const erreurs = [...html.matchAll(/class="katex-error" title="([^"]*)"/g)].map((m) => m[1]);
const ordre = ['concours', 'filiere', 'session', 'epreuve', 'titre', 'redacteur', 'chapitres'];
const entete = stringify(Object.fromEntries(ordre.filter((k) => k in fiche).map((k) => [k, fiche[k]])), { lineWidth: 0 });

console.error(`${source} : ${c.markdown.length} caractères, ${erreurs.length} formule(s) refusée(s), ${c.inconnues.size} commande(s) inconnue(s)`);
for (const [k, n] of c.inconnues) console.error(`  ? \\${k} ×${n}`);
for (const e of erreurs) console.error(`  ! ${e}`);
if (cor) console.error(`  ${c.solutions.posees} solution(s) posée(s), ${c.solutions.restantes} sans question`);
if (c.figures.length) console.error(`  ${c.figures.length} figure(s)${figures ? ` → ${figures}` : ', sans --figures : non écrites'}`);
if (erreurs.length || c.inconnues.size || c.solutions.restantes) process.exit(1);

/** Une figure, compilable seule : la classe `standalone`, et les ensembles usuels. */
const autonome = (tikz: string) => `\\documentclass[tikz,border=3pt]{standalone}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{amsmath,amssymb}
\\providecommand{\\N}{\\mathbb{N}}\\providecommand{\\Z}{\\mathbb{Z}}\\providecommand{\\Q}{\\mathbb{Q}}
\\providecommand{\\R}{\\mathbb{R}}\\providecommand{\\C}{\\mathbb{C}}
\\begin{document}
${tikz}
\\end{document}
`;
if (figures) {
  mkdirSync(figures, { recursive: true });
  for (const f of c.figures) writeFileSync(path.join(figures, f.nom.replace(/\.svg$/, '.tex')), autonome(f.source));
}

const md = sansFiche ? c.markdown : `---\n${entete}---\n\n${c.markdown}`;
if (sortie) writeFileSync(sortie, md);
else process.stdout.write(md);
