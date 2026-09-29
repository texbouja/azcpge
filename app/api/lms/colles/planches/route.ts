import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { acteurDe, contexteDe } from '@/lib/lms/acces';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { creer, dossierEnfant, nomLibre, supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';
import { ecrireLaPlanche, laPlanche, leCreneau, lireLaPlanche } from '@/lib/lms/planche';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / PUT /api/lms/colles/planches — **la planche d'une colle** (0.22,
 * lot 6) : une par créneau et par semaine, au colleur du créneau seul ; pour
 * tout autre, elle n'existe pas (404).
 */
async function colleurDuCreneau(request: NextRequest, creneauId: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [personneId, creneau] = await Promise.all([personneParAdresse(acteur.base, acteur.adresse), leCreneau(acteur.base, creneauId)]);
  if (!personneId || !creneau || creneau.colleurId !== personneId) {
    return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  }
  return { acteur, creneau, garde: verdict.garde } as const;
}

export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const c = await colleurDuCreneau(request, p.get('creneau') ?? '');
    if ('reponse' in c) return c.reponse;
    const planche = await laPlanche(c.acteur.base, p.get('creneau') ?? '', p.get('semaine') ?? '');
    return NextResponse.json({
      lmsId: c.acteur.lmsId,
      planche: planche && {
        mode: planche.mode,
        source: planche.source,
        programme: planche.programme,
        fichier: planche.fichier,
        fichierNom: planche.fichierNom,
        modifieLe: planche.modifieLe ?? planche.creeLe
      }
    });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLaPlanche(corps);
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: [lu.champ] }, { status: 400 });
    const c = await colleurDuCreneau(request, lu.planche.creneauId);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    const avant = await laPlanche(acteur.base, lu.planche.creneauId, lu.planche.semaine);

    // **Le fichier se range dans le dossier du colleur** (journal, 29 sept.) :
    // Colles/<classe>/<semaine>, à son seul nom.
    let range: { noeud: string; nom: string } | null = null;
    if (lu.planche.mode === 'fichier' && lu.planche.fichier) {
      const ctx = contexteDe(acteur);
      const racine = await dossierRacine(acteur.base, cleDuProfesseur(acteur.adresse));
      if (!racine) return NextResponse.json({ error: 'dossier_absent' }, { status: 409 });
      const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
      const colles = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, 'Colles');
      const classe = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, colles, c.creneau.classe.replace(/[/\\]/g, '-'));
      const semaine = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, classe, lu.planche.semaine);
      const nom = nomLibre(noeuds, semaine, lu.planche.fichier.nom);
      const [noeud] = await creer(ctx.creds, ctx.lmsId, [{ name: nom, parentId: semaine, blobId: lu.planche.fichier.blobId, type: lu.planche.fichier.type }]);
      range = { noeud, nom };
    }

    await ecrireLaPlanche(acteur.base, lu.planche, acteur.adresse, range);

    // L'ancien fichier, remplacé ou quitté, ne reste pas dans le dossier.
    if (avant?.fichier && (range || lu.planche.mode !== 'fichier')) {
      await supprimer(contexteDe(acteur).creds, acteur.lmsId as string, [avant.fichier]).catch(() => undefined);
    }

    await tracer({
      sujet: acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'planche_de_colle',
      objetId: `${lu.planche.creneauId}|${lu.planche.semaine}`,
      detail: `planche ${lu.planche.mode}${range ? ` · ${range.nom}` : ''}`
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
