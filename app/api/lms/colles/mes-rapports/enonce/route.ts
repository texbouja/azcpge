import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { lesRapportsDeLEleve } from '@/lib/lms/rapports-eleve';
import { texteDeLaPlanche } from '@/lib/lms/enonces';
import { pagesCitees } from '@/lib/sis/inclusions';
import { extraireLesPages } from '@/lib/lms/extrait-pdf';
import { compteLms, lireNoeuds } from '@/lib/lms/fichiers';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/mes-rapports/enonce?rapport=<évaluation>&nom=<fichier>
 * — **un fichier de l'énoncé, tel que l'élève l'a reçu** (0.22.13) : les
 * pages que sa planche cite, ou le fichier entier si elle le cite entier.
 * L'élève n'a aucun droit sur le dépôt de la séance : le socle le lit pour
 * lui, et seulement pour un rapport à lui dont l'énoncé se montre.
 */
const SUJET = 'lms:enonce-recu';
const INTROUVABLE = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const rapport = request.nextUrl.searchParams.get('rapport') ?? '';
  const nom = request.nextUrl.searchParams.get('nom') ?? '';
  if (!rapport || !nom) return INTROUVABLE();
  try {
    const base = baseSis();
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return INTROUVABLE();
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const rapports = await lesRapportsDeLEleve(base, personneId, anneeScolaire(jourDuCentre(maintenant, fuseau)), heureMuraleDuCentre(maintenant, fuseau));
    const enonce = rapports.find((r) => r.id === rapport)?.enonce;
    const fichier = enonce?.inclus.find((f) => f.nom === nom);
    if (!enonce || !fichier) return INTROUVABLE();

    const creds = await droitsDesTaches(SUJET);
    if (!creds) return INTROUVABLE();
    const lmsId = await compteLms(creds, verdict.garde.adresse.split('@')[1] ?? '');
    if (!lmsId) return INTROUVABLE();
    const [noeud] = await lireNoeuds(creds, lmsId, [fichier.noeud]).catch((e: unknown) => {
      oublierLesDroits(SUJET);
      throw e;
    });
    if (!noeud?.blobId) return INTROUVABLE();
    const r = await downloadFileBlob(creds, lmsId, noeud.blobId, noeud.name, noeud.type ?? fichier.type);
    if (!r.ok) return INTROUVABLE();
    let octets: Buffer = Buffer.from(await r.arrayBuffer());

    const pages = pagesCitees(texteDeLaPlanche(enonce), new Set(enonce.inclus.map((f) => f.nom))).get(nom) ?? null;
    if (pages && (fichier.type === 'application/pdf' || /\.pdf$/i.test(nom))) octets = await extraireLesPages(octets, pages);

    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': fichier.type || 'application/octet-stream',
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(nom)}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
