import { NextRequest, NextResponse } from 'next/server';
import { copierDeLaBanque } from '@/lib/lms/banque';
import { tracer } from '@/lib/sis/trace';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { depotsDeLaSeance, seanceClose, type Depose } from '@/lib/lms/depot';
import { ecrireLaPlanche, laColle, lesPlanches, lireLEnvoi } from '@/lib/lms/planche';
import { echec } from '@/lib/lms/reponses';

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
    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const [colle, { planches, programmeLu }, depots] = await Promise.all([
      laColle(c.acteur.base, creneauId, semaine),
      lesPlanches(c.acteur.base, creneauId, semaine),
      depotsDeLaSeance(c.acteur.base, creneauId, semaine)
    ]);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    // Le dépôt de la séance (0.22.9) : ses fichiers, et de quoi les montrer.
    const noeuds = depots.length && c.acteur.lmsId ? await lireNoeuds(c.acteur.creds, c.acteur.lmsId, depots.map((d) => d.noeud)).catch(() => []) : [];
    return NextResponse.json({
      depots: depots.map((d) => ({ id: d.id, nom: d.nom, type: d.type, taille: d.taille, blobId: noeuds.find((n) => n.id === d.noeud)?.blobId ?? null })),
      close: await seanceClose(c.acteur.base, creneauId, semaine),
      lmsId: c.acteur.lmsId,
      // Le programme de la semaine, en lecture (0.28) : le colleur ne l'écrit plus.
      programme: programmeLu,
      eleves: colle.eleves.map(({ email: _email, ...e }) => {
        const planche = planches.find((x) => x.eleveId === e.id);
        return {
          ...e,
          planche: planche && {
            mode: planche.mode,
            source: planche.source,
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
    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    const colle = await laColle(acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    // Une planche ne s'écrit que pour un élève de cette colle, cette semaine-là.
    const hors = lu.envoi.planches.find((p) => !colle.eleves.some((e) => e.id === p.eleveId));
    if (hors) return NextResponse.json({ error: 'eleve_hors_colle', champs: ['planches'] }, { status: 400 });

    const { planches: existantes } = await lesPlanches(acteur.base, creneauId, semaine);
    const ecrites: string[] = [];
    // Un lien vers la banque tapé à la main se copie ici (0.30) ; l'écran
    // reçoit le texte copié et les fichiers entrés au dépôt.
    const copiees: Record<string, string> = {};
    const deposes: Array<Depose & { blobId: string }> = [];
    for (const planche of lu.envoi.planches) {
      if (planche.mode !== 'markdown' || !planche.source) continue;
      const copie = await copierDeLaBanque(acteur, { creneauId, semaine, classe: colle.classe }, planche.source);
      if (copie.markdown === planche.source) continue;
      planche.source = copie.markdown;
      copiees[planche.eleveId] = copie.markdown;
      deposes.push(...copie.deposes);
    }
    for (const planche of lu.envoi.planches) {
      const eleve = colle.eleves.find((e) => e.id === planche.eleveId)!;
      await ecrireLaPlanche(acteur.base, creneauId, semaine, planche, existantes.find((x) => x.eleveId === planche.eleveId), acteur.adresse);
      ecrites.push(`${eleve.nom} ${planche.mode}`);
    }

    await tracer({
      sujet: acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'planche_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: ecrites.length ? `planches : ${ecrites.join(' ; ')}` : 'aucune'
    });
    return NextResponse.json({ ok: true, copiees, deposes: deposes.map((d) => ({ id: d.id, nom: d.nom, type: d.type, taille: d.taille, blobId: d.blobId })) });
  } catch (error) {
    return echec(error);
  }
}
