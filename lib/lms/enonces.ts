import type { Acteur } from '@/lib/lms/acces';
import { lesPlanches } from '@/lib/lms/planche';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';
import type { Depot } from '@/lib/sis/planche';
import { tiptapEnMarkdown, type NoeudTiptap } from '@/lib/sis/tiptap-markdown';
import { downloadFileBlob } from '@/lib/wopi/files';

/**
 * **Les énoncés d'une planche, prêts pour Typst** (0.22, lots 6 et 8) — ce
 * que l'aperçu compose à la saisie et ce que le rapport joint. Le Markdown
 * passe tel quel ; le riche, converti ; un fichier déposé devient un `Depot`
 * et les octets que `composer` pose dans son dossier.
 */
export type Enonces = { enonces: string | Depot; fichiers?: Record<string, Buffer> };
export type EnoncesRefuses = { refus: 'fichier_non_pris' | 'pdf_illisible'; detail?: string };

const IMAGES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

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

/** Le fichier enregistré de la planche d'un élève, relu dans le compte `lms` — ou rien. */
export async function fichierDeLaPlanche(acteur: Acteur, fichier: string | null): Promise<{ octets: Buffer; type: string } | null> {
  if (!fichier || !acteur.lmsId) return null;
  const [noeud] = await lireNoeuds(acteur.creds, acteur.lmsId, [fichier]);
  if (!noeud?.blobId) return null;
  const r = await downloadFileBlob(acteur.creds, acteur.lmsId, noeud.blobId, noeud.name, noeud.type ?? '');
  return r.ok ? { octets: Buffer.from(await r.arrayBuffer()), type: noeud.type ?? '' } : null;
}

/** Les énoncés enregistrés de la planche d'un élève — nuls s'il n'en a pas. */
export async function enoncesEnregistres(acteur: Acteur, creneauId: string, semaine: string, eleveId: string): Promise<Enonces | EnoncesRefuses | null> {
  const { planches } = await lesPlanches(acteur.base, creneauId, semaine);
  const p = planches.find((x) => x.eleveId === eleveId);
  if (!p) return null;
  if (p.mode === 'markdown') return p.source?.trim() ? { enonces: p.source } : null;
  if (p.mode === 'riche') {
    try {
      const md = p.source ? tiptapEnMarkdown(JSON.parse(p.source) as NoeudTiptap) : '';
      return md.trim() ? { enonces: md } : null;
    } catch {
      return null;
    }
  }
  const f = await fichierDeLaPlanche(acteur, p.fichier);
  return f ? enoncesDuDepot(f.octets, f.type) : null;
}
