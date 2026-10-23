/**
 * **Le suivi des élèves, au TIPE** (chantier 0.90, lots 6 et 7).
 *
 * GET : les cartes que ce compte regarde (`lib/sis/tipe-regard.ts`).
 * POST `{ geste }` :
 * - l'élève : `titre` `{ titre }`, `demander` `{ matiereId }`, `retirer_demande` ;
 * - la direction : `trancher` `{ demandeId, issue: acceptee|refusee }`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { ECRAN_DU_SUIVI, regardDuCompte } from '@/lib/sis/tipe-regard';
import { demander, ecrireLeTitre, lireLeSuivi, retirerLaDemande, trancher } from '@/lib/sis/tipe-suivi';
import { piecesDe } from '@/lib/sis/tipe-pieces';
import { suivreLesDeplacements } from '@/lib/sis/tipe-dossiers';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { expedierCourrier } from '@/lib/sis/courrier';
import { avisDeDemande, avisDeReponse } from '@/lib/sis/tipe-avis';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { and, eq } from 'drizzle-orm';
import { classes, inscriptions, matieres, personnes, tipeDemandes, tipeSujets } from '@/db/schema';
import { logger } from '@/lib/logger';

const texte = (v: unknown) => (typeof v === 'string' ? v : '');

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    if (!r.regard) return NextResponse.json({ annee: r.annee, vue: null, classes: [], matieres: [], cartes: [], echeances: [] });
    const suivi = await lireLeSuivi(base, r.annee, r.regard);
    // L'heure du couloir, pour dire la prochaine échéance : jamais celle du navigateur.
    const maintenant = heureMuraleDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau).replace('T', ' ');
    // L'élève voit ses pièces d'emblée : sa carte est seule.
    const pieces = r.vue === 'eleve' && r.moi ? await piecesDe(base, r.annee, r.moi, verdict.garde.adresse.split('@')[1] ?? '') : null;
    return NextResponse.json({
      ...suivi,
      maintenant,
      vue: r.vue,
      tranche: r.tranche,
      ecrit: r.vue === 'eleve' && verdict.garde.peut(ECRAN_DU_SUIVI, 'ecrire'),
      pieces
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : le suivi TIPE ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const geste = texte(corps.geste);
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    const trace = (detail: string, objetId?: string) =>
      tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'tipe', objetId, detail });

    if (geste === 'trancher') {
      if (!r.tranche) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const issue = corps.issue === 'acceptee' ? 'acceptee' : 'refusee';
      const demandeId = texte(corps.demandeId);
      const t = await trancher(base, r.annee, garde.adresse, demandeId, issue);
      if (!t.ok) return NextResponse.json({ error: t.error }, { status: 409 });
      await suivreLesDeplacements(base, r.annee, t.deplacements);
      await trace(`TIPE : demande ${issue}`, t.eleveId);
      const [d] = await base
        .select({ matiere: matieres.nom, eleve: personnes.email })
        .from(tipeDemandes)
        .innerJoin(matieres, eq(matieres.id, tipeDemandes.matiereId))
        .innerJoin(personnes, eq(personnes.id, tipeDemandes.eleveId))
        .where(eq(tipeDemandes.id, demandeId))
        .limit(1);
      await noter(base, { sorte: 'tipe', acteur: garde.adresse, objet: 'personne', objetId: t.eleveId, donnees: { geste: 'demande', issue, matiere: d?.matiere ?? '' } });
      // La réponse, à l'élève ; l'échec de l'avis ne défait pas le geste.
      const creds = await getStalwartCredentials(request);
      if (creds && d) {
        const [e] = await base
          .select({ nom: personnes.nom, prenom: personnes.prenom })
          .from(tipeSujets)
          .innerJoin(personnes, eq(personnes.id, tipeSujets.encadrantId))
          .where(and(eq(tipeSujets.annee, r.annee), eq(tipeSujets.eleveId, t.eleveId)))
          .limit(1);
        const avis = avisDeReponse({ vers: d.matiere, issue, encadrant: e ? `${e.nom} ${e.prenom}` : null });
        await expedierCourrier(creds, { destinataire: d.eleve, sujet: avis.sujet, corps: avis.corps, lien: '/sis/tipe-suivi' }).catch((error) =>
          logger.warn('TIPE : la réponse à une demande n’est pas partie', { error: error instanceof Error ? error.message : 'inconnu' })
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Le reste est le geste de l'élève, sur sa carte.
    if (r.vue !== 'eleve' || !r.moi || !garde.peut(ECRAN_DU_SUIVI, 'ecrire')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (geste === 'titre') {
      await ecrireLeTitre(base, r.annee, r.moi, texte(corps.titre));
      await trace('TIPE : titre écrit', r.moi);
      return NextResponse.json({ ok: true });
    }
    if (geste === 'demander') {
      const d = await demander(base, r.annee, r.moi, texte(corps.matiereId));
      if (!d.ok) return NextResponse.json({ error: d.error }, { status: 409 });
      await trace(`TIPE : changement de matière demandé (${texte(corps.matiereId)})`, r.moi);
      // La demande, à la direction ; l'échec de l'avis ne défait pas la demande.
      const creds = await getStalwartCredentials(request);
      const [qui] = await base
        .select({ nom: personnes.nom, prenom: personnes.prenom, classe: classes.nom, de: matieres.nom })
        .from(personnes)
        .innerJoin(inscriptions, and(eq(inscriptions.personneId, personnes.id), eq(inscriptions.annee, r.annee)))
        .innerJoin(classes, eq(classes.id, inscriptions.classeId))
        .leftJoin(tipeSujets, and(eq(tipeSujets.eleveId, personnes.id), eq(tipeSujets.annee, r.annee)))
        .leftJoin(matieres, eq(matieres.id, tipeSujets.matiereId))
        .where(eq(personnes.id, r.moi))
        .limit(1);
      const [vers] = await base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, texte(corps.matiereId))).limit(1);
      if (creds && qui && vers) {
        const avis = avisDeDemande({ eleve: `${qui.nom} ${qui.prenom}`, classe: qui.classe, de: qui.de, vers: vers.nom });
        await expedierCourrier(creds, {
          destinataire: `${GROUPE_DIRECTION}@${garde.adresse.split('@')[1] ?? ''}`,
          sujet: avis.sujet,
          corps: avis.corps,
          lien: '/sis/tipe-suivi'
        }).catch((error) => logger.warn('TIPE : l’avis de demande n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' }));
      }
      return NextResponse.json({ id: d.id }, { status: 201 });
    }
    if (geste === 'retirer_demande') {
      await retirerLaDemande(base, r.annee, r.moi);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'geste_inconnu' }, { status: 400 });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : le geste du suivi TIPE a échoué', { geste, error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
