import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { baseSis } from '@/db/client';
import { collesEvaluations, collesExtraits, collesPlanches } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { downloadFileBlob } from '@/lib/wopi/files';
import { extraireLesPages } from '@/lib/lms/extrait-pdf';
import { fichiersInclus, texteDeLaPlanche, type FichierInclus } from '@/lib/lms/enonces';
import { pagesCitees } from '@/lib/sis/inclusions';
import { composer } from '@/lib/sis/typst';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les extraits de colle, gardés** (0.22.13, lot 4) — une page d'énoncé,
 * citée seule ou avec tout son fichier (lot 5), recadrée une fois et relue
 * de la base ensuite. Un dépôt remplacé (un autre
 * blob) se recadre de nouveau.
 */
export async function extraitDeLaPage(base: Base, depotId: string, blobId: string, page: number, octets: () => Promise<Buffer | null>): Promise<Buffer | null> {
  const [garde] = await base
    .select({ pdf: collesExtraits.pdf, blobId: collesExtraits.blobId })
    .from(collesExtraits)
    .where(and(eq(collesExtraits.depotId, depotId), eq(collesExtraits.page, page)))
    .limit(1);
  if (garde && garde.blobId === blobId) return garde.pdf;
  const source = await octets();
  if (!source) return null;
  const pdf = await extraireLesPages(source, [page]);
  await base
    .insert(collesExtraits)
    .values({ depotId, page, blobId, pdf })
    .onConflictDoUpdate({ target: [collesExtraits.depotId, collesExtraits.page], set: { blobId, pdf, creeLe: new Date() } });
  return pdf;
}

/** Au-delà, un PDF cité entier ne se recadre pas : c'est un document, pas un énoncé. */
export const PAGES_RECADREES_AU_PLUS = 12;

/** Les pages d'un PDF cité entier, s'il en a assez peu pour se recadrer. */
async function toutesLesPages(octets: () => Promise<Buffer | null>): Promise<number[] | null> {
  const o = await octets();
  if (!o) return null;
  const lu = await pagesDuPdf(o);
  if ('raison' in lu || lu.pages < 1 || lu.pages > PAGES_RECADREES_AU_PLUS) return null;
  return Array.from({ length: lu.pages }, (_, i) => i + 1);
}

/** Plusieurs extraits gardés, à la suite, en un PDF. */
async function aLaSuite(extraits: Buffer[]): Promise<Buffer> {
  if (extraits.length === 1) return extraits[0];
  const fichiers = Object.fromEntries(extraits.map((x, i) => [`e-${i}.pdf`, x]));
  const source = extraits.map((_, i) => `#page(width: auto, height: auto, margin: 0pt)[#image("/e-${i}.pdf")]`).join('\n');
  return composer(source, 'pdf', fichiers, { images: false });
}

/**
 * **Un fichier de l'énoncé, tel que l'élève l'a reçu** : les pages que sa
 * planche cite seules, recadrées, ou le fichier entier. Lu avec `creds`, le
 * compte des tâches — l'élève n'a aucun droit sur le dépôt.
 */
export async function fichierRecu(
  base: Base,
  creds: StalwartCredentials,
  lmsId: string,
  enonce: { mode: string; source: string | null; inclus: FichierInclus[] },
  nom: string
): Promise<{ octets: Buffer; type: string } | null> {
  const fichier = enonce.inclus.find((f) => f.nom === nom);
  if (!fichier) return null;
  const [noeud] = await lireNoeuds(creds, lmsId, [fichier.noeud]);
  if (!noeud?.blobId) return null;
  const blobId = noeud.blobId;
  let lu: Buffer | null = null;
  const octets = async () => {
    if (lu) return lu;
    const r = await downloadFileBlob(creds, lmsId, blobId, noeud.name, noeud.type ?? fichier.type);
    lu = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    return lu;
  };
  const citees = pagesCitees(texteDeLaPlanche(enonce), new Set(enonce.inclus.map((f) => f.nom))).get(nom) ?? null;
  const pdf = fichier.type === 'application/pdf' || /\.pdf$/i.test(nom);
  // Cité entier : chacune de ses pages, recadrée elle aussi — au-delà d'une
  // brochure, le fichier tel quel.
  const pages = citees ?? (pdf ? await toutesLesPages(octets) : null);
  // Des pages citées : elles, ou rien — jamais le fichier entier à leur place.
  if (pages && pdf) {
    const extraits: Buffer[] = [];
    for (const n of pages) {
      const x = await extraitDeLaPage(base, fichier.depot, blobId, n, octets).catch(() => null);
      if (!x) return null;
      extraits.push(x);
    }
    return { octets: await aLaSuite(extraits), type: 'application/pdf' };
  }
  const entier = await octets();
  return entier ? { octets: entier, type: fichier.type || 'application/octet-stream' } : null;
}

/** L'énoncé d'une évaluation de colle : la planche de son élève, et ce qu'elle inclut ; nul sans planche. */
export async function enonceDeLEvaluation(base: Base, evaluationId: string): Promise<{ mode: string; source: string | null; inclus: FichierInclus[] } | null> {
  const [ev] = await base
    .select({ creneauId: collesEvaluations.creneauId, semaine: collesEvaluations.semaine, eleveId: collesEvaluations.eleveId })
    .from(collesEvaluations)
    .where(eq(collesEvaluations.id, evaluationId))
    .limit(1);
  if (!ev) return null;
  const [p] = await base
    .select({ creneauId: collesPlanches.creneauId, semaine: collesPlanches.semaine, mode: collesPlanches.mode, source: collesPlanches.source })
    .from(collesPlanches)
    .where(and(eq(collesPlanches.creneauId, ev.creneauId), eq(collesPlanches.semaine, ev.semaine), eq(collesPlanches.eleveId, ev.eleveId)))
    .limit(1);
  if (!p) return null;
  return { mode: p.mode, source: p.source, inclus: (await fichiersInclus(base, [p]))(p) };
}

/** Le fichier reçu, rendu au navigateur : lu sur place, jamais exécuté. */
export function enReponse(recu: { octets: Buffer; type: string }, nom: string): NextResponse {
  return new NextResponse(new Uint8Array(recu.octets), {
    headers: {
      'Content-Type': recu.type,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(nom)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox'
    }
  });
}
