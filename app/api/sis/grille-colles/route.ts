/**
 * **Les grilles des colles** (chantier 0.22, lot 2 ; 0.22.12).
 *
 * Une décision administrative, pour l'année : la direction pose, matière par
 * matière, une grille par type de colle — ses rubriques et leur maximum —, et
 * laquelle est la grille par défaut. Le staff et le colleur la lisent ; le
 * colleur note avec.
 *
 * **La note d'une colle est la somme des rubriques.** Aucun total ne
 * s'enregistre : le total des maxima se calcule à la lecture.
 *
 * **Une grille employée ne se réécrit pas** (Sadik, 31 oct.) : ses rubriques
 * portent des notes. La modifier en crée une nouvelle, qui devient la grille
 * par défaut ; l'ancienne reste celle des colles qu'elle a notées.
 *
 * **Retirer une grille** (0.22.19 ; Sadik, 25 nov.) : libre, elle s'efface ;
 * employée, elle se retire — hors des Paramètres et du choix des colleurs,
 * gardée par les colles qu'elle a notées. Une grille modifiée en une
 * nouvelle se retire de même. **Deux grilles d'une matière ne portent pas
 * le même nom**, casse et espaces mis à part.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { collesEvaluationsNotes, collesGrilles, collesGrillesChoisies, grilleColles, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireRubriques, memeNom, totalDesMaxima, type RubriqueSaisie } from '@/lib/sis/grille-colles';
import { rubriquesDes } from '@/lib/sis/grilles-de-colle';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

async function anneeCourante(base: Base): Promise<string> {
  const configuration = await lireLaConfiguration(base);
  return anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
}

function echec(error: unknown, quoi: string) {
  if (error instanceof ConfigurationIncomplete) {
    return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
  }

  logger.error(`SIS : la grille des colles ne s’est pas ${quoi}`, {
    error: error instanceof Error ? error.message : 'inconnu'
  });

  return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
}

/** Les grilles employées parmi celles-ci : choisies par une colle, ou dont une rubrique porte une note. */
async function employees(base: Base | Tx, grilleIds: string[]): Promise<Set<string>> {
  if (!grilleIds.length) return new Set();
  const [choisies, notees] = await Promise.all([
    base.selectDistinct({ id: collesGrillesChoisies.grilleId }).from(collesGrillesChoisies).where(inArray(collesGrillesChoisies.grilleId, grilleIds)),
    base
      .selectDistinct({ id: grilleColles.grilleId })
      .from(collesEvaluationsNotes)
      .innerJoin(grilleColles, eq(grilleColles.id, collesEvaluationsNotes.rubriqueId))
      .where(inArray(grilleColles.grilleId, grilleIds))
  ]);
  return new Set([...choisies, ...notees].map((g) => g.id).filter((id): id is string => !!id));
}

/** Le nom d'une grille, tel qu'écrit ; rien s'il est vide. */
const nomLu = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 80) || null : null);

/** Les rubriques d'une grille, identiques en tout : libellé, maximum, ordre. */
const memesRubriques = (avant: Array<{ id: string; libelle: string; maximum: number }>, apres: RubriqueSaisie[]) =>
  avant.length === apres.length && avant.every((r, i) => apres[i].id === r.id && apres[i].libelle === r.libelle && Number(apres[i].maximum) === r.maximum);

