import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { contexteDe } from '@/lib/lms/acces';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { creer, dossierEnfant, nomLibre, supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';
import { partagerLesCollesALaDirection } from '@/lib/lms/publication';
import { ecrireLaPlanche, laColle, lesPlanches, lireLEnvoi } from '@/lib/lms/planche';
import { contenuDeLaPlanche } from '@/lib/lms/planche-contenu';
import { echec } from '@/lib/lms/reponses';
import { exigerLaPlaceDesPieces, marquerARefaire } from '@/lib/sis/quota';

/**
 * GET / PUT /api/lms/colles/planches — **les planches d'une colle** (0.22,
 * lot 6) : une par élève (chacun son sujet), et le programme de la semaine
 * en lecture (0.28),
 * au colleur du créneau seul ; pour tout autre, elles n'existent pas (404).
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const [colle, { planches, programmeLu }] = await Promise.all([laColle(c.acteur.base, creneauId, semaine), lesPlanches(c.acteur.base, creneauId, semaine)]);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json({
      lmsId: c.acteur.lmsId,
      // Le programme de la semaine, en lecture (0.28) : le colleur ne l'écrit plus.
      programme: programmeLu,
      eleves: colle.eleves.map(({ email: _email, ...e }) => {
        const planche = planches.find((x) => x.eleveId === e.id);
        return {
          ...e,
          planche: planche && {
            mode: planche.mode,
            // Chaque onglet, son contenu (0.22.8) ; les lignes d'avant 0113 par leur `source`.
            riche: contenuDeLaPlanche(planche).riche,
            markdown: contenuDeLaPlanche(planche).markdown,
            fichier: planche.fichier,
            fichierNom: planche.fichierNom,
            modifieLe: planche.modifieLe ?? planche.creeLe
          }
        };
      })
    });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLEnvoi(corps);
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: [lu.champ] }, { status: 400 });
    const { creneauId, semaine } = lu.envoi;
    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    const colle = await laColle(acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    // Une planche ne s'écrit que pour un élève de cette colle, cette semaine-là.
    const hors = lu.envoi.planches.find((p) => !colle.eleves.some((e) => e.id === p.eleveId));
    if (hors) return NextResponse.json({ error: 'eleve_hors_colle', champs: ['planches'] }, { status: 400 });

    const { planches: existantes } = await lesPlanches(acteur.base, creneauId, semaine);
    const ctx = contexteDe(acteur);
    // Le quota du socle (0.10.4, lot 3) : toutes les planches ensemble, avant la première.
    await exigerLaPlaceDesPieces(ctx.creds, acteur.base, lu.envoi.planches.flatMap((p) => (p.fichier ? [p.fichier.blobId] : [])), ctx.lmsId);
    let noeuds: Awaited<ReturnType<typeof tousLesNoeuds>> | null = null;
    const ecrites: string[] = [];

    for (const planche of lu.envoi.planches) {
      const eleve = colle.eleves.find((e) => e.id === planche.eleveId)!;
      const avant = existantes.find((x) => x.eleveId === planche.eleveId);

      // **Le fichier se range dans le dossier du colleur** (journal, 29 sept.) :
      // Colles/<classe>/<semaine>, au nom de l'élève.
      let range: { noeud: string; nom: string } | null = null;
      if (planche.fichier) {
        const racine = await dossierRacine(acteur.base, cleDuProfesseur(acteur.adresse));
        if (!racine) return NextResponse.json({ error: 'dossier_absent' }, { status: 409 });
        noeuds ??= await tousLesNoeuds(ctx.creds, ctx.lmsId);
        const colles = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, 'Colles');
        const classe = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, colles, colle.classe.replace(/[/\\]/g, '-'));
        const dossier = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, classe, semaine);
        const nom = nomLibre(noeuds, dossier, `${eleve.nom.replace(/[/\\]/g, '-')} — ${planche.fichier.nom}`);
        const [noeud] = await creer(ctx.creds, ctx.lmsId, [{ name: nom, parentId: dossier, blobId: planche.fichier.blobId, type: planche.fichier.type }]);
        range = { noeud, nom };
      }

      await ecrireLaPlanche(acteur.base, creneauId, semaine, planche, avant, acteur.adresse, range);

      // L'ancien fichier, remplacé ou retiré, ne reste pas dans le dossier ;
      // changer d'onglet ne le quitte plus (0.22.8).
      if (avant?.fichier && (range || planche.retirer)) {
        await supprimer(ctx.creds, acteur.lmsId as string, [avant.fichier]).catch(() => undefined);
        await marquerARefaire(acteur.base, acteur.adresse);
      }
      ecrites.push(`${eleve.nom} ${planche.mode}${range ? ` · ${range.nom}` : ''}`);
    }

    // La direction lit les énoncés déposés dès la validation (0.22.2, lot 7).
    if (noeuds) await partagerLesCollesALaDirection(acteur, await tousLesNoeuds(ctx.creds, ctx.lmsId)).catch(() => undefined);

    await tracer({
      sujet: acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'planche_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: ecrites.length ? `planches : ${ecrites.join(' ; ')}` : 'aucune'
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
