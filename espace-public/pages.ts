import { FORMATS, type Document, type Format, type Publication, type Site } from './contenu';
import { DESSIN_DU_PDF } from '@/components/icons/icone-pdf';

/**
 * **Les pages de l'espace public** (chantier 0.98) — du HTML écrit à la
 * construction : la page se lit sans script. Le script du site
 * (`commun/site.js`) n'ajoute que la bascule du thème et CodeMirror ; la
 * liseuse a le sien.
 *
 * Pur : des chaînes, depuis le contenu déjà lu et le texte déjà rendu.
 */

export const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Le thème avant le premier rendu : celui qu'on a choisi, sinon celui du
 * système — sans quoi la page clignote. Le même script vit dans
 * `client/site.ts`, qui le suit ensuite.
 */
export const THEME_AVANT_RENDU =
  "<script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}var s=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',s)})()</script>";

const ICONES = {
  retour: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  site: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  lune: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  telecharger: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  suite: '<path d="M5 12h14M12 5l7 7-7 7"/>'
} as const;
export const icone = (nom: keyof typeof ICONES) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nom]}</svg>`;
/** L'icône d'un PDF, celle du socle (`IconePdf`) : un dessin plein. */
const ICONE_PDF = `<svg class="pdf" viewBox="0 0 20 20" aria-hidden="true">${DESSIN_DU_PDF.map((d) => `<path d="${d}"/>`).join('')}</svg>`;

/** La bascule du thème : la lune en clair, le soleil en sombre. */
export const BASCULE_DU_THEME = `<button type="button" class="icone bascule-du-theme" data-bascule-du-theme title="Thème sombre" aria-label="Thème sombre">${icone('lune')}${icone('soleil')}</button>`;

interface Gabarit {
  site: Site;
  titre: string;
  description?: string | null;
  /** La flèche de la barre : où elle mène, et ce qu'elle dit ; `nomme`, le dit aussi à l'écran. */
  retour: { href: string; libelle: string; nomme?: boolean };
  corps: string;
  katex?: boolean;
}

export function page({ site, titre, description, retour, corps, katex }: Gabarit): string {
  const tete = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${echapper(titre === site.nom ? titre : `${titre} — ${site.nom}`)}</title>`,
    description ? `<meta name="description" content="${echapper(description)}">` : '',
    site.icone ? `<link rel="icon" href="${echapper(site.icone)}">` : '',
    site.couleur ? `<meta name="theme-color" content="${echapper(site.couleur)}">` : '',
    THEME_AVANT_RENDU,
    katex ? '<link rel="stylesheet" href="/commun/katex/katex.min.css">' : '',
    '<link rel="stylesheet" href="/commun/site.css">',
    '<link rel="stylesheet" href="/commun/theme.css">',
    '<script type="module" src="/commun/site.js"></script>'
  ].filter(Boolean);
  return `<!doctype html>
<html lang="${echapper(site.langue)}">
<head>
${tete.join('\n')}
</head>
<body>
<header class="barre">
  ${
    retour.nomme
      ? `<a class="icone nomme" href="${echapper(retour.href)}">${icone('retour')}<span>${echapper(retour.libelle)}</span></a>`
      : `<a class="icone" href="${echapper(retour.href)}" title="${echapper(retour.libelle)}" aria-label="${echapper(retour.libelle)}">${icone('retour')}</a>`
  }
  <a class="nom-du-site" href="${echapper(site.accueil)}">${echapper(site.nom)}</a>
  ${BASCULE_DU_THEME}
</header>
<main class="contenu">
${corps}
</main>
</body>
</html>
`;
}

export const adresseDeLaPublication = (p: Pick<Publication, 'id'>) => `/publications/${p.id}`;
/** La page des documents : celle de la publication, ou la sienne quand la publication a un accueil. */
export const adresseDesDocuments = (p: Pick<Publication, 'id' | 'accueil'>) => (p.accueil ? `/publications/${p.id}/documents` : adresseDeLaPublication(p));
/** *Sur site* : le texte d'un document, à l'adresse de son fichier sans `.md`. */
export const adresseDuTexte = (p: Pick<Publication, 'id'>, d: Pick<Document, 'fichier'>) =>
  `/publications/${p.id}/${d.fichier.split('/').map(encodeURIComponent).join('/')}`;
/** L'adresse d'un fichier du dossier de la publication. */
export const adresseDuFichier = (p: Pick<Publication, 'id'>, chemin: string) => `${adresseDeLaPublication(p)}/${chemin.split('/').map(encodeURIComponent).join('/')}`;
/** La clé d'un document dans `documents.json` : ce que la liseuse reçoit. */
export const cleDuDocument = (p: Pick<Publication, 'id'>, d: Pick<Document, 'fichier'>) => `${p.id}/${d.fichier}`;
export const adresseDeLaLecture = (p: Pick<Publication, 'id'>, d: Pick<Document, 'fichier'>, f: Format) =>
  `/publications/lire?d=${encodeURIComponent(cleDuDocument(p, d))}${f === 'unique' ? '' : `&f=${f}`}`;

const libelleDuFormat = (f: Format) => FORMATS.find((x) => x.id === f)?.libelle ?? 'Lire';
const surtitre = (t: string | null) => (t ? `<p class="surtitre">${echapper(t)}</p>` : '');

