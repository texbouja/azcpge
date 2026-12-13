import { BASCULE_DU_THEME, echapper, THEME_AVANT_RENDU } from './pages';
import type { Site } from './contenu';

/**
 * **La page de la liseuse** (chantier 0.98) — une seule pour tous les
 * documents : `?d=<publication>/<fichier>` dit lequel, `&f=` le format.
 * Le script (`client/liseuse.ts`) lit `documents.json` et y pose le
 * document ; pdf.js fait le reste, comme dans la liseuse du socle.
 */

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const bouton = (id: string, titre: string, d: string, extra = '') =>
  `<button class="icone" id="${id}" type="button" title="${echapper(titre)}" aria-label="${echapper(titre)}"${extra}>${svg(d)}</button>`;

export function pageDeLaLiseuse(site: Site): string {
  return `<!doctype html>
<html lang="${echapper(site.langue)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(site.nom)}</title>
${site.icone ? `<link rel="icon" href="${echapper(site.icone)}">` : ''}
${site.couleur ? `<meta name="theme-color" content="${echapper(site.couleur)}">` : ''}
<meta name="robots" content="noindex">
${THEME_AVANT_RENDU}
<link rel="stylesheet" href="/commun/pdf_viewer.css">
<link rel="stylesheet" href="/commun/site.css">
<link rel="stylesheet" href="/commun/theme.css">
<script type="module" src="/commun/site.js"></script>
<script type="module" src="/commun/liseuse.js"></script>
</head>
<body class="liseuse">
<header class="barre">
  <a class="icone nomme" id="retour" href="/publications" title="Publications" aria-label="Publications">${svg('<path d="m12 19-7-7 7-7M19 12H5"/>')}<span id="retour-libelle">Publications</span></a>
  ${bouton('sommaire-bouton', 'Sommaire', '<path d="M21 12h-8M21 6H8M21 18h-8M3 6v4c0 1.1.9 2 2 2h3M3 10v6c0 1.1.9 2 2 2h3"/>', ' aria-expanded="false" hidden')}
  <span class="titre" id="titre"></span>
  <select id="format" aria-label="Format" title="Format" hidden></select>
  <span class="numero">
    <input id="page" type="text" inputmode="numeric" value="1" aria-label="Page">
    <span id="pages">/ –</span>
  </span>
  <span class="zoom">
    ${bouton('moins', 'Réduire', '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M8 11h6"/>')}
    <select id="echelle" aria-label="Zoom" title="Zoom">
      <option value="auto">Auto</option>
      <option value="page-width">Largeur</option>
      <option value="page-fit">Page</option>
      <option value="0.75">75 %</option>
      <option value="1">100 %</option>
      <option value="1.25">125 %</option>
      <option value="1.5">150 %</option>
      <option value="2">200 %</option>
      <option value="3">300 %</option>
      <option id="echelle-libre" value="libre" hidden></option>
    </select>
    ${bouton('plus', 'Agrandir', '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>')}
  </span>
  ${bouton('chercher-bouton', 'Rechercher', '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', ' aria-pressed="false"')}
  ${bouton('plein-ecran', 'Plein écran', '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>')}
  <a class="icone" id="telecharger" href="#" download title="Télécharger" aria-label="Télécharger">${svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>')}</a>
  ${BASCULE_DU_THEME}
</header>
<form class="recherche" id="recherche" hidden>
  <input id="recherche-texte" type="search" placeholder="Rechercher" aria-label="Rechercher">
  <span id="recherche-compte" aria-live="polite"></span>
  ${bouton('precedent', 'Précédent', '<path d="m18 15-6-6-6 6"/>')}
  <button class="icone" id="suivant" type="submit" title="Suivant" aria-label="Suivant">${svg('<path d="m6 9 6 6 6-6"/>')}</button>
  ${bouton('recherche-fermer', 'Fermer', '<path d="M18 6 6 18M6 6l12 12"/>')}
</form>
<div class="corps">
  <nav class="sommaire" id="sommaire" aria-label="Sommaire" hidden><ol id="sommaire-liste"></ol></nav>
  <div class="zone">
    <div id="conteneur"><div id="visionneuse" class="pdfViewer"></div></div>
    <p class="chargement" id="chargement">Chargement…</p>
  </div>
</div>
</body>
</html>
`;
}
