import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { classes, inscriptions, matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { expedierCourrier } from '@/lib/sis/courrier';
import { acteurDe } from '@/lib/lms/acces';
import { echec } from '@/lib/lms/reponses';
import { courrierDAnnonce, emettre, pageDeLAnnonce } from '@/lib/lms/annonces';
import { logger } from '@/lib/logger';

/**
 * POST /api/lms/annonces — **l'annonce** : un courrier du professeur aux
 * élèves de ses classes, en copie cachée, un par classe (plan 0.20, § 3).
 *
 * Elle part à l'adresse de chaque élève et non à celle du groupe : un courrier
 * adressé au groupe arrive dans la boîte du groupe et ne réveille aucun
 * téléphone (mesuré au lot 1). Elle entre aussi au **Mur** (0.34, lot 5),
 * adressée aux classes cochées ; le courrier n'en porte que le titre et le
 * lien de sa page (0.34.5).
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'publier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    const sujet = typeof corps.sujet === 'string' ? corps.sujet.trim().slice(0, 200) : '';
    const texte = typeof corps.texte === 'string' ? corps.texte.trim().slice(0, 10000) : '';
    const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId : '';
    const classeIds = Array.isArray(corps.classeIds) ? [...new Set(corps.classeIds.filter((c): c is string => typeof c === 'string'))] : [];

    if (!sujet) return NextResponse.json({ error: 'sujet_manquant', champs: ['sujet'] }, { status: 400 });
    if (!texte) return NextResponse.json({ error: 'texte_manquant', champs: ['texte'] }, { status: 400 });

    const siennes = acteur.enseignes.filter((c) => c.annee === acteur.anneeCourante && c.matiereId === matiereId);
    if (classeIds.length === 0 || classeIds.some((c) => !siennes.some((s) => s.classeId === c))) {
      return NextResponse.json({ error: 'classe_hors_portee', champs: ['classeIds'] }, { status: 400 });
    }

    const [matiere] = await acteur.base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
    const eleves = await acteur.base
      .select({ classeId: inscriptions.classeId, email: personnes.email })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .innerJoin(classes, and(eq(classes.id, inscriptions.classeId), eq(classes.annee, inscriptions.annee)))
      .where(inArray(inscriptions.classeId, classeIds));

    const annonceId = await emettre(acteur.base, {
      auteur: acteur.adresse,
      annee: acteur.anneeCourante,
      origine: 'cours',
      titre: sujet,
      texte,
      matiereId,
      classes: classeIds,
      cohortes: [],
      personnes: []
    });

    // Le titre et le lien de sa page, jamais le texte (0.34.5) : l'annonce
    // existe avant son courrier, qui n'est que l'avis. Un courrier refusé se
    // consigne, l'annonce reste.
    const lien = pageDeLAnnonce(acteur.origine, annonceId);
    const avis = courrierDAnnonce(matiere ? `${matiere.nom} — ${sujet}` : sujet, lien);
    let envoyes = 0;
    for (const classeId of classeIds) {
      const adresses = eleves.filter((e) => e.classeId === classeId).map((e) => e.email);
      if (adresses.length === 0) continue;
      try {
        await expedierCourrier(acteur.creds, { destinataire: acteur.adresse, copiesCachees: adresses, ...avis, lien });
        envoyes += adresses.length;
      } catch (error) {
        logger.error('LMS : le courrier de l’annonce du cours n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
      }
    }

    await tracer({
      sujet: acteur.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_annonce',
      objetId: matiereId,
      detail: `${classeIds.length} classe(s) · ${envoyes} élève(s) · annonce ${annonceId}`
    });

    return NextResponse.json({ id: annonceId, envoyes });
  } catch (error) {
    return echec(error);
  }
}
