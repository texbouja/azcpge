/**
 * **Mes cohortes** (chantier 0.20.1, lot 2) — celles des professeurs, dans
 * le LMS. `GET` rend celles qu'on a formées ou qu'on encadre (toutes, pour la
 * direction), avec ce que la modale propose ; `POST` en forme une.
 */
import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';
import { lireLaCohorte } from '@/lib/sis/cohorte';
import { cohortesDeLAnnee, connusDe, contexteDesCohortes, ecrireLaCohorte, estUnDoublon } from '@/lib/sis/cohortes-en-base';
import { peutCorriger, peutFormer, peutRetirer } from '@/lib/lms/cohortes';
import { demandeur, pourLeProfesseur, serieLibre } from '@/lib/lms/cohortes-route';
import { logger } from '@/lib/logger';
import { adressesDuPublic, emettre } from '@/lib/lms/annonces';
import { origineDe } from '@/lib/lms/origine';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';

export async function GET(request: NextRequest) {
  const d = await demandeur(request);
  if (!d.ok) return d.reponse;

  try {
    const { base, qui, annee, aujourdhui } = d;
    const [lesCohortes, contexte] = await Promise.all([
      cohortesDeLAnnee(base, annee, 'professeur', qui.tout ? undefined : { adresse: qui.adresse, personneId: qui.personneId }),
      contexteDesCohortes(base, annee, 'professeur', qui.tout ? undefined : qui.adresse).then((c) => pourLeProfesseur(base, qui, annee, c))
    ]);
    // Une série qu'on voit par une cohorte qu'on encadre reste proposée.
    const connues = new Set(contexte.series.map((s) => s.id));
    const autres = lesCohortes.filter((c) => !connues.has(c.serieId)).map((c) => ({ id: c.serieId, nature: c.nature, libelle: c.serie }));
    const series = [...contexte.series, ...new Map(autres.map((s) => [s.id, s])).values()];
    return NextResponse.json({
      annee,
      aujourdhui,
      ...contexte,
      series,
      cohortes: lesCohortes.map((c) => ({ ...c, modifiable: peutCorriger(c, qui), retirable: peutRetirer(c, qui) })),
      // La direction forme des activités (Sadik, 12 nov. 2026) : une concentration, un concours blanc.
      peutFormer: peutFormer(qui)
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('LMS : les cohortes ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const d = await demandeur(request);
  if (!d.ok) return d.reponse;
  const { base, qui, garde, annee } = d;
  // Former une activité : qui publie, et la direction (Sadik, 12 nov. 2026) — une concentration, un concours
  // blanc s'organisent par elle. Les documents qu'on y publie restent à leur auteur : il peut lui en fermer l'accès (0.20.7).
  if (!peutFormer(qui)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    // Chaque activité a sa série, au nom de l'activité (0.20.3) : rien de ce que dit le navigateur.
    const nature = typeof corps.nature === 'string' ? corps.nature : '';
    const nom = typeof corps.nom === 'string' ? corps.nom : '';
    corps.serieId = undefined;
    corps.nouvelleSerie = nature && nom.trim() ? await serieLibre(base, annee, nature, nom) : '';
    const contexte = await pourLeProfesseur(base, qui, annee, await contexteDesCohortes(base, annee, 'professeur', qui.adresse));
    const lu = lireLaCohorte(corps, connusDe(contexte, bornesDeLAnnee(annee)));
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });

    const r = await ecrireLaCohorte(base, null, lu.cohorte, annee, qui.adresse, 'professeur');
    if (!r.ok) return NextResponse.json(r, { status: 409 });

    await tracer({
      sujet: qui.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'cohorte',
      objetId: r.id,
      detail: `cohorte ${lu.cohorte.nature} « ${lu.cohorte.nom} » formée (LMS) · ${lu.cohorte.membres.length} élève(s)`
    });

    // **L'activité formée s'annonce** (0.34, plan § 9.2) : au Flux de ses
    // membres et animateurs, et par courrier. Une annonce qui échoue ne
    // défait pas l'activité : elle est formée.
    try {
      await emettre(base, { auteur: qui.adresse, annee, origine: 'activite', cohorteId: r.id, classes: [], cohortes: [r.id], personnes: [] });
      const creds = await getStalwartCredentials(request);
      const adresses = (await adressesDuPublic(base, { classes: [], cohortes: [r.id], personnes: [] })).filter((a) => a !== qui.adresse.toLowerCase());
      if (creds && adresses.length) {
        const lien = `${origineDe(request)}/lms/activite/${r.id}`;
        await expedierCourrier(creds, { destinataire: qui.adresse, copiesCachees: adresses, sujet: lu.cohorte.nom, corps: lien, lien });
      }
    } catch (error) {
      logger.error('LMS : l’annonce de l’activité n’est pas partie', { error: error instanceof Error ? error.message : 'inconnu' });
    }
    return NextResponse.json({ id: r.id });
  } catch (error) {
    if (estUnDoublon(error)) return NextResponse.json({ error: 'deja_dans_la_serie', noms: [] }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('LMS : la cohorte ne s’est pas formée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
