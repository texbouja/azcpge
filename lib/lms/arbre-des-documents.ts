/**
 * **L'arbre des documents** (chantier 0.32.10) — ce que le fil d'Ariane de
 * l'éditeur montre : les documents rangés par dossier, depuis la racine de
 * *Fichiers*, les partages sous `Partagés/<compte>`. Le chemin d'un document
 * vient du serveur (`cheminDe`) ; ici, on n'en invente aucun.
 *
 * Pur : ni réseau, ni DOM — le composant (`fil-d-ariane.tsx`) n'y ajoute
 * que l'affichage et les évènements.
 */
export interface DocumentDuFil {
  id: string;
  nom: string;
  /** Le dossier depuis la racine de *Fichiers* : `Contenu/Cours`, `Partagés/lms/…`, `''` à la racine. */
  chemin: string;
}

export interface Dossier {
  nom: string;
  /** Son chemin depuis la racine : `''` pour la racine elle-même. */
  chemin: string;
  dossiers: Dossier[];
  documents: DocumentDuFil[];
}

export const RACINE_DU_FIL = 'Fichiers';

/** L'ordre du serveur et de *Files* : français, numérique (`Chapitre 2` avant `Chapitre 10`), sans casse. */
const ordre = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
export const comparerLesNoms = (a: string, b: string): number => ordre.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

const morceauxDe = (chemin: string): string[] => (chemin ? chemin.split('/') : []);

export function arbre(documents: readonly DocumentDuFil[]): Dossier {
  const racine: Dossier = { nom: RACINE_DU_FIL, chemin: '', dossiers: [], documents: [] };
  const vus = new Set<string>();
  for (const d of documents) {
    if (vus.has(d.id)) continue;
    vus.add(d.id);
    let ici = racine;
    for (const morceau of morceauxDe(d.chemin)) {
      const chemin = ici.chemin ? `${ici.chemin}/${morceau}` : morceau;
      let suivant = ici.dossiers.find((x) => x.nom === morceau);
      if (!suivant) ici.dossiers.push((suivant = { nom: morceau, chemin, dossiers: [], documents: [] }));
      ici = suivant;
    }
    ici.documents.push(d);
  }
  const trier = (x: Dossier) => {
    x.dossiers.sort((a, b) => comparerLesNoms(a.nom, b.nom));
    x.documents.sort((a, b) => comparerLesNoms(a.nom, b.nom));
    x.dossiers.forEach(trier);
  };
  trier(racine);
  return racine;
}

/** Le dossier d'un chemin, ou `null` : jamais un autre à sa place. */
export function dossierDe(racine: Dossier, chemin: string): Dossier | null {
  let ici: Dossier | undefined = racine;
  for (const morceau of morceauxDe(chemin)) {
    ici = ici.dossiers.find((x) => x.nom === morceau);
    if (!ici) return null;
  }
  return ici;
}

export const parentDe = (chemin: string): string => (chemin.includes('/') ? chemin.slice(0, chemin.lastIndexOf('/')) : '');

/** Les dossiers à déplier, sous `ancre`, pour que `chemin` se voie : de `ancre` (exclu) à `chemin` (inclus). */
export function aDeplier(chemin: string, ancre: string): Set<string> {
  const deplies = new Set<string>();
  if (ancre && chemin !== ancre && !chemin.startsWith(`${ancre}/`)) return deplies;
  for (let c = chemin; c && c !== ancre; c = parentDe(c)) deplies.add(c);
  return deplies;
}

/** Une ligne de la liste, telle qu'elle se voit : le clavier va de l'une à l'autre. */
export type Ligne =
  | { genre: 'dossier'; cle: string; chemin: string; nom: string; niveau: number; ouvert: boolean }
  | { genre: 'document'; cle: string; id: string; nom: string; niveau: number };

/** Les lignes visibles sous `ancre`, dans l'ordre : ses dossiers (et ce qu'ils montrent, dépliés), puis ses documents. */
export function lignesVisibles(ancre: Dossier, ouverts: ReadonlySet<string>, niveau = 1): Ligne[] {
  const lignes: Ligne[] = [];
  for (const d of ancre.dossiers) {
    const ouvert = ouverts.has(d.chemin);
    lignes.push({ genre: 'dossier', cle: `d:${d.chemin}`, chemin: d.chemin, nom: d.nom, niveau, ouvert });
    if (ouvert) lignes.push(...lignesVisibles(d, ouverts, niveau + 1));
  }
  for (const d of ancre.documents) lignes.push({ genre: 'document', cle: `f:${d.id}`, id: d.id, nom: d.nom, niveau });
  return lignes;
}

/** Ce qu'une touche fait sur la ligne `i` : le motif d'arbre de WAI-ARIA. */
export type Geste = { genre: 'aller'; index: number } | { genre: 'basculer'; chemin: string } | { genre: 'ouvrir'; id: string } | null;

export function gesteDeLaTouche(lignes: readonly Ligne[], i: number, touche: string): Geste {
  const l = lignes[i];
  if (!l) return lignes.length ? { genre: 'aller', index: 0 } : null;
  switch (touche) {
    case 'ArrowDown':
      return i + 1 < lignes.length ? { genre: 'aller', index: i + 1 } : null;
    case 'ArrowUp':
      return i > 0 ? { genre: 'aller', index: i - 1 } : null;
    case 'Home':
      return { genre: 'aller', index: 0 };
    case 'End':
      return { genre: 'aller', index: lignes.length - 1 };
    case 'ArrowRight':
      if (l.genre !== 'dossier') return null;
      if (!l.ouvert) return { genre: 'basculer', chemin: l.chemin };
      return lignes[i + 1]?.niveau === l.niveau + 1 ? { genre: 'aller', index: i + 1 } : null;
    case 'ArrowLeft': {
      if (l.genre === 'dossier' && l.ouvert) return { genre: 'basculer', chemin: l.chemin };
      for (let j = i - 1; j >= 0; j--) if (lignes[j].niveau === l.niveau - 1) return { genre: 'aller', index: j };
      return null;
    }
    case 'Enter':
    case ' ':
      return l.genre === 'dossier' ? { genre: 'basculer', chemin: l.chemin } : { genre: 'ouvrir', id: l.id };
    default:
      return null;
  }
}
