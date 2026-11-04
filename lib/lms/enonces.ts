import { sansEntete } from '@/lib/lms/entete';
import type { Acteur } from '@/lib/lms/acces';
import { lesPlanches } from '@/lib/lms/planche';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';
import type { EnoncesDePlanche, PieceTypst } from '@/lib/sis/planche';
import { decouper, nomsInclus } from '@/lib/sis/inclusions';
import { sansSources } from '@/lib/sis/banque';
import { ENCADRES_INTEGRES, encadresPourTypst } from '@/lib/lms/encadres';
import { lireLesEncadres } from '@/lib/lms/encadres-en-base';
import { inArray } from 'drizzle-orm';
import { collesDepots } from '@/db/schema';
import { depotsDeLaSeance, type Depose } from '@/lib/lms/depot';
import { tiptapEnMarkdown, type NoeudTiptap } from '@/lib/sis/tiptap-markdown';
import { downloadFileBlob } from '@/lib/wopi/files';
import { extraitDeLaPage, PAGES_RECADREES_AU_PLUS } from '@/lib/lms/extraits';

/**
 * **Les énoncés d'une planche, prêts pour Typst** (0.22, lots 6 et 8) — ce
 * que l'aperçu compose à la saisie et ce que le rapport joint. Le Markdown
 * passe tel quel ; le riche, converti. Depuis 0.22.9, l'énoncé est une suite
 * de pièces : les fichiers du dépôt de la séance qu'il inclut deviennent des
 * `Depot`, et leurs octets ce que `composer` pose dans son dossier.
 */
export type Enonces = { enonces: EnoncesDePlanche; fichiers?: Record<string, Buffer> };
export type EnoncesRefuses = { refus: 'fichier_non_pris' | 'pdf_illisible'; detail?: string };

// Le SVG (0.32.14) : Typst le lit nativement, au trait.
const IMAGES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

/** Un fichier déposé : un PDF (reconnu à sa signature), une page de planche par page ; ou une image. */
export async function enoncesDuDepot(octets: Buffer, type: string): Promise<Enonces | EnoncesRefuses> {
  const genre = octets.subarray(0, 5).toString('latin1') === '%PDF-' ? 'pdf' : IMAGES[type];
  if (!genre) return { refus: 'fichier_non_pris' };
  let pages: number | null = null;
  if (genre === 'pdf') {
    const lu = await pagesDuPdf(octets);
    if ('raison' in lu) return { refus: 'pdf_illisible', detail: lu.raison };
    pages = lu.pages;
  }
  const nom = `depot.${genre}`;
  return { enonces: { chemin: `/${nom}`, pages }, fichiers: { [nom]: octets } };
}

/**
 * Le fichier enregistré de la planche d'un élève, relu dans le compte `lms`
 * — ou dans `compte`, les Files de qui compose un document (0.32) — ou rien.
 */
export async function fichierDeLaPlanche(acteur: Acteur, fichier: string | null, compte = acteur.lmsId): Promise<{ octets: Buffer; type: string; blobId: string } | null> {
  if (!fichier || !compte) return null;
  const [noeud] = await lireNoeuds(acteur.creds, compte, [fichier]);
  if (!noeud?.blobId) return null;
  const r = await downloadFileBlob(acteur.creds, compte, noeud.blobId, noeud.name, noeud.type ?? '');
  return r.ok ? { octets: Buffer.from(await r.arrayBuffer()), type: noeud.type ?? '', blobId: noeud.blobId } : null;
}

/** Le texte d'une planche, en Markdown : tel qu'écrit, ou le texte riche converti. */
export function texteDeLaPlanche(p: { mode: string; source: string | null }): string {
  if (!p.source) return '';
  if (p.mode !== 'riche') return p.source;
  try {
    return tiptapEnMarkdown(JSON.parse(p.source) as NoeudTiptap);
  } catch {
    return '';
  }
}

const EXTENSIONS: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

/**
 * **Un texte, en pièces prêtes pour Typst**, avec les octets des fichiers
 * qu'il inclut — ceux-là seuls, chacun une fois, nommés par leur dépôt pour
 * que des planches composées ensemble ne se marchent pas dessus. Un fichier
 * illisible se voit à sa place, sans arrêter la composition.
 */
