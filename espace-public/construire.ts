/**
 * **Construire l'espace public** (chantier 0.98) — un site statique, depuis
 * un dossier de contenu hors du dépôt, que nginx sert sans le socle.
 *
 *     npx tsx espace-public/construire.ts --contenu <dossier> --sortie <dossier>
 *
 * Le contenu :
 *
 *     site.yaml                 nom, accueil, langue, couleur, icone, preambule
 *     theme.css                 les couleurs et les polices du site (facultatif)
 *     accueil/                  recopié tel quel à la racine
 *     publications/<id>/        publication.md (la fiche), ses textes .md, ses PDF, ses images
 *
 * La sortie ne reçoit que ce que la construction écrit. Ce qu'elle a écrit
 * la fois d'avant et n'écrit plus s'efface (`.espace-public.json`) ; le
 * reste du dossier — une page posée à la main — ne se touche jamais.
 *
 * Tout se construit à part, puis se recopie : une erreur de contenu laisse
 * le site en ligne tel qu'il était.
 */
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { parse as lireYaml } from 'yaml';
import { build } from 'esbuild';
import { ErreurDeContenu, FORMATS, lireLaPublication, lireLeSite, rangerLesPublications, type Publication } from './contenu';
import { adresseDesDocuments, adresseDuFichier, BASCULE_DU_THEME, cleDuDocument, pageDAccueil, pageDesDocuments, pageDesPublications, pageDuTexte, THEME_AVANT_RENDU } from './pages';
import { pageDeLaLiseuse } from './liseuse';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const RACINE = path.resolve(ICI, '..');
const MODULES = path.join(RACINE, 'node_modules');
const MANIFESTE = '.espace-public.json';

function argument(nom: string): string {
  const i = process.argv.indexOf(`--${nom}`);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  if (!v) {
    console.error('usage : construire.ts --contenu <dossier> --sortie <dossier>');
    process.exit(2);
  }
  return path.resolve(v);
}

/** Les fichiers d'un dossier, en chemins relatifs (`/`), sous-dossiers compris ; ce qui commence par un point n'en est pas. */
async function fichiersDe(dossier: string, sous = ''): Promise<string[]> {
  const entrees = await fs.readdir(path.join(dossier, sous), { withFileTypes: true }).catch(() => []);
  const tous: string[] = [];
  for (const e of entrees) {
    if (e.name.startsWith('.')) continue;
    const rel = sous ? `${sous}/${e.name}` : e.name;
    if (e.isDirectory()) tous.push(...(await fichiersDe(dossier, rel)));
    else if (e.isFile()) tous.push(rel);
  }
  return tous.sort();
}

async function ecrire(base: string, rel: string, contenu: string | Buffer) {
  const cible = path.join(base, rel);
  await fs.mkdir(path.dirname(cible), { recursive: true });
  await fs.writeFile(cible, contenu);
}

async function copier(source: string, base: string, rel: string) {
  const cible = path.join(base, rel);
  await fs.mkdir(path.dirname(cible), { recursive: true });
  await fs.copyFile(source, cible);
}

