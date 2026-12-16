import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { ajouterUneMatiere, lesMatieres, MatiereRefusee, renommerUneMatiere } from '@/lib/sis/matieres-en-base';
import { republierApres } from '@/lib/sis/republier-apres';

/**
 * GET /api/sis/matieres — de quoi remplir un choix de matière.
 *
 * Même garde que la liste des personnes : ce qu'un centre enseigne n'a pas à
 * se lire de l'extérieur. La liste est **fermée et extensible** — fermée pour
 * qu'elle ne dérive pas à la saisie, extensible pour qu'ouvrir une matière ne
 * demande pas de déploiement.
 *
 * POST (ajouter) et PUT (renommer) — **Paramètres › Matières** (0.02.11) :
 * l'écran `matieres`, à la direction et à sisadmin@. Une matière ne se
 * retire pas : ses notes, ses séances et ses cours la désignent.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const lignes = await lesMatieres(baseSis());
    return NextResponse.json({ matieres: lignes.map(({ id, nom, nomCourt }) => ({ id, nom, nomCourt })) });
  } catch (error) {
    logger.error('SIS : la liste des matières a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

const texte = (v: unknown) => (typeof v === 'string' ? v : '');

function refus(error: unknown, quoi: string) {
  if (error instanceof MatiereRefusee) return NextResponse.json({ error: error.code }, { status: error.code === 'matiere_inconnue' ? 404 : 400 });
  logger.error(`SIS : la matière ne s’est pas ${quoi}`, { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'matieres', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const neuve = await ajouterUneMatiere(baseSis(), { nom: texte(corps.nom), nomCourt: texte(corps.nomCourt) });
    await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'matiere', objetId: neuve.id, detail: `ajoutée : ${neuve.nom} (${neuve.nomCourt})` });
    return NextResponse.json({ matiere: { id: neuve.id, nom: neuve.nom, nomCourt: neuve.nomCourt } }, { status: 201 });
  } catch (error) {
    return refus(error, 'ajoutée');
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'matieres', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { avant, apres, classes } = await renommerUneMatiere(baseSis(), { id: texte(corps.id), nom: texte(corps.nom), nomCourt: texte(corps.nomCourt) });
    if (avant.nom !== apres.nom || avant.nomCourt !== apres.nomCourt) {
      await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'matiere', objetId: apres.id, detail: `${avant.nom} (${avant.nomCourt}) → ${apres.nom} (${apres.nomCourt})` });
      // Les séances se nomment dans les calendriers : ceux des classes qui la portent se republient.
      await republierApres(request, classes);
    }
    return NextResponse.json({ matiere: { id: apres.id, nom: apres.nom, nomCourt: apres.nomCourt } });
  } catch (error) {
    return refus(error, 'renommée');
  }
}