/** La liste des publications. */
export function pageDesPublications(site: Site, publications: readonly Publication[], descriptions: ReadonlyMap<string, string>): string {
  const cartes = publications.map((p) => {
    const desc = descriptions.get(p.id);
    return `<li><a class="carte" href="${adresseDeLaPublication(p)}">
  ${p.surtitre ? `<span class="surtitre">${echapper(p.surtitre)}</span>` : ''}
  <span class="titre">${echapper(p.titre)}</span>
  ${desc ? `<span class="md-rendu md-texte description">${desc}</span>` : ''}
</a></li>`;
  });
  return page({
    site,
    titre: 'Publications',
    retour: { href: site.accueil, libelle: 'Accueil', nomme: true },
    katex: true,
    corps: `<h1>Publications</h1>\n<ul class="cartes">\n${cartes.join('\n')}\n</ul>`
  });
}

const ligne = (d: Document, actions: string) => `<li class="document">
  <div class="document-nom"><span>${echapper(d.titre)}</span>${d.description ? `<small>${echapper(d.description)}</small>` : ''}</div>
  <div class="formats">${actions}</div>
</li>`;

function ligneDuDocument(p: Publication, d: Document): string {
  // Comme au LMS : le texte d'un document se lit Sur site, ses PDF à côté, dans la liseuse.
  const surSite = d.texte ? `<a class="puce" href="${echapper(adresseDuTexte(p, d))}">${icone('site')}<span>Sur site</span></a>` : '';
  const formats = d.formats
    .map((f) => `<a class="puce" href="${echapper(adresseDeLaLecture(p, d, f.format))}">${ICONE_PDF}<span>${echapper(libelleDuFormat(f.format))}</span></a>`)
    .join('');
  return ligne(d, surSite + formats);
}

/** Un téléchargement : le fichier même, sans la liseuse. */
function ligneDuTelechargement(p: Publication, d: Document): string {
  const formats = d.formats
    .map((f) => `<a class="puce" href="${echapper(adresseDuFichier(p, f.chemin))}" download>${icone('telecharger')}<span>${echapper(libelleDuFormat(f.format))}</span></a>`)
    .join('');
  return ligne(d, formats);
}

/**
 * **Les documents d'une publication**, rangés comme au LMS — les sections
 * dans l'ordre de la fiche. C'est la page de la publication, ou, quand elle
 * a un accueil, une page à part qui en vient.
 */
export function pageDesDocuments(site: Site, p: Publication, description: string | null): string {
  const sections = p.sections
    .map((s) => {
      const tete = s.titre ? `<h2>${echapper(s.titre)}</h2>${s.description ? `<p class="section-description">${echapper(s.description)}</p>` : ''}` : '';
      return `<section class="section">${tete}<ul class="liste">${s.documents.map((d) => ligneDuDocument(p, d)).join('')}</ul></section>`;
    })
    .join('\n');
  if (p.accueil)
    return page({
      site,
      titre: `${p.pageDesDocuments} — ${p.titre}`,
      description: p.description,
      retour: { href: adresseDeLaPublication(p), libelle: 'Présentation', nomme: true },
      katex: true,
      corps: `${surtitre(p.titre)}\n<h1>${echapper(p.pageDesDocuments)}</h1>\n${sections}`
    });
  return page({
    site,
    titre: p.titre,
    description: p.description,
    retour: { href: '/publications', libelle: 'Publications' },
    katex: true,
    corps: `${surtitre(p.surtitre)}
<h1>${echapper(p.titre)}</h1>
${description ? `<div class="md-rendu md-texte description">${description}</div>` : ''}
${sections}`
  });
}

/** **L'accueil d'une publication** : son texte, ses téléchargements, puis le lien vers ses documents. */
export function pageDAccueil(site: Site, p: Publication, html: string): string {
  const telechargements = p.telechargements.length ? `<ul class="liste">${p.telechargements.map((d) => ligneDuTelechargement(p, d)).join('')}</ul>` : '';
  return page({
    site,
    titre: p.titre,
    description: p.description,
    retour: { href: '/publications', libelle: 'Publications' },
    katex: true,
    corps: `${surtitre(p.surtitre)}
<h1>${echapper(p.titre)}</h1>
<article class="md-rendu">
${html}
</article>
${telechargements}
<p class="suite"><a class="bouton" href="${adresseDesDocuments(p)}"><span>${echapper(p.pageDesDocuments)}</span>${icone('suite')}</a></p>`
  });
}

/** **Sur site** : le texte d'un document, rendu. */
export function pageDuTexte(site: Site, p: Publication, d: Document, html: string): string {
  const retour = p.accueil ? { href: adresseDesDocuments(p), libelle: p.pageDesDocuments } : { href: adresseDeLaPublication(p), libelle: p.titre };
  return page({
    site,
    titre: `${d.titre} — ${p.titre}`,
    description: d.description ?? p.description,
    retour,
    katex: true,
    corps: `${surtitre(p.titre)}\n<h1>${echapper(d.titre)}</h1>\n<article class="md-rendu">\n${html}\n</article>`
  });
}
