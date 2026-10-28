/**
 * **Les cadres vidéo d'un rendu** (chantier 0.67) — côté navigateur. Le
 * rendu Markdown pose un cadre par vidéo ; ici, chacun prend son titre, que
 * le socle connaît, et ne charge le lecteur YouTube qu'au clic.
 */
import { apiFetch } from '@/lib/browser-navigation';
import { adresseDuLecteur } from '@/lib/medias/video';

interface Description {
  titre: string | null;
  integrable: boolean;
}

/** Une demande par vidéo et par page. */
const descriptions = new Map<string, Promise<Description | null>>();
function decrire(id: string): Promise<Description | null> {
  let d = descriptions.get(id);
  if (!d) {
    d = apiFetch(`/api/medias/videos/${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Description>) : null))
      .catch(() => null);
    descriptions.set(id, d);
  }
  return d;
}

/** **Prépare les cadres** d'une racine : le libellé du bouton, puis le titre ; une vidéo qu'on ne peut embarquer s'ouvre à son adresse. */
export function preparerLesVideos(racine: ParentNode, libelles: { lire: string; ouvrir: string }) {
  for (const cadre of Array.from(racine.querySelectorAll<HTMLElement>('figure.md-video:not([data-prete])'))) {
    cadre.dataset.prete = '';
    const bouton = cadre.querySelector<HTMLButtonElement>('.md-video-lecture');
    const lien = cadre.querySelector<HTMLAnchorElement>('figcaption a');
    bouton?.setAttribute('aria-label', libelles.lire);
    bouton?.setAttribute('title', libelles.lire);
    lien?.setAttribute('title', libelles.ouvrir);
    void decrire(cadre.dataset.video ?? '').then((d) => {
      if (!d) return;
      if (d.titre && lien) lien.textContent = d.titre;
      if (!d.integrable) cadre.dataset.externe = '';
    });
  }
}

/**
 * **Le clic sur un cadre** : le lecteur remplace la vignette, et part ; une
 * vidéo qu'on ne peut embarquer s'ouvre dans un nouvel onglet. `true` si le
 * clic était pour une vidéo.
 */
export function lancerLaVideo(cible: EventTarget | null): boolean {
  if (!(cible instanceof Element)) return false;
  const bouton = cible.closest<HTMLElement>('.md-video-lecture');
  const cadre = bouton?.closest<HTMLElement>('figure.md-video');
  if (!bouton || !cadre) return false;
  if (cadre.dataset.externe !== undefined) {
    const href = cadre.querySelector<HTMLAnchorElement>('figcaption a')?.href;
    if (href) window.open(href, '_blank', 'noopener,noreferrer');
    return true;
  }
  const lecteur = document.createElement('iframe');
  lecteur.className = 'md-video-lecteur';
  lecteur.src = adresseDuLecteur({ id: cadre.dataset.video ?? '', debut: Number(cadre.dataset.debut) || 0 });
  lecteur.title = cadre.querySelector('figcaption')?.textContent ?? '';
  lecteur.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  lecteur.allowFullscreen = true;
  // L'origine seule, que YouTube exige pour lire une vidéo embarquée.
  lecteur.referrerPolicy = 'strict-origin-when-cross-origin';
  lecteur.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox');
  bouton.replaceWith(lecteur);
  return true;
}
