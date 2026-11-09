import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { compteLms, lireNoeuds, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { cheminsDe } from '@/lib/files/chemins-partages';
import { candidatsDuCentre, racinesHautes, type RacinesDuCentre } from '@/lib/files/drive-du-centre';
import { logger } from '@/lib/logger';

/**
 * GET /api/fichiers/racines — **ce que *Files* lit du Drive du centre** pour
 * qui demande (chantier 0.42, lot 2) : le compte, les racines de la liste
 * fermée qu'il lit — ses propres droits en décident —, et les noms des
 * dossiers au-dessus, pour les ranger. *Files* ne lit plus que leurs
 * sous-arbres. Le compte des tâches ne fournit que l'arbre et ses noms.
 */
const SUJET = 'fichiers:racines';
const DUREE = 60_000;
type Arbre = { lmsId: string; noeuds: Noeud[]; dossiers: Array<{ cle: string; noeud: string }>; jusqua: number };
let arbre: Arbre | null = null;

const RIEN: RacinesDuCentre = { compte: null, racines: [], ancetres: [] };

// Une seule lecture de l'arbre en vol (0.42.2) : au premier chargement, chaque compte d'un élève
// demandait les racines à la fois, et chaque demande relisait l'arbre entier du Drive du centre.
let enVol: Promise<Arbre | null> | null = null;

async function arbreDuCentre(domaine: string) {
  if (arbre && arbre.jusqua > Date.now()) return arbre;
  enVol ??= (async () => {
    const creds = await droitsDesTaches(SUJET);
    if (!creds) return null;
    const lmsId = await compteLms(creds, domaine);
    if (!lmsId) return null;
    const [noeuds, dossiers] = await Promise.all([tousLesNoeuds(creds, lmsId), baseSis().select({ cle: lmsDossiers.cle, noeud: lmsDossiers.noeud }).from(lmsDossiers)]);
    arbre = { lmsId, noeuds, dossiers, jusqua: Date.now() + DUREE };
    return arbre;
  })().finally(() => {
    enVol = null;
  });
  return enVol;
}

export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  // Le compte des tâches est membre du Drive du centre : il y rédige, il y voit tout.
  if (creds.username.toLowerCase() === process.env.TACHES_COMPTE?.trim().toLowerCase()) return NextResponse.json(RIEN);
  try {
    const centre = await arbreDuCentre(creds.username.split('@')[1] ?? '');
    if (!centre) return NextResponse.json(RIEN);
    // Stalwart borne une lecture à 500 objets.
    const candidats = candidatsDuCentre(centre.dossiers, creds.username).slice(0, 500);
    const lues = await lireNoeuds(creds, centre.lmsId, candidats).catch(() => [] as Noeud[]);
    const racines = racinesHautes(lues, centre.noeuds);
    const hautes = lues.filter((n) => racines.includes(n.id));
    const { ancetres } = cheminsDe(centre.noeuds, hautes, new Set());
    return NextResponse.json({ compte: centre.lmsId, racines, ancetres } satisfies RacinesDuCentre);
  } catch (error) {
    oublierLesDroits(SUJET);
    arbre = null;
    logger.warn('Fichiers : les racines du Drive du centre ne se lisent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json(RIEN);
  }
}
