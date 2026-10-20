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
 * Rien ne s'écrit si une commande est inconnue ou si une formule échoue dans
 * KaTeX : le relevé le dit, et la sortie est 1.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';
import { convertir, lireLesReglages } from '@/lib/cpgekit/document';
import { rendreMarkdown } from '@/lib/lms/rendu-markdown';

const args = process.argv.slice(2);
let source: string | null = null;
let maitre: string | null = null;
let corrige: string | null = null;
let sortie: string | null = null;
const fiche: Record<string, unknown> = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--maitre') maitre = args[++i];
  else if (a === '--corrige') corrige = args[++i];
  else if (a === '-o') sortie = args[++i];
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
const c = convertir(texte, { reglages: lireLesReglages(maitre ? readFileSync(maitre, 'utf8') : '', texte), corrige: cor });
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
if (erreurs.length || c.inconnues.size || c.solutions.restantes) process.exit(1);

const md = `---\n${entete}---\n\n${c.markdown}`;
if (sortie) writeFileSync(sortie, md);
else process.stdout.write(md);
