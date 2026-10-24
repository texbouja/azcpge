/**
 * **Un barème du catalogue : le corriger, l'augmenter, le retirer**
 * (chantier 0.04, lot 6, règle 12).
 *
 * **Éditer, ce n'est pas seulement changer un chiffre** : c'est **ajouter les
 * matières qui manquent**. Un barème de concours n'a aucune raison de couvrir
 * tout ce que le centre enseigne — telle matière n'y figure jamais, telle
 * langue n'y figure que sous certaines formes. L'ajout est donc une opération
 * de premier rang, et non un rattrapage.
 *
 * **Le retirer ne défait aucun conseil.** Rien ne référence un barème : le
 * chargement recopie. Supprimer celui de l'an dernier ne recompose pas le
 * conseil qui s'en est servi.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { baremes, baremesLignes, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

const nombre = (v: unknown): string | null => {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(propre) && Number(propre) > 0 ? propre : null;
};

/**
 * **PATCH — poser, corriger ou retirer le poids d'une matière.**
 *
 * Un coefficient vide **retire la ligne** : une matière à zéro ne pèse rien,
 * et une ligne qui ne pèse rien encombre l'en-tête du conseil sans rien y
 * dire. Ne pas figurer au barème est un état ; peser zéro serait une
 * décision.
 */
export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'baremes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();

    const [bareme] = await base.select().from(baremes).where(eq(baremes.id, id)).limit(1);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!bareme) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /** Ce qui touche au barème lui-même — son nom, sa source, sa vérification. */
    if (corps.matiereId === undefined) {
      const texte = (v: unknown, defaut: string | null) =>
        v === undefined ? defaut : typeof v === 'string' && v.trim() ? v.trim() : null;

      const libelle = texte(corps.libelle, bareme.libelle);

      if (!libelle) {
        return NextResponse.json({ error: 'libelle_manquant', champs: ['libelle'] }, { status: 400 });
      }

      // **Un seul par défaut par filière** (0.04.5) : le marquer démarque l'autre.
      if (corps.parDefaut !== undefined) {
        const veut = corps.parDefaut === true;
        await base.transaction(async (tx) => {
          if (veut) await tx.update(baremes).set({ parDefaut: false }).where(and(eq(baremes.filiere, bareme.filiere), eq(baremes.parDefaut, true)));
          await tx.update(baremes).set({ parDefaut: veut }).where(eq(baremes.id, id));
        });
        await tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'ecriture',
          objet: 'bareme',
          objetId: id,
          detail: `« ${bareme.libelle} » ${veut ? 'devient' : 'n’est plus'} le barème par défaut ${bareme.filiere}`
        });
        return NextResponse.json({ id, parDefaut: veut });
      }

      await base
        .update(baremes)
        .set({
          libelle,
          ecole: texte(corps.ecole, bareme.ecole),
          source: texte(corps.source, bareme.source),
          /**
           * **Seul un humain lève le doute.** `aVerifier` passe à faux quand
           * quelqu'un déclare avoir confronté le barème à sa publication —
           * jamais parce que l'application l'a relu.
           */
          aVerifier: corps.aVerifier === undefined ? bareme.aVerifier : corps.aVerifier !== false
        })
        .where(eq(baremes.id, id));

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'bareme',
        objetId: id,
        detail: `« ${libelle} » modifié`
      });

      return NextResponse.json({ id, libelle });
    }

    /** Ce qui touche à une matière du barème. */
    const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : '';

    const [connue] = await base
      .select({ id: matieres.id, nom: matieres.nom })
      .from(matieres)
      .where(eq(matieres.id, matiereId))
      .limit(1);

    if (!connue) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 409 });
    }

    const ou = and(eq(baremesLignes.baremeId, id), eq(baremesLignes.matiereId, matiereId));
    const coefficient = nombre(corps.coefficient);
    const vide = corps.coefficient === null || corps.coefficient === '';

    if (vide) {
      await base.delete(baremesLignes).where(ou);

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'bareme',
        objetId: id,
        detail: `${connue.nom} retirée de « ${bareme.libelle} »`
      });

      return NextResponse.json({ matiereId, coefficient: null });
    }

    if (coefficient === null) {
      return NextResponse.json(
        { error: 'coefficient_invalide', champs: ['coefficient'] },
        { status: 400 }
      );
    }

    const intituleSource =
      corps.intituleSource === undefined
        ? undefined
        : typeof corps.intituleSource === 'string' && corps.intituleSource.trim()
          ? corps.intituleSource.trim()
          : null;

    await base
      .insert(baremesLignes)
      .values({
        id: crypto.randomUUID(),
        baremeId: id,
        matiereId,
        coefficient,
        intituleSource: intituleSource ?? null
      })
      .onConflictDoUpdate({
        target: [baremesLignes.baremeId, baremesLignes.matiereId],
        set: intituleSource === undefined ? { coefficient } : { coefficient, intituleSource }
      });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'bareme',
      objetId: id,
      detail: `${connue.nom} à ${coefficient} dans « ${bareme.libelle} »`
    });

    return NextResponse.json({ matiereId, coefficient });
  } catch (error) {
    logger.error('SIS : le barème ne s’est pas modifié', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/** **DELETE — retirer un barème du catalogue.** Aucun conseil n'en dépend. */
export async function DELETE(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'baremes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();

    const [bareme] = await base
      .select({ libelle: baremes.libelle })
      .from(baremes)
      .where(eq(baremes.id, id))
      .limit(1);

    if (!bareme) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    await base.delete(baremes).where(eq(baremes.id, id));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'bareme',
      objetId: id,
      detail: `« ${bareme.libelle} » retiré du catalogue`
    });

    return NextResponse.json({ retire: true });
  } catch (error) {
    logger.error('SIS : le barème ne s’est pas retiré', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