export async function piecesDuTexte(
  acteur: Acteur,
  depots: Depose[],
  texte: string,
  fichiers: Record<string, Buffer> = {},
  compte?: string
): Promise<{ pieces: PieceTypst[]; fichiers: Record<string, Buffer> } | null> {
  if (!texte.trim()) return null;
  const parNom = new Map(depots.map((d) => [d.nom, d]));
  const lus = new Map<string, { chemin: string; pages: number | null; blobId: string } | null>();
  const pieces: PieceTypst[] = [];
  // La source d'une planche copiée de la banque ne se compose pas (0.30) ;
  // un encadré devient un titre que cmarker sait composer (0.32.2).
  const types = await lireLesEncadres(acteur.base as Parameters<typeof lireLesEncadres>[0]).catch(() => [...ENCADRES_INTEGRES]);
  for (const p of decouper(encadresPourTypst(sansSources(sansEntete(texte)), types), new Set(parNom.keys()))) {
    if ('texte' in p) pieces.push({ texte: p.texte });
    else if ('introuvable' in p) pieces.push({ introuvable: p.introuvable });
    else {
      const d = parNom.get(p.fichier)!;
      if (!lus.has(d.id)) {
        const f = await fichierDeLaPlanche(acteur, d.noeud, compte ?? acteur.lmsId).catch(() => null);
        const lu = f ? await enoncesDuDepot(f.octets, f.type || d.type) : null;
        if (!f || !lu || 'refus' in lu) lus.set(d.id, null);
        else {
          const [, octets] = Object.entries(lu.fichiers ?? {})[0] ?? [];
          const depot = lu.enonces as { chemin: string; pages: number | null };
          const nom = `d-${d.id}.${depot.pages === null ? (EXTENSIONS[d.type] ?? 'png') : 'pdf'}`;
          if (octets) fichiers[nom] = octets;
          lus.set(d.id, { chemin: `/${nom}`, pages: depot.pages, blobId: f.blobId });
        }
      }
      const depot = lus.get(d.id);
      if (!depot) {
        pieces.push({ introuvable: `${p.fichier} (illisible)` });
        continue;
      }
      // Une page d'un PDF, citée seule ou avec tout le fichier : recadrée sur
      // son encre, à sa taille (0.22.13) ; gardée en base, relue ensuite.
      const source = fichiers[depot.chemin.slice(1)];
      const aRecadrer =
        depot.pages === null || !source
          ? []
          : p.page
            ? p.page <= depot.pages
              ? [p.page]
              : []
            : depot.pages <= PAGES_RECADREES_AU_PLUS
              ? Array.from({ length: depot.pages }, (_, i) => i + 1)
              : [];
      const recadrees: string[] = [];
      for (const n of aRecadrer) {
        const nom = `d-${d.id}-p${n}.pdf`;
        if (!fichiers[nom]) {
          const x = await extraitDeLaPage(acteur.base as Parameters<typeof extraitDeLaPage>[0], d.id, depot.blobId, n, async () => source).catch(() => null);
          if (!x) break;
          fichiers[nom] = x;
        }
        recadrees.push(nom);
      }
      if (aRecadrer.length && recadrees.length === aRecadrer.length) {
        for (const nom of recadrees) pieces.push({ depot: { chemin: `/${nom}`, pages: null, recadre: true, taille: p.taille ?? null } });
        continue;
      }
      pieces.push({ depot: { chemin: depot.chemin, pages: depot.pages, page: p.page, taille: p.taille ?? null } });
    }
  }
  return pieces.length ? { pieces, fichiers } : null;
}

/** Les énoncés enregistrés de la planche d'un élève, fichiers du dépôt compris — nuls s'il n'en a pas. */
export async function enoncesEnregistres(acteur: Acteur, creneauId: string, semaine: string, eleveId: string, fichiers: Record<string, Buffer> = {}): Promise<Enonces | null> {
  const [{ planches }, depots] = await Promise.all([lesPlanches(acteur.base, creneauId, semaine), depotsDeLaSeance(acteur.base, creneauId, semaine)]);
  const p = planches.find((x) => x.eleveId === eleveId);
  if (!p) return null;
  const lu = await piecesDuTexte(acteur, depots, texteDeLaPlanche(p), fichiers);
  return lu ? { enonces: lu.pieces, fichiers: lu.fichiers } : null;
}

/** Un fichier qu'un énoncé inclut : de quoi le montrer à côté du texte. */
export interface FichierInclus {
  nom: string;
  type: string;
  /** Le nœud du fichier dans le Drive : la route le change en blob lisible, jamais ne le montre. */
  noeud: string;
  /** Le dépôt (`colles_depots`) : ses extraits s'y rattachent (0.22.13). */
  depot: string;
}

/**
 * **Les fichiers que chaque planche inclut** (0.22.9) — pour les cartes de
 * rapport, qui montrent le texte et, à côté, les fichiers à ouvrir. Une
 * requête pour toutes les séances.
 */
export async function fichiersInclus(
  base: Parameters<typeof depotsDeLaSeance>[0],
  planches: Array<{ creneauId: string; semaine: string; mode: string; source: string | null }>
): Promise<(p: { creneauId: string; semaine: string; mode: string; source: string | null }) => FichierInclus[]> {
  const creneaux = [...new Set(planches.map((p) => p.creneauId))];
  const depots = creneaux.length ? await base.select().from(collesDepots).where(inArray(collesDepots.creneauId, creneaux)) : [];
  return (p) => {
    const siens = depots.filter((d) => d.creneauId === p.creneauId && d.semaine === p.semaine);
    if (!siens.length) return [];
    const parNom = new Map(siens.map((d) => [d.nom, d]));
    return nomsInclus(texteDeLaPlanche(p), new Set(parNom.keys())).map((nom) => {
      const d = parNom.get(nom)!;
      return { nom, type: d.type, noeud: d.noeud, depot: d.id };
    });
  };
}
