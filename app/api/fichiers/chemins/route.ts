import { NextRequest, NextResponse } from 'next/server';
import { like } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { compteLms, lireNoeuds, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { cheminsDe, type Chemins } from '@/lib/files/chemins-partages';
import { logger } from '@/lib/logger';

/**
 * POST /api/fichiers/chemins `{ compte, ids }` — **les dossiers qui mènent à
 * ce qu'on me partage** dans le Drive du centre (chantier 0.20.8). Ne compte
 * que ce que la personne lit elle-même : ses droits filtrent les nœuds
 * demandés, et leur parent se lit chez Stalwart, non dans la demande. Le
 * compte des tâches ne fournit que les noms des dossiers au-dessus.
 */
const SUJET = 'fichiers:chemins';
const DUREE = 60_000;
// Stalwart borne une lecture à 500 objets (`maxObjectsInGet`).
const IDS_MAX = 500;
let arbre: { lmsId: string; noeuds: Noeud[]; portes: Set<string>; jusqua: number } | null = null;

const RIEN: Chemins = { ancetres: [], masques: [] };

async function arbreDuCentre(domaine: string, relire = false) {
  if (!relire && arbre && arbre.jusqua > Date.now()) return arbre;
  const creds = await droitsDesTaches(SUJET);
  if (!creds) return null;
  const lmsId = await compteLms(creds, domaine);
  if (!lmsId) return null;
  const [noeuds, portes] = await Promise.all([
    tousLesNoeuds(creds, lmsId),
    baseSis().select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(like(lmsDossiers.cle, 'porte:%'))
  ]);
  arbre = { lmsId, noeuds, portes: new Set(portes.map((p) => p.noeud)), jusqua: Date.now() + DUREE };
  return arbre;
}

export async function POST(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  const corps = (await request.json().catch(() => null)) as { compte?: unknown; ids?: unknown } | null;
  const compte = typeof corps?.compte === 'string' ? corps.compte : '';
  const ids = Array.isArray(corps?.ids) ? corps.ids.filter((x): x is string => typeof x === 'string').slice(0, IDS_MAX) : [];
  if (!compte || !ids.length) return NextResponse.json(RIEN);
  try {
    const domaine = creds.username.split('@')[1] ?? '';
    let centre = await arbreDuCentre(domaine);
    if (!centre || centre.lmsId !== compte) return NextResponse.json(RIEN);
    const lisibles = await lireNoeuds(creds, compte, ids);
    // Un nœud plus jeune que l'arbre gardé : l'arbre se relit.
    const connus = new Set(centre.noeuds.map((n) => n.id));
    if (lisibles.some((n) => !connus.has(n.id))) centre = (await arbreDuCentre(domaine, true)) ?? centre;
    return NextResponse.json(cheminsDe(centre.noeuds, lisibles, centre.portes));
  } catch (error) {
    oublierLesDroits(SUJET);
    arbre = null;
    logger.warn('Fichiers : le chemin des partages ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json(RIEN);
  }
}