async function poserLesRubriques(tx: Tx, grille: { id: string; annee: string; matiereId: string }, rubriques: RubriqueSaisie[], gardees: Set<string>) {
  for (const [rang, r] of rubriques.entries()) {
    if (r.id && gardees.has(r.id)) {
      await tx.update(grilleColles).set({ rang, libelle: r.libelle, maximum: r.maximum }).where(eq(grilleColles.id, r.id));
    } else {
      await tx.insert(grilleColles).values({ id: crypto.randomUUID(), annee: grille.annee, matiereId: grille.matiereId, grilleId: grille.id, rang, libelle: r.libelle, maximum: r.maximum });
    }
  }
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'grille_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const annee = await anneeCourante(base);

    const [grilles, catalogue] = await Promise.all([
      base
        .select({ id: collesGrilles.id, matiereId: collesGrilles.matiereId, nom: collesGrilles.nom, parDefaut: collesGrilles.parDefaut })
        .from(collesGrilles)
        .where(and(eq(collesGrilles.annee, annee), isNull(collesGrilles.retireeLe)))
        .orderBy(sql`${collesGrilles.parDefaut} desc`, asc(collesGrilles.creeLe), asc(collesGrilles.id)),
      base.select({ id: matieres.id, nom: matieres.nom, nomCourt: matieres.nomCourt }).from(matieres).orderBy(asc(matieres.rang), asc(matieres.nom))
    ]);
    const ids = grilles.map((g) => g.id);
    const [rubriques, enUsage] = await Promise.all([rubriquesDes(base, ids), employees(base, ids)]);

    return NextResponse.json({
      annee,
      matieres: catalogue,
      // Dans l'ordre des matières du centre, et seulement celles qui ont une grille.
      grille: catalogue
        .map((m) => ({
          matiereId: m.id,
          grilles: grilles
            .filter((g) => g.matiereId === m.id)
            .map((g) => ({
              id: g.id,
              nom: g.nom,
              parDefaut: g.parDefaut,
              employee: enUsage.has(g.id),
              rubriques: (rubriques.get(g.id) ?? []).map(({ id, libelle, maximum }) => ({ id, libelle, maximum: String(maximum) }))
            }))
        }))
        .filter((m) => m.grilles.length > 0),
      peutEcrire: verdict.garde.ecrit('grille_colles')
    });
  } catch (error) {
    return echec(error, 'lue');
  }
}

/**
 * **PUT — une grille, en entier.**
 *
 * Sans `grilleId`, une grille nouvelle pour la matière — la grille par défaut
 * si elle est la première. Avec, la grille se réécrit en place **si rien ne
 * l'emploie**, en gardant l'identifiant des rubriques qui restent ;
 * employée, ses rubriques changées font une grille nouvelle, par défaut, et
 * l'ancienne demeure. Son nom seul se corrige toujours en place. Une liste
 * vide retire une grille que rien n'emploie.
 */
