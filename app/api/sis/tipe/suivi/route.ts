/**
 * **Le suivi des élèves, au TIPE** (chantier 0.90, lots 6 et 7).
 *
 * GET : les cartes que ce compte regarde (`lib/sis/tipe-regard.ts`).
 * POST `{ geste }` :
 * - l'élève : `titre` `{ titre }`, `demander` `{ encadrantId, matiereId }`,
 *   `retirer_demande` ;
 * - le professeur demandé, ou la direction : `trancher`
 *   `{ demandeId, issue: acceptee|refusee }` (0.90.2).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { ECRAN_DU_SUIVI, regardDuCompte } from '@/lib/sis/tipe-regard';
import { choixDeLEleve, demander, ecrireLeTitre, lireLeSuivi, retirerLaDemande, trancher } from '@/lib/sis/tipe-suivi';
import { piecesDe } from '@/lib/sis/tipe-pieces';
import { suivreLesDeplacements } from '@/lib/sis/tipe-dossiers';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { expedierCourrier } from '@/lib/sis/courrier';
import { avisDeDemande, avisDeReponse } from '@/lib/sis/tipe-avis';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { and, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
    const choix = r.vue === 'eleve' && r.moi ? await choixDeLEleve(base, r.annee, r.moi, maintenant) : null;
    return NextResponse.json({
      ...suivi,
      maintenant,
      vue: r.vue,
      tranche: r.tranche,
      repond: r.repond,
      moi: r.moi,
      choix,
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
      // La direction tranche toute demande ; le professeur, celles qui lui sont faites.
      const pour = r.tranche ? undefined : r.repond && r.moi ? r.moi : null;
      if (pour === null) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const issue = corps.issue === 'acceptee' ? 'acceptee' : 'refusee';
      const demandeId = texte(corps.demandeId);
      const t = await trancher(base, r.annee, garde.adresse, demandeId, issue, pour);
      if (!t.ok) return NextResponse.json({ error: t.error }, { status: 409 });
      await suivreLesDeplacements(base, r.annee, t.deplacements);
      await trace(`TIPE : demande d'encadrement ${issue}`, t.eleveId);
      const [d] = await base
        .select({ matiere: matieres.nom, eleve: personnes.email })
        .from(tipeDemandes)
        .innerJoin(matieres, eq(matieres.id, tipeDemandes.matiereId))
        .innerJoin(personnes, eq(personnes.id, tipeDemandes.eleveId))
        .where(eq(tipeDemandes.id, demandeId))
        .limit(1);
      const [e] = await base.select({ nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(eq(personnes.id, t.encadrantId)).limit(1);
      const encadrant = e ? `${e.nom} ${e.prenom}` : t.encadrantId;
      await noter(base, { sorte: 'tipe', acteur: garde.adresse, objet: 'personne', objetId: t.eleveId, donnees: { geste: 'demande', issue, matiere: d?.matiere ?? '', encadrant } });
      // La réponse, à l'élève ; l'échec de l'avis ne défait pas le geste.
      const creds = await getStalwartCredentials(request);
      if (creds && d) {
        const avis = avisDeReponse({ encadrant, matiere: d.matiere, issue });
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
      const encadrantId = texte(corps.encadrantId);
      const matiereId = texte(corps.matiereId);
      const maintenant = heureMuraleDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau).replace('T', ' ');
      const d = await demander(base, r.annee, r.moi, { personneId: encadrantId, matiereId }, maintenant);
      if (!d.ok) return NextResponse.json({ error: d.error }, { status: 409 });
      await trace(`TIPE : encadrement demandé à ${encadrantId} (${matiereId})`, r.moi);
      // La demande, au professeur demandé ; l'échec de l'avis ne défait pas la demande.
      const creds = await getStalwartCredentials(request);
      const actuel = alias(personnes, 'actuel');
      const [qui] = await base
        .select({ nom: personnes.nom, prenom: personnes.prenom, classe: classes.nom, actuelNom: actuel.nom, actuelPrenom: actuel.prenom })
        .from(personnes)
        .innerJoin(inscriptions, and(eq(inscriptions.personneId, personnes.id), eq(inscriptions.annee, r.annee)))
        .innerJoin(classes, eq(classes.id, inscriptions.classeId))
        .leftJoin(tipeSujets, and(eq(tipeSujets.eleveId, personnes.id), eq(tipeSujets.annee, r.annee)))
        .leftJoin(actuel, eq(actuel.id, tipeSujets.encadrantId))
        .where(eq(personnes.id, r.moi))
        .limit(1);
      const [vers] = await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, encadrantId)).limit(1);
      const [m] = await base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
      if (creds && qui && vers?.email && m) {
        const avis = avisDeDemande({ eleve: `${qui.nom} ${qui.prenom}`, classe: qui.classe, matiere: m.nom, actuel: qui.actuelNom ? `${qui.actuelNom} ${qui.actuelPrenom ?? ''}`.trim() : null });
        await expedierCourrier(creds, { destinataire: vers.email, sujet: avis.sujet, corps: avis.corps, lien: '/sis/tipe-suivi' }).catch((error) =>
          logger.warn('TIPE : l’avis de demande n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
        );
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
