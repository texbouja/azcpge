/**
 * **La clôture d'un conseil — un acte collectif** (chantier 0.04, lot 8,
 * règles 17 et 18).
 *
 * Un bulletin se décide **en conseil de classe**, pas par une décision
 * personnelle, quelle qu'elle soit. C'est une disposition légale, et c'est
 * elle qui commande toute cette route.
 *
 * `GET` — où en est le décompte, et qui manque.
 * `PUT` — **je valide**, depuis mon propre compte.
 * `POST` — appeler les validations, ou ouvrir la mesure d'exception.
 *
 * **Le seuil se franchit tout seul.** Dès que le poids réuni atteint la
 * barre, le conseil se clôt : attendre un geste de plus rendrait la
 * délibération dépendante de qui pense à cliquer en dernier.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { conseils, conseilsValidations, periodes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import {
  chargesDuConseil,
  classesDuConseil,
  degelerLeConseil,
  enTeteDuConseil,
  estGelable,
  gelerLeConseil,
  problemesDeGel
} from '@/lib/sis/conseil-en-base';
import { decompter } from '@/lib/sis/cloture';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { reclamationsDuConseil } from '@/lib/sis/reclamations';

async function leConseil(base: ReturnType<typeof baseSis>, id: string) {
  const [ligne] = await base
    .select({
      id: conseils.id,
      periodeId: conseils.periodeId,
      annee: conseils.annee,
      trimestre: conseils.trimestre,
      etat: conseils.etat,
      exception: conseils.exception,
      libelle: periodes.libelle
    })
    .from(conseils)
    .innerJoin(periodes, eq(periodes.id, conseils.periodeId))
    .where(eq(conseils.id, id))
    .limit(1);

  if (!ligne) return null;

  return { ...ligne, classes: await classesDuConseil(base, ligne.periodeId) };
}

/** Le décompte du moment, et de quoi le lire. */
async function etatDeLaCloture(base: ReturnType<typeof baseSis>, conseil: NonNullable<Awaited<ReturnType<typeof leConseil>>>) {
  const enTete = await enTeteDuConseil(base, conseil.id);

  const charges = await chargesDuConseil(base, {
    annee: conseil.annee,
    classeIds: conseil.classes.map((c) => c.id),
    enTete
  });

  const donnees = await base
    .select({
      personneId: conseilsValidations.personneId,
      poids: conseilsValidations.poids,
      preside: conseilsValidations.preside,
      valideLe: conseilsValidations.valideLe,
      nom: personnes.nom,
      prenom: personnes.prenom
    })
    .from(conseilsValidations)
    .leftJoin(personnes, eq(personnes.id, conseilsValidations.personneId))
    .where(eq(conseilsValidations.conseilId, conseil.id));

  const valide = new Set(donnees.filter((v) => !v.preside).map((v) => v.personneId));

  const decompte = decompter({
    charges,
    valide,
    exception: conseil.exception,
    directionAValide: donnees.some((v) => v.preside)
  });

  /** Qui porte quoi — c'est ce qu'on lit quand il manque du monde. */
  const qui = new Map(charges.map((c) => [c.personneId, c.qui]));

  return {
    enTete,
    charges,
    decompte: {
      ...decompte,
      manquants: decompte.manquants.map((m) => ({ ...m, qui: qui.get(m.personneId) ?? m.personneId }))
    },
    validations: donnees.map((v) => ({
      personneId: v.personneId,
      qui: v.nom && v.prenom ? nomAffiche(v.prenom, v.nom) : v.personneId,
      poids: Number(v.poids),
      preside: v.preside,
      valideLe: v.valideLe.toISOString()
    }))
  };
}

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const conseil = await leConseil(base, id);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    if (!portee.toutes && !conseil.classes.some((c) => dansLaPortee(portee, c.id))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const etat = await etatDeLaCloture(base, conseil);

    /** Ce que **moi** j'ai à faire — c'est la seule question de cet écran. */
    const mien = etat.charges.filter((c) => c.personneId === portee.personneId);

    /**
     * **Le seuil peut être atteint sans que le conseil soit clos** : la
     * dernière voix a rencontré une grille trouée (règle 30), et la clôture
     * attend qu'elle se remplisse. On le montre à chaque lecture — pas
     * seulement à la voix qui l'a découvert — sans quoi rien ne dirait
     * pourquoi un conseil « à 100 % » reste ouvert.
     */
    const blocage =
      etat.decompte.atteint && conseil.etat !== 'clos'
        ? await problemesDeGel(base, {
            annee: conseil.annee,
            trimestre: conseil.trimestre,
            classeIds: conseil.classes.map((c) => c.id),
            enTete: etat.enTete
          })
        : null;

    // Les réclamations ouvertes se montrent **avant** l'appel : c'est avant
    // le conseil qu'elles se tranchent (0.23).
    const reclamations =
      conseil.etat === 'clos'
        ? []
        : (blocage?.reclamations ??
          (await reclamationsDuConseil(base, { annee: conseil.annee, trimestre: conseil.trimestre, classeIds: conseil.classes.map((c) => c.id) })));

    return NextResponse.json({
      conseil: {
        id: conseil.id,
        libelle: conseil.libelle,
        trimestre: conseil.trimestre,
        etat: conseil.etat,
        exception: conseil.exception,
        classes: conseil.classes.map((c) => c.nom)
      },
      decompte: etat.decompte,
      validations: etat.validations,
      /** Mes charges dans ce conseil, et ce qu'elles pèsent ensemble. */
      mesCharges: mien.map((c) => ({ classe: c.classe, matiere: c.matiere, coefficient: c.coefficient })),
      monPoids: mien.reduce((s, c) => s + c.coefficient, 0),
      aiValide: etat.validations.some((v) => v.personneId === portee.personneId),
      peutValider: garde.peut('conseils', 'valider') && conseil.etat === 'attente_validations',
      peutAppeler: garde.peut('conseils', 'tenir'),
      peutExcepter: garde.peut('conseils', 'excepter'),
      blocage,
      reclamations
    });
  } catch (error) {
    logger.error('SIS : la clôture ne s’est pas lue', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **POST — appeler les validations, ou ouvrir la mesure d'exception.**
 *
 * Appeler, c'est passer de la délibération à l'attente : tant qu'on délibère,
 * il n'y a rien à valider, et demander des voix sur des chiffres qui bougent
 * encore ferait signer autre chose que ce qui sera produit.
 */
export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const exception = corps.exception === true;

  /**
   * **La mesure d'exception se déclenche par un superStaff** (règle 18). Ce
   * n'est pas plus de monde qu'il faut, c'est un **responsable** : la
   * direction met son nom sur la décision et abaisse la barre des professeurs
   * de deux tiers à deux cinquièmes.
   */
  const verdict = await exigerEcran(request, 'conseils', exception ? 'excepter' : 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const conseil = await leConseil(base, id);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [auteur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    if (exception) {
      /**
       * **Un conseil clos, l'exception le rouvre** (règle 31, portée au
       * conseil) : c'est la seule voie de réouverture, et elle vide les
       * tuples gelés et les validations — un nouveau tour recommence de zéro
       * sur les chiffres révisés, pas sur des voix qui répondaient d'autre
       * chose.
       */
      if (conseil.etat === 'clos') {
        await base.transaction(async (tx) => {
          await degelerLeConseil(tx, id);
          await tx.delete(conseilsValidations).where(eq(conseilsValidations.conseilId, id));
          await tx
            .update(conseils)
            .set({
              etat: 'delibere',
              closLe: null,
              poidsAppele: null,
              poidsAtteint: null,
              exception: true,
              exceptionPar: auteur?.id ?? null,
              exceptionLe: new Date()
            })
            .where(eq(conseils.id, id));
        });

        await tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'ecriture',
          objet: 'conseil',
          objetId: id,
          detail: `réouverture — mesure d’exception sur « ${conseil.libelle} »`
        });

        return NextResponse.json({ exception: true, reouvert: true });
      }

      await base
        .update(conseils)
        .set({ exception: true, exceptionPar: auteur?.id ?? null, exceptionLe: new Date() })
        .where(eq(conseils.id, id));

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'conseil',
        objetId: id,
        detail: `mesure d’exception ouverte sur « ${conseil.libelle} »`
      });

      return NextResponse.json({ exception: true });
    }

    if (conseil.etat === 'clos') {
      return NextResponse.json({ error: 'conseil_clos' }, { status: 409 });
    }

    /**
     * **On n'appelle pas sur un en-tête vide.** Sans coefficient, le poids
     * appelé est nul : personne ne répondrait de rien, et zéro sur zéro
     * n'est pas une unanimité.
     */
    const enTete = await enTeteDuConseil(base, id);

    if (enTete.length === 0) {
      return NextResponse.json({ error: 'en_tete_vide' }, { status: 409 });
    }

    /**
     * **On n'appelle pas non plus sur une grille trouée** (règle 30, portée
     * au conseil) : signer des voix sur des chiffres qui vont encore bouger
     * répondrait d'autre chose que ce que la clôture produira.
     */
    const problemes = await problemesDeGel(base, {
      annee: conseil.annee,
      trimestre: conseil.trimestre,
      classeIds: conseil.classes.map((c) => c.id),
      enTete
    });

    if (!estGelable(problemes)) {
      return NextResponse.json({ error: 'conseil_non_gelable', ...problemes }, { status: 409 });
    }

    await base.update(conseils).set({ etat: 'attente_validations' }).where(eq(conseils.id, id));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      detail: `validations appelées sur « ${conseil.libelle} »`
    });

    return NextResponse.json({ etat: 'attente_validations' });
  } catch (error) {
    logger.error('SIS : l’appel aux validations a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **PUT — je valide.**
 *
 * **Depuis mon propre compte**, et en pratique depuis mon téléphone
 * (règle 17). Ma voix pèse le coefficient de ma matière, tel qu'il apparaît
 * dans l'en-tête — et si j'en porte plusieurs, elle pèse leur cumul : c'est
 * la matière qui pèse, pas la personne, et j'en porte plusieurs.
 */
export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'valider', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const conseil = await leConseil(base, id);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    if (conseil.etat === 'clos') {
      return NextResponse.json({ error: 'conseil_clos' }, { status: 409 });
    }

    /**
     * **On ne valide pas ce qui se délibère encore.** Les chiffres bougent
     * jusqu'à l'appel ; signer avant reviendrait à répondre d'autre chose que
     * ce qui sera produit.
     */
    if (conseil.etat !== 'attente_validations') {
      return NextResponse.json({ error: 'validations_non_appelees' }, { status: 409 });
    }

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    if (!moi) return NextResponse.json({ error: 'sans_fiche' }, { status: 409 });

    const enTete = await enTeteDuConseil(base, id);

    const charges = await chargesDuConseil(base, {
      annee: conseil.annee,
      classeIds: conseil.classes.map((c) => c.id),
      enTete
    });

    const miennes = charges.filter((c) => c.personneId === moi.id);
    const poids = miennes.reduce((s, c) => s + c.coefficient, 0);

    /**
     * **Le superStaff préside, il ne vote pas** — sauf sous mesure
     * d'exception, où sa voix vaut cinquante points. Il se reconnaît à ce
     * qu'il porte toute la scolarité sans tenir de charge dans ce conseil.
     */
    const preside = portee.toutes && miennes.length === 0;

    if (!preside && miennes.length === 0) {
      // Qui ne porte aucune matière de l'en-tête n'a rien à valider : sa voix
      // pèserait zéro, et l'écrire laisserait croire qu'elle compte.
      return NextResponse.json({ error: 'sans_charge' }, { status: 409 });
    }

    if (preside && !conseil.exception) {
      return NextResponse.json({ error: 'preside_sans_exception' }, { status: 409 });
    }

    await base
      .insert(conseilsValidations)
      .values({
        id: crypto.randomUUID(),
        conseilId: id,
        personneId: moi.id,
        // Le poids porté **au moment de valider** : l'en-tête peut bouger
        // après, et recalculer ferait dire autre chose que ce qui a été dit.
        poids: String(preside ? 0 : poids),
        preside
      })
      .onConflictDoNothing({
        target: [conseilsValidations.conseilId, conseilsValidations.personneId]
      });

    /** Le décompte se refait, et **le seuil se franchit tout seul**. */
    const apres = await etatDeLaCloture(base, conseil);
    let clos = false;
    let blocage: Awaited<ReturnType<typeof problemesDeGel>> | null = null;

    if (apres.decompte.atteint) {
      /**
       * **Le gel et le passage à `clos` réussissent ou échouent ensemble** :
       * un conseil clos sans ses tuples gelés n'aurait pas de bulletin à
       * produire, et un gel écrit sans le passage à `clos` laisserait des
       * tuples orphelins d'un conseil resté « en attente ».
       *
       * **Le seuil peut être atteint sur une grille trouée** — un trou
       * ouvert entre l'appel et cette dernière voix, malgré le contrôle déjà
       * fait à l'appel. Le refus ne perd alors rien : la voix qu'on vient de
       * donner reste enregistrée, seule la clôture attend. **Revalider**
       * (même déjà fait, l'insertion ci-dessus ne réécrit rien) refait ce
       * contrôle et referme dès que la grille est complète — inutile d'un
       * geste de plus rien que pour ça.
       */
      const resultat = await base.transaction(async (tx) => {
        const gel = await gelerLeConseil(tx, {
          conseilId: id,
          annee: conseil.annee,
          trimestre: conseil.trimestre,
          classeIds: conseil.classes.map((c) => c.id),
          enTete
        });

        if (!gel.ok) return gel;

        await tx
          .update(conseils)
          .set({
            etat: 'clos',
            closLe: new Date(),
            // **Ce qui a manqué reste écrit** : 71 % ne se lit pas comme 100 %.
            poidsAppele: String(apres.decompte.poidsAppele),
            poidsAtteint: String(apres.decompte.poidsAtteint)
          })
          .where(eq(conseils.id, id));

        return gel;
      });

      if (resultat.ok) {
        clos = true;
      } else {
        blocage = { trous: resultat.trous, manquantes: resultat.manquantes, reclamations: resultat.reclamations };
      }
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      detail: `validation ${preside ? '(présidence) ' : ''}— poids ${preside ? 0 : poids}, cumul ${apres.decompte.poidsAtteint}/${apres.decompte.poidsAppele}${clos ? ' — clos' : blocage ? ' — seuil atteint, grille incomplète' : ''}`
    });

    return NextResponse.json({
      valide: true,
      preside,
      poids: preside ? 0 : poids,
      clos,
      decompte: apres.decompte,
      blocage
    });
  } catch (error) {
    logger.error('SIS : la validation a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **DELETE — retirer ma validation.**
 *
 * Tant que le conseil n'est pas clos, on peut se reprendre : une voix donnée
 * par erreur sur une délibération qu'on n'avait pas lue doit pouvoir se
 * retirer. **Un conseil clos, lui, ne se rouvre pas ainsi** — il faut la
 * mesure d'exception (règle 18).
 */
export async function DELETE(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'valider', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const conseil = await leConseil(base, id);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    if (conseil.etat === 'clos') {
      return NextResponse.json({ error: 'conseil_clos' }, { status: 409 });
    }

    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    if (!moi) return NextResponse.json({ error: 'sans_fiche' }, { status: 409 });

    await base
      .delete(conseilsValidations)
      .where(
        and(eq(conseilsValidations.conseilId, id), eq(conseilsValidations.personneId, moi.id))
      );

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'conseil',
      objetId: id,
      detail: 'validation retirée'
    });

    return NextResponse.json({ retire: true });
  } catch (error) {
    logger.error('SIS : le retrait de validation a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