export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'grille_colles', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : '';
  const grilleId = typeof corps.grilleId === 'string' && corps.grilleId ? corps.grilleId : null;
  const nom = nomLu(corps.nom);

  const lecture = lireRubriques(corps.rubriques);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.error, rang: lecture.rang }, { status: 400 });
  }

  try {
    const base = baseSis();

    const [matiere] = await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
    if (!matiere) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 409 });
    }

    const annee = await anneeCourante(base);
    // Les grilles en service de la matière : une retirée n'y compte plus.
    const deLaMatiere = and(eq(collesGrilles.annee, annee), eq(collesGrilles.matiereId, matiere.id), isNull(collesGrilles.retireeLe));
    let detail = '';

    const issue = await base.transaction(async (tx) => {
      const existantes = await tx.select({ id: collesGrilles.id, nom: collesGrilles.nom, parDefaut: collesGrilles.parDefaut }).from(collesGrilles).where(deLaMatiere);
      // Un nom pris par une autre grille de la matière — sauf pour retirer.
      if (lecture.rubriques.length && existantes.some((g) => g.id !== grilleId && memeNom(g.nom, nom))) return { error: 'nom_pris' } as const;

      // Une grille nouvelle.
      if (!grilleId) {
        if (!lecture.rubriques.length) return { error: 'grille_vide' } as const;
        const id = crypto.randomUUID();
        await tx.insert(collesGrilles).values({ id, annee, matiereId: matiere.id, nom, parDefaut: existantes.length === 0 });
        await poserLesRubriques(tx, { id, annee, matiereId: matiere.id }, lecture.rubriques, new Set());
        detail = `${matiere.nom} : grille ajoutée, ${lecture.rubriques.length} rubrique(s), sur ${totalDesMaxima(lecture.rubriques)}`;
        return { grilleId: id } as const;
      }

      const laGrille = existantes.find((g) => g.id === grilleId);
      if (!laGrille) return { error: 'grille_inconnue' } as const;
      const avant = (await rubriquesDes(tx, [grilleId])).get(grilleId) ?? [];
      const employee = (await employees(tx, [grilleId])).has(grilleId);

      // Une grille retirée : libre, elle s'efface ; employée, elle se retire et ses colles la gardent.
      // La grille par défaut passe à la plus ancienne qui reste.
      if (!lecture.rubriques.length) {
        if (employee) {
          await tx.update(collesGrilles).set({ retireeLe: new Date(), parDefaut: false }).where(eq(collesGrilles.id, grilleId));
        } else {
          await tx.delete(grilleColles).where(eq(grilleColles.grilleId, grilleId));
          await tx.delete(collesGrilles).where(eq(collesGrilles.id, grilleId));
        }
        if (laGrille.parDefaut) {
          const [suivante] = await tx.select({ id: collesGrilles.id }).from(collesGrilles).where(deLaMatiere).orderBy(asc(collesGrilles.creeLe)).limit(1);
          if (suivante) await tx.update(collesGrilles).set({ parDefaut: true }).where(eq(collesGrilles.id, suivante.id));
        }
        detail = `${matiere.nom} : grille ${employee ? 'retirée, gardée par ses colles' : 'effacée'}`;
        return { grilleId: null } as const;
      }

      await tx.update(collesGrilles).set({ nom }).where(eq(collesGrilles.id, grilleId));
      if (memesRubriques(avant, lecture.rubriques)) {
        detail = `${matiere.nom} : grille renommée`;
        return { grilleId } as const;
      }

      // Employée : la grille modifiée en devient une nouvelle, par défaut ; l'ancienne se retire, ses colles la gardent.
      if (employee) {
        const id = crypto.randomUUID();
        await tx.update(collesGrilles).set({ parDefaut: false }).where(deLaMatiere);
        await tx.update(collesGrilles).set({ retireeLe: new Date() }).where(eq(collesGrilles.id, grilleId));
        await tx.insert(collesGrilles).values({ id, annee, matiereId: matiere.id, nom, parDefaut: true });
        await poserLesRubriques(tx, { id, annee, matiereId: matiere.id }, lecture.rubriques.map(({ id: _, ...r }) => r), new Set());
        detail = `${matiere.nom} : grille employée, reprise en une nouvelle, par défaut — ${lecture.rubriques.length} rubrique(s), sur ${totalDesMaxima(lecture.rubriques)}`;
        return { grilleId: id, nouvelle: true } as const;
      }

      // Libre : réécrite en place, en gardant l'identifiant des rubriques qui restent.
      const dAvant = new Set(avant.map((r) => r.id));
      const gardees = new Set(lecture.rubriques.flatMap((r) => (r.id && dAvant.has(r.id) ? [r.id] : [])));
      const retirees = [...dAvant].filter((id) => !gardees.has(id));
      if (retirees.length) await tx.delete(grilleColles).where(and(eq(grilleColles.grilleId, grilleId), inArray(grilleColles.id, retirees)));
      await poserLesRubriques(tx, { id: grilleId, annee, matiereId: matiere.id }, lecture.rubriques, gardees);
      detail = `${matiere.nom} : ${lecture.rubriques.length} rubrique(s), sur ${totalDesMaxima(lecture.rubriques)}`;
      return { grilleId } as const;
    });

    if ('error' in issue) {
      return NextResponse.json({ error: issue.error, ...(issue.error === 'nom_pris' ? { champs: ['nom'] } : {}) }, { status: issue.error === 'grille_vide' ? 400 : 409 });
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'grille_colles',
      objetId: `${annee}/${matiere.id}`,
      detail
    });

    return NextResponse.json({ matiereId: matiere.id, annee, ...issue });
  } catch (error) {
    return echec(error, 'écrite');
  }
}

/** **PATCH — la grille par défaut d'une matière** : celle que les colles prennent d'elles-mêmes. */
export async function PATCH(request: NextRequest) {
  const verdict = await exigerEcran(request, 'grille_colles', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const grilleId = typeof corps.grilleId === 'string' ? corps.grilleId : '';

  try {
    const base = baseSis();
    const [grille] = await base
      .select({ id: collesGrilles.id, annee: collesGrilles.annee, matiereId: collesGrilles.matiereId })
      .from(collesGrilles)
      .where(and(eq(collesGrilles.id, grilleId), isNull(collesGrilles.retireeLe)))
      .limit(1);
    if (!grille) return NextResponse.json({ error: 'grille_inconnue' }, { status: 409 });

    await base.transaction(async (tx) => {
      await tx.update(collesGrilles).set({ parDefaut: false }).where(and(eq(collesGrilles.annee, grille.annee), eq(collesGrilles.matiereId, grille.matiereId)));
      await tx.update(collesGrilles).set({ parDefaut: true }).where(eq(collesGrilles.id, grille.id));
    });

    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'grille_colles',
      objetId: `${grille.annee}/${grille.matiereId}`,
      detail: 'grille par défaut changée'
    });
    return NextResponse.json({ grilleId: grille.id });
  } catch (error) {
    return echec(error, 'écrite');
  }
}