async function principal() {
  const contenu = argument('contenu');
  const sortie = argument('sortie');

  // DOMPurify et la numérotation des encadrés veulent un DOM : celui de jsdom, posé avant le rendu.
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, Node: dom.window.Node, DocumentFragment: dom.window.DocumentFragment });
  const { rendreMarkdown, numeroterLesEncadres } = await import('@/lib/lms/rendu-markdown');
  const { ENCADRES_INTEGRES, feuilleDesEncadres } = await import('@/lib/lms/encadres');
  const { lesCommandes, enMacros, PREAMBULE_PAR_DEFAUT } = await import('@/lib/lms/preambule');

  const brut = lireYaml(await fs.readFile(path.join(contenu, 'site.yaml'), 'utf8')) as Record<string, unknown> | null;
  const site = lireLeSite(brut);
  const macros = enMacros(lesCommandes(brut?.preambule) ?? [...PREAMBULE_PAR_DEFAUT]);

  const rendre = (texte: string, images?: ReadonlyMap<string, string>) => {
    const boite = dom.window.document.createElement('div');
    boite.innerHTML = rendreMarkdown(texte, { macros, images, liens: images });
    numeroterLesEncadres(boite, ENCADRES_INTEGRES);
    return boite.innerHTML;
  };

  const chantier = await fs.mkdtemp(path.join(tmpdir(), 'espace-public-'));
  const ecrits: string[] = [];
  const poser = async (rel: string, c: string | Buffer) => (await ecrire(chantier, rel, c), ecrits.push(rel));
  const recopier = async (src: string, rel: string) => (await copier(src, chantier, rel), ecrits.push(rel));

  try {
    // — L'accueil, tel quel —
    const accueil = path.join(contenu, 'accueil');
    for (const rel of await fichiersDe(accueil)) await recopier(path.join(accueil, rel), rel);

    // — Les publications —
    const dossierDesPublications = path.join(contenu, 'publications');
    const ids = (await fs.readdir(dossierDesPublications, { withFileTypes: true }).catch(() => []))
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const publications: Publication[] = [];
    const descriptions = new Map<string, string>();
    const documents: Record<string, unknown> = {};
    for (const id of ids) {
      const dossier = path.join(dossierDesPublications, id);
      const fiche = await fs.readFile(path.join(dossier, 'publication.md'), 'utf8').catch(() => null);
      if (fiche === null) continue;
      const fichiers = await fichiersDe(dossier);
      const p = lireLaPublication(id, fiche, new Set(fichiers));
      publications.push(p);

      const joints = fichiers.filter((f) => !/\.md$/i.test(f));
      for (const rel of joints) await recopier(path.join(dossier, rel), `publications/${id}/${rel}`);
      // `![](figure.png)` et `[le PDF](sujet.pdf)` : un fichier du dossier, par son nom.
      // Par son chemin, et par son nom seul (`![[figure.svg]]` dans un texte d'un sous-dossier), comme au LMS.
      const images = new Map<string, string>();
      for (const rel of joints) images.set(rel, adresseDuFichier(p, rel));
      for (const rel of joints) if (!images.has(path.posix.basename(rel))) images.set(path.posix.basename(rel), adresseDuFichier(p, rel));

      const description = p.description ? rendre(p.description) : null;
      if (description) descriptions.set(id, description);
      if (p.accueil) {
        await poser(`publications/${id}.html`, pageDAccueil(site, p, rendre(await fs.readFile(path.join(dossier, p.accueil), 'utf8'), images)));
        await poser(`publications/${id}/documents.html`, pageDesDocuments(site, p, description));
      } else await poser(`publications/${id}.html`, pageDesDocuments(site, p, description));
      for (const s of p.sections)
        for (const d of s.documents) {
          if (d.texte) {
            const source = await fs.readFile(path.join(dossier, d.texte), 'utf8');
            await poser(`publications/${id}/${d.fichier}.html`, pageDuTexte(site, p, d, rendre(source, images)));
          }
          if (!d.formats.length) continue;
          documents[cleDuDocument(p, d)] = {
            titre: d.titre,
            publication: { titre: p.accueil ? p.pageDesDocuments : p.titre, adresse: adresseDesDocuments(p) },
            formats: d.formats.map((f) => ({
              format: f.format,
              libelle: FORMATS.find((x) => x.id === f.format)?.libelle ?? null,
              adresse: adresseDuFichier(p, f.chemin)
            }))
          };
        }
    }
    const rangees = rangerLesPublications(publications);
    await poser('publications.html', pageDesPublications(site, rangees, descriptions));
    await poser('publications/lire.html', pageDeLaLiseuse(site));
    await poser('publications/documents.json', JSON.stringify(documents));

    // — Le commun : feuilles, scripts, KaTeX, pdf.js —
    const feuille = [
      await fs.readFile(path.join(ICI, 'site.css'), 'utf8'),
      '/* — Le rendu du socle (components/lms/editeur/editeur.css) — */',
      await fs.readFile(path.join(RACINE, 'components/lms/editeur/editeur.css'), 'utf8'),
      feuilleDesEncadres([...ENCADRES_INTEGRES])
    ].join('\n');
    await poser('commun/site.css', feuille);
    await poser('commun/theme.css', (await fs.readFile(path.join(contenu, 'theme.css'), 'utf8').catch(() => '')) || '/* Le thème du site : aucun. */\n');
    await poser('commun/pdf_viewer.css', await fs.readFile(path.join(MODULES, 'pdfjs-dist/legacy/web/pdf_viewer.css')));
    for (const rel of await fichiersDe(path.join(MODULES, 'pdfjs-dist/legacy/web/images'))) await recopier(path.join(MODULES, 'pdfjs-dist/legacy/web/images', rel), `commun/images/${rel}`);
    await recopier(path.join(MODULES, 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'), 'commun/pdf.worker.js');
    await recopier(path.join(MODULES, 'katex/dist/katex.min.css'), 'commun/katex/katex.min.css');
    for (const rel of await fichiersDe(path.join(MODULES, 'katex/dist/fonts'))) await recopier(path.join(MODULES, 'katex/dist/fonts', rel), `commun/katex/fonts/${rel}`);

    const paquet = await build({
      entryPoints: { site: path.join(ICI, 'client/site.ts'), liseuse: path.join(ICI, 'client/liseuse.ts') },
      bundle: true,
      format: 'esm',
      splitting: true,
      minify: true,
      target: ['es2020'],
      // `.js` et non `.mjs` : le `mime.types` de nginx ne connaît pas le second.
      outExtension: { '.js': '.js' },
      chunkNames: 'morceaux/[name]-[hash]',
      outdir: path.join(chantier, 'commun'),
      write: false,
      logLevel: 'warning',
      alias: { '@': RACINE }
    });
    for (const f of paquet.outputFiles) await poser(path.relative(chantier, f.path), Buffer.from(f.contents));

    // — L'accueil prend la bascule du thème, s'il lui fait sa place —
    for (const rel of ecrits.filter((r) => /\.html$/i.test(r) && !r.startsWith('publications') && !r.startsWith('commun/'))) {
      const html = await fs.readFile(path.join(chantier, rel), 'utf8');
      if (!html.includes('<!-- espace-public:bascule -->')) continue;
      const pose = html
        .replace('<!-- espace-public:theme -->', `${THEME_AVANT_RENDU}\n<script type="module" src="/commun/site.js"></script>`)
        .replace('<!-- espace-public:bascule -->', BASCULE_DU_THEME);
      await fs.writeFile(path.join(chantier, rel), pose);
    }

    // — La recopie, puis le ménage de ce qu'on avait écrit et qu'on n'écrit plus —
    const avant = JSON.parse(await fs.readFile(path.join(sortie, MANIFESTE), 'utf8').catch(() => '[]')) as string[];
    for (const rel of ecrits) await copier(path.join(chantier, rel), sortie, rel);
    const garde = new Set(ecrits);
    let effaces = 0;
    for (const rel of avant) {
      if (garde.has(rel) || rel.includes('..')) continue;
      await fs.rm(path.join(sortie, rel), { force: true });
      effaces++;
    }
    await fs.writeFile(path.join(sortie, MANIFESTE), JSON.stringify(ecrits.sort(), null, 1));
    console.log(`${rangees.length} publication(s), ${Object.keys(documents).length} document(s), ${ecrits.length} fichier(s) écrits, ${effaces} effacé(s) → ${sortie}`);
  } finally {
    await fs.rm(chantier, { recursive: true, force: true });
  }
}

principal().catch((e) => {
  console.error(e instanceof ErreurDeContenu ? `contenu : ${e.message}` : e);
  process.exit(1);
});
