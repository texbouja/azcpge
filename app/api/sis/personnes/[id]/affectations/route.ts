/**
 * **Affecter un professeur — qui enseigne quoi, où, et depuis quand.**
 *
 * Une affectation dit *qui enseigne quoi, dans quelle classe, quelle année*.
 * Elle ne dit pas à quelle heure : l'emploi du temps est un autre sujet, et
 * c'est lui qui s'appuiera sur celle-ci plutôt que l'inverse.
 *
 * **Sans cet écran, personne ne peut le faire** — ni maintenant, ni plus
 * tard : aucun autre écran ne s'occupe des affectations, et inscrire un
 * professeur sans dire ce qu'il enseigne laisse une inscription à moitié
 * faite.
 *
 * **On remplace l'année, on ne rature pas.** Le corps porte l'état voulu pour
 * une année ; ce qui n'y est plus est retiré. Les autres années ne bougent
 * pas — une affectation passée reste ce qu'elle a été.
 *
 * **Et une classe se transfère en un seul geste** (chantier 0.04, règle 22).
 * Une classe n'a qu'un professeur par matière et par année, et la base le
 * tient : donner d'abord la classe au nouveau serait refusé tant que l'ancien
 * l'a encore. L'ordre naturel ne marche pas. Le transfert est donc un
 * mouvement et non deux — sinon l'écran obligerait à défaire avant de faire,
 * et l'on se retrouverait un instant avec une classe sans professeur.
 *
 * **L'effet large s'annonce** : la réponse nomme chaque reprise et son
 * sortant, pour que l'écran le dise au lieu de le taire.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { alignerLesGroupesDe } from '@/lib/lms/aligner';
import { depuisDansLAnnee, preparerLeMouvement } from '@/lib/sis/transfert';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

interface Voulue {
  matiereId?: unknown;
  classeId?: unknown;
  depuis?: unknown;
  notesAnterieures?: unknown;
}

interface Corps {
  annee?: unknown;
  affectations?: unknown;
}

const estUnJour = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Corps;
  const annee = typeof corps.annee === 'string' ? corps.annee.trim() : '';

  if (!annee) return NextResponse.json({ error: 'annee_manquante', champs: ['annee'] }, { status: 400 });

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    // Le jour du centre, pas celui de la machine : la prise de charge est une
    // date murale, et l'horloge d'un serveur n'a pas à la décider.
    const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);

    const [personne] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, id)).limit(1);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!personne) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const nomsDesMatieres = new Map(
      (await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres)).map((m) => [m.id, m.nom])
    );
    const classesConnues = new Set((await base.select({ id: classes.id }).from(classes)).map((c) => c.id));

    // Une paire (matière, classe) est unique par année : la même classe citée
    // deux fois sous la même matière est une maladresse de saisie, pas une
    // double affectation.
    const voulues = new Map<
      string,
      { matiereId: string; classeId: string; depuis: string | null; notesAnterieures: boolean }
    >();

    for (const brute of Array.isArray(corps.affectations) ? corps.affectations : []) {
      const v = brute as Voulue;
      const matiereId = typeof v.matiereId === 'string' ? v.matiereId.trim() : '';
      const classeId = typeof v.classeId === 'string' ? v.classeId.trim() : '';

      if (!nomsDesMatieres.has(matiereId)) {
        return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
      }
      if (!classesConnues.has(classeId)) {
        return NextResponse.json({ error: 'classe_inconnue', champs: ['classeId'] }, { status: 400 });
      }

      let depuis: string | null = null;

      if (v.depuis !== undefined && v.depuis !== null && v.depuis !== '') {
        if (!estUnJour(v.depuis)) {
          return NextResponse.json({ error: 'depuis_invalide', champs: ['depuis'] }, { status: 400 });
        }
        // **Une prise de charge hors de son année n'a rien à border.** La
        // frontière qu'ouvre la clause tomberait avant la rentrée ou après la
        // fermeture, c'est-à-dire nulle part.
        if (!depuisDansLAnnee(v.depuis, annee)) {
          return NextResponse.json(
            { error: 'depuis_hors_annee', champs: ['depuis'], annee },
            { status: 400 }
          );
        }
        depuis = v.depuis;
      }

      voulues.set(`${matiereId}|${classeId}`, {
        matiereId,
        classeId,
        depuis,
        notesAnterieures: v.notesAnterieures === true
      });
    }

    const siennes = await base
      .select({
        id: affectations.id,
        matiereId: affectations.matiereId,
        classeId: affectations.classeId,
        depuis: affectations.depuis
      })
      .from(affectations)
      .where(and(eq(affectations.personneId, id), eq(affectations.annee, annee)));

    /**
     * **Qui tient aujourd'hui les paires qu'on demande.** Une seule requête,
     * et elle porte sur les classes voulues : c'est ce qui permet de voir le
     * transfert avant de l'écrire, plutôt que de le découvrir sur le refus de
     * l'index unique.
     */
    const detenteurs = voulues.size
      ? await base
          .select({
            id: affectations.id,
            personneId: affectations.personneId,
            matiereId: affectations.matiereId,
            classeId: affectations.classeId,
            nom: personnes.nom,
            prenom: personnes.prenom,
            classe: classes.nom
          })
          .from(affectations)
          .innerJoin(personnes, eq(personnes.id, affectations.personneId))
          .leftJoin(classes, eq(classes.id, affectations.classeId))
          .where(
            and(
              eq(affectations.annee, annee),
              inArray(affectations.classeId, [...new Set([...voulues.values()].map((v) => v.classeId))])
            )
          )
      : [];

    const parPaire = new Map(detenteurs.filter((d) => d.matiereId).map((d) => [`${d.matiereId}|${d.classeId}`, d]));

    // **La décision se prépare avant de s'écrire** : ce qu'on retire, à qui,
    // et avec quelle date. Elle est pure, donc éprouvée pour elle-même.
    const mouvement = preparerLeMouvement({
      voulues: [...voulues.values()],
      detenues: detenteurs
        .filter((d) => d.matiereId)
        .map((d) => ({ id: d.id, personneId: d.personneId, matiereId: d.matiereId!, classeId: d.classeId })),
      siennes: siennes
        .filter((a) => a.matiereId)
        .map((a) => ({ matiereId: a.matiereId!, classeId: a.classeId, depuis: a.depuis })),
      personneId: id,
      annee,
      aujourdhui
    });

    /** L'effet large, nommé pour que l'écran le dise. */
    const reprises = mouvement.reprises.map((r) => {
      const detenteur = parPaire.get(`${r.matiereId}|${r.classeId}`);
      return {
        classe: detenteur?.classe ?? r.classeId,
        matiere: nomsDesMatieres.get(r.matiereId) ?? r.matiereId,
        sortant: `${detenteur?.prenom ?? ''} ${detenteur?.nom ?? ''}`.trim(),
        sortantId: r.sortantId
      };
    });

    await base.transaction(async (tx) => {
      // L'année se réécrit en entier : ce qui n'est plus voulu s'en va.
      await tx.delete(affectations).where(and(eq(affectations.personneId, id), eq(affectations.annee, annee)));

      // **Le retrait au sortant est dans la même transaction que la remise au
      // nouveau.** C'est ce qui fait du transfert un mouvement : à aucun
      // instant la classe n'est sans professeur, ni avec deux.
      if (mouvement.aRetirer.length) {
        await tx.delete(affectations).where(inArray(affectations.id, mouvement.aRetirer));
      }

      if (mouvement.aPoser.length > 0) {
        await tx.insert(affectations).values(
          mouvement.aPoser.map(({ matiereId, classeId, depuis, notesAnterieures }) => ({
            id: crypto.randomUUID(),
            personneId: id,
            classeId,
            // L'ancienne colonne de texte reste remplie tant qu'elle existe :
            // elle est `NOT NULL`, et sa disparition est un autre passage.
            matiere: nomsDesMatieres.get(matiereId) ?? matiereId,
            matiereId,
            annee,
            depuis,
            notesAnterieures
          }))
        );
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'personne',
      objetId: id,
      detail: `affectations ${annee} : ${siennes.length} → ${voulues.size}`
    });

    // **La trace se pose aussi chez le sortant.** C'est elle qui tient lieu de
    // mémoire de sa prise de charge : on ne garde pas sa date, on garde le
    // jour où la classe lui a été retirée, et par qui.
    for (const reprise of reprises) {
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'personne',
        objetId: reprise.sortantId,
        detail: `${reprise.classe} — ${reprise.matiere} transférée (${annee})`
      });
    }

    // **Les groupes suivent la charge** : le professeur qui reçoit entre dans
    // les groupes de ses matières, celui qui cède en sort (plan 0.20, § 8).
    // Au nom de qui affecte, comme le reste du geste.
    const creds = await getStalwartCredentials(request);
    const reserves = creds
      ? await alignerLesGroupesDe(
          creds,
          base,
          [id, ...reprises.map((r) => r.sortantId)],
          anneeScolaire(aujourdhui)
        )
      : [];

    return NextResponse.json({ annee, affectations: voulues.size, reprises, reserves });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les affectations n’ont pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
