/**
 * **Le catalogue des barèmes** (chantier 0.04, lot 6, règle 12).
 *
 * **Un barème ne décide de rien.** Il ne s'adopte pas, ne s'attache à rien,
 * ne pèse sur aucun conseil : il sert à *ne pas saisir quarante nombres à la
 * main*. On en charge un, les coefficients se déroulent dans la page du
 * conseil, et à partir de là ce sont des nombres du conseil comme les autres.
 *
 * **Rien ne référence un barème**, et c'est ce qui rend vraies les deux
 * conséquences de la règle 12 : la grille d'origine ne bouge jamais, et un
 * conseil tenu ne change plus de chiffres. Le chargement recopie.
 *
 * **La liste s'augmente autant qu'elle se corrige.** Un barème de concours n'a
 * aucune raison de couvrir tout ce que le centre enseigne : ajouter une
 * matière est une opération de premier rang, pas un rattrapage.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { baremes, baremesLignes, matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** Les deux filières du centre, et rien d'autre (plan, lot 6). */
const FILIERES = ['MP', 'ECS'] as const;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'baremes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();

    const lignes = await base
      .select({
        id: baremes.id,
        ecole: baremes.ecole,
        filiere: baremes.filiere,
        libelle: baremes.libelle,
        source: baremes.source,
        aVerifier: baremes.aVerifier,
        parDefaut: baremes.parDefaut
      })
      .from(baremes)
      .orderBy(asc(baremes.filiere), asc(baremes.ecole), asc(baremes.libelle));

    const poids = lignes.length
      ? await base
          .select({
            baremeId: baremesLignes.baremeId,
            matiereId: baremesLignes.matiereId,
            matiere: matieres.nom,
            matiereCourt: matieres.nomCourt,
            coefficient: baremesLignes.coefficient,
            intituleSource: baremesLignes.intituleSource
          })
          .from(baremesLignes)
          .innerJoin(matieres, eq(matieres.id, baremesLignes.matiereId))
          .where(
            inArray(
              baremesLignes.baremeId,
              lignes.map((b) => b.id)
            )
          )
          .orderBy(asc(matieres.nom))
      : [];

    return NextResponse.json({
      filieres: FILIERES,
      /** Toutes les matières du centre : c'est dans celles-là qu'on ajoute. */
      matieres: await base
        .select({ id: matieres.id, nom: matieres.nom, nomCourt: matieres.nomCourt })
        .from(matieres)
        .orderBy(asc(matieres.nom)),
      baremes: lignes.map((b) => ({
        ...b,
        lignes: poids.filter((p) => p.baremeId === b.id)
      })),
      peutEcrire: verdict.garde.peut('baremes', 'ecrire')
    });
  } catch (error) {
    logger.error('SIS : les barèmes ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **POST — créer un barème**, relevé d'une école ou taillé sur mesure.
 *
 * Il naît **vide et à vérifier** : un barème relevé n'est pas un barème
 * confronté à la publication officielle, et laisser croire l'inverse serait
 * le plus sûr moyen de produire une moyenne générale fausse sur un document
 * officiel.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'baremes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const filiere = texte(corps.filiere);
  const libelle = texte(corps.libelle);
  const ecole = texte(corps.ecole) || null;

  if (!FILIERES.includes(filiere as (typeof FILIERES)[number])) {
    return NextResponse.json({ error: 'filiere_inconnue', champs: ['filiere'] }, { status: 400 });
  }

  if (!libelle) {
    return NextResponse.json({ error: 'libelle_manquant', champs: ['libelle'] }, { status: 400 });
  }

  try {
    const base = baseSis();

    /**
     * **Le doublon se refuse avant d'écrire, pas après.** L'index unique
     * l'attrape aussi, mais Drizzle enveloppe l'erreur du pilote — son
     * message ne dit que « Failed query », et le nom de la contrainte vit
     * dans la cause. Lire une chaîne de pilote pour en tirer un refus métier
     * est fragile par nature : ce qui doit se nommer se vérifie.
     */
    const [jumeau] = await base
      .select({ id: baremes.id })
      .from(baremes)
      .where(
        and(
          eq(baremes.filiere, filiere),
          eq(baremes.libelle, libelle),
          ecole === null ? isNull(baremes.ecole) : eq(baremes.ecole, ecole)
        )
      )
      .limit(1);

    if (jumeau) {
      return NextResponse.json({ error: 'bareme_deja_la', champs: ['libelle'] }, { status: 409 });
    }

    const [auteur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    const id = crypto.randomUUID();

    await base.insert(baremes).values({
      id,
      ecole,
      filiere,
      libelle,
      source: texte(corps.source) || null,
      creePar: auteur?.id ?? null
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'bareme',
      objetId: id,
      detail: `« ${libelle} » créé (${filiere}${ecole ? `, ${ecole}` : ''})`
    });

    return NextResponse.json({ id, libelle, filiere, ecole, aVerifier: true, lignes: [] });
  } catch (error) {
    logger.error('SIS : le barème ne s’est pas créé', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
