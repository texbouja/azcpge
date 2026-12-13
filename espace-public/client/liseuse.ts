/**
 * **La liseuse de l'espace public** (chantier 0.98) — celle du socle, sans
 * le socle : pdf.js dessine les pages à l'approche de la vue, pose le
 * calque de texte et celui des liens, cherche et surligne, mène aux
 * destinations ; le sommaire est celui du socle (`sommaireDuPdf`).
 *
 * La page n'y met que la barre, le format, le zoom, le plein écran, et la
 * page où l'on s'est arrêté, gardée dans le navigateur.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { sectionDeLaPage, sommaireDuPdf, type DocumentPdf, type EntreeDeSommaire } from '@/lib/lms/sommaire-pdf';

interface FormatLu {
  format: string;
  libelle: string | null;
  adresse: string;
}
interface DocumentLu {
  titre: string;
  publication: { titre: string; adresse: string };
  formats: FormatLu[];
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const etroit = () => window.matchMedia('(max-width: 48rem)').matches;
// iOS limite la surface des canevas : au-delà, la page s'affiche blanche.
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const echec = (texte: string) => {
  $('chargement').textContent = texte;
  $('chargement').hidden = false;
};

async function principal() {
  const params = new URLSearchParams(location.search);
  const cle = params.get('d') ?? '';
  const tous = (await fetch('/publications/documents.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {}))) as Record<string, DocumentLu>;
  const lu = Object.hasOwn(tous, cle) ? tous[cle] : null;
  if (!lu || !lu.formats.length) return echec('Document introuvable.');

  // Le format demandé, sinon celui de l'écran : téléphone à l'étroit, tablette sinon.
  const demande = params.get('f');
  const prefere = etroit() ? ['phone', 'tablet', 'print', 'unique'] : ['tablet', 'print', 'phone', 'unique'];
  const format = lu.formats.find((f) => f.format === demande) ?? prefere.map((p) => lu.formats.find((f) => f.format === p)).find(Boolean) ?? lu.formats[0];

  document.title = `${lu.titre} — ${lu.publication.titre}`;
  $('titre').textContent = lu.titre;
  const retour = $<HTMLAnchorElement>('retour');
  retour.href = lu.publication.adresse;
  retour.title = lu.publication.titre;
  retour.setAttribute('aria-label', lu.publication.titre);
  $('retour-libelle').textContent = lu.publication.titre;
  const telecharger = $<HTMLAnchorElement>('telecharger');
  telecharger.href = format.adresse;

  const choix = $<HTMLSelectElement>('format');
  if (lu.formats.length > 1) {
    for (const f of lu.formats) choix.add(new Option(f.libelle ?? f.format, f.format, false, f === format));
    choix.hidden = false;
    choix.addEventListener('change', () => {
      const p = new URLSearchParams(location.search);
      p.set('f', choix.value);
      location.replace(`${location.pathname}?${p}`);
    });
  }

  const { EventBus, PDFFindController, PDFLinkService, PDFViewer } = await import('pdfjs-dist/legacy/web/pdf_viewer.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/commun/pdf.worker.js';

  const bus = new EventBus();
  const liens = new PDFLinkService({ eventBus: bus });
  const recherche = new PDFFindController({ eventBus: bus, linkService: liens });
  const visionneuse = new PDFViewer({
    container: $<HTMLDivElement>('conteneur'),
    viewer: $<HTMLDivElement>('visionneuse'),
    eventBus: bus,
    linkService: liens,
    findController: recherche,
    removePageBorders: etroit(),
    enableAutoLinking: true,
    ...(ios ? { maxCanvasPixels: 4_194_304 } : {})
  });
  liens.setViewer(visionneuse);

  // — La page où l'on s'est arrêté, par fichier —
  const memoire = `liseuse:${format.adresse}`;
  const pageGardee = () => {
    try {
      return Number.parseInt(localStorage.getItem(memoire) ?? '', 10) || 1;
    } catch {
      return 1;
    }
  };

  // — La barre —
  const champPage = $<HTMLInputElement>('page');
  const echelle = $<HTMLSelectElement>('echelle');
  const libre = $<HTMLOptionElement>('echelle-libre');
  let sommaire: EntreeDeSommaire[] = [];
  const boutons = new Map<EntreeDeSommaire, HTMLButtonElement>();
  const marquerLaSection = (page: number) => {
    const ici = sectionDeLaPage(sommaire, page);
    for (const [e, b] of boutons) b.classList.toggle('ici', e === ici);
  };

  bus.on('pagesinit', () => {
    visionneuse.currentScaleValue = etroit() ? 'page-width' : 'auto';
    const n = pageGardee();
    if (n > 1 && n <= visionneuse.pagesCount) visionneuse.currentPageNumber = n;
    $('chargement').hidden = true;
  });
  bus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
    champPage.value = String(pageNumber);
    marquerLaSection(pageNumber);
    try {
      localStorage.setItem(memoire, String(pageNumber));
    } catch {
      /* rien */
    }
  });
  bus.on('scalechanging', ({ presetValue, scale }: { presetValue?: string; scale: number }) => {
    const prevu = presetValue ?? String(scale);
    if ([...echelle.options].some((o) => o.value === prevu && o !== libre)) {
      libre.hidden = true;
      echelle.value = prevu;
    } else {
      libre.hidden = false;
      libre.textContent = `${Math.round(scale * 100)} %`;
      echelle.value = 'libre';
    }
  });
  champPage.addEventListener('change', () => {
    const n = Number.parseInt(champPage.value, 10);
    if (n >= 1 && n <= visionneuse.pagesCount) visionneuse.currentPageNumber = n;
    else champPage.value = String(visionneuse.currentPageNumber);
  });
  champPage.addEventListener('focus', () => champPage.select());
  echelle.addEventListener('change', () => {
    if (echelle.value !== 'libre') visionneuse.currentScaleValue = echelle.value;
  });
  $('moins').addEventListener('click', () => visionneuse.decreaseScale());
  $('plus').addEventListener('click', () => visionneuse.increaseScale());
  // Un cadre qui change de taille (téléphone tourné, plein écran) garde son ajustement.
  new ResizeObserver(() => {
    const v = visionneuse.currentScaleValue;
    if (visionneuse.pagesCount && ['auto', 'page-width', 'page-fit'].includes(v)) visionneuse.currentScaleValue = v;
  }).observe($('conteneur'));

  // — Le plein écran —
  const plein = $('plein-ecran');
  if (!document.documentElement.requestFullscreen) plein.hidden = true;
  plein.addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  });

  // — La recherche —
  const formulaire = $<HTMLFormElement>('recherche');
  const texte = $<HTMLInputElement>('recherche-texte');
  const compte = $('recherche-compte');
  const chercher = (type: string, precedent = false) =>
    bus.dispatch('find', { source: null, type, query: texte.value, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: precedent, matchDiacritics: false });
  const ouvrirLaRecherche = () => {
    formulaire.hidden = false;
    $('chercher-bouton').setAttribute('aria-pressed', 'true');
    texte.focus();
    texte.select();
  };
  const fermerLaRecherche = () => {
    formulaire.hidden = true;
    $('chercher-bouton').setAttribute('aria-pressed', 'false');
    bus.dispatch('findbarclose', { source: null });
  };
  $('chercher-bouton').addEventListener('click', () => (formulaire.hidden ? ouvrirLaRecherche() : fermerLaRecherche()));
  $('recherche-fermer').addEventListener('click', fermerLaRecherche);
  texte.addEventListener('input', () => chercher(''));
  formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    chercher('again');
  });
  $('precedent').addEventListener('click', () => chercher('again', true));
  const dire = ({ current, total }: { current: number; total: number }) => {
    compte.textContent = !texte.value ? '' : total ? `${current} / ${total}` : '0';
  };
  bus.on('updatefindmatchescount', ({ matchesCount }: { matchesCount: { current: number; total: number } }) => dire(matchesCount));
  bus.on('updatefindcontrolstate', ({ matchesCount }: { matchesCount: { current: number; total: number } }) => dire(matchesCount));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      ouvrirLaRecherche();
    } else if (e.key === 'Escape' && !formulaire.hidden) fermerLaRecherche();
  });

  // — Le sommaire —
  const panneau = $('sommaire');
  const boutonSommaire = $('sommaire-bouton');
  const basculerLeSommaire = (ouvert = panneau.hidden) => {
    panneau.hidden = !ouvert;
    boutonSommaire.setAttribute('aria-expanded', String(ouvert));
  };
  boutonSommaire.addEventListener('click', () => basculerLeSommaire());

  // — Le document —
  let doc: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;
  try {
    doc = await pdfjs.getDocument({ url: format.adresse }).promise;
  } catch {
    return echec('Le document ne s’est pas chargé.');
  }
  visionneuse.setDocument(doc);
  liens.setDocument(doc, null);
  $('pages').textContent = `/ ${doc.numPages}`;

  sommaire = await sommaireDuPdf(doc as unknown as DocumentPdf);
  if (sommaire.length) {
    const liste = $('sommaire-liste');
    for (const e of sommaire) {
      const li = document.createElement('li');
      li.style.paddingInlineStart = `${e.niveau * 0.9}rem`;
      const b = document.createElement('button');
      b.type = 'button';
      const t = document.createElement('span');
      t.textContent = e.titre;
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = String(e.page);
      b.append(t, n);
      b.addEventListener('click', () => {
        if (e.dest) void liens.goToDestination(e.dest as string);
        else visionneuse.currentPageNumber = e.page;
        if (etroit()) basculerLeSommaire(false);
      });
      li.append(b);
      liste.append(li);
      boutons.set(e, b);
    }
    boutonSommaire.hidden = false;
    if (!etroit()) basculerLeSommaire(true);
    marquerLaSection(visionneuse.currentPageNumber);
  }
}

void principal().catch(() => echec('Le document ne s’est pas chargé.'));
