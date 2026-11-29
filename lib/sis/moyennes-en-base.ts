/**
 * **Les grilles de moyennes, lues une seule fois pour deux usages.**
 *
 * L'écran les affiche, et le gel les écrit (règle 28). Les deux doivent voir
 * **exactement** les mêmes nombres : un gel qui recalculerait à sa façon
 * écrirait au bulletin autre chose que ce qui était sous les yeux au moment
 * où on a cliqué. C'est pour cela que le calcul est ici, et nulle part deux
 * fois.
 *
 * **Rien ne se stocke au passage** (règle 3) : l'harmonisation se refait à
 * chaque lecture, parce qu'elle dépend des extrêmes de l'épreuve et qu'une
 * copie rouverte déplace toute la classe.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  devoirs,
  inscriptions,
  matieres,
  notes,
  periodes,
  periodesClasses,
  personnes,
  trimestres
} from '@/db/schema';
import { etendueSurLesNotes, type Portee } from '@/lib/sis/portee';
import type { TableauDesLiens } from '@/lib/sis/liens';
import { notesSur20, nombreOuRien, pourAfficher, type Copie } from '@/lib/sis/calcul';
import { trimestreDuJour } from '@/lib/sis/devoir';
import { nomAffiche } from '@/lib/sis/noms';
import type { Grille } from '@/lib/sis/moyennes';
import { notesDuDevoirColles } from '@/lib/sis/devoir-colles';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import { estDispense, lesDispenses } from '@/lib/sis/dispenses';
import { poserLesColonnesDeColles } from '@/lib/sis/colonne-des-colles';
import { logger } from '@/lib/logger';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { jourDuCentre } from '@/lib/sis/horloge';

type Base = ReturnType<typeof baseSis>;

export async function grillesDesMoyennes(
  base: Base,
  {
    annee,
    portee,
    tableau,
    classeIds
  }: {
    annee: string;
    portee: Portee;
    tableau: TableauDesLiens;
    /**
     * Les seules classes à rendre — celles d'un conseil. L'échelle d'une
     * épreuve reste celle de toutes ses copies (règle 4) : seules les grilles
     * des autres classes ne se calculent pas.
     */
    classeIds?: string[];
  }
): Promise<Grille[]> {
  // La colonne « Colle » de chaque matière, chaque trimestre commencé (0.04.14) : posée si elle manque.
  // Elle ne retient jamais la lecture : un échec se journalise, la grille se montre sans elle (27 nov.).
  try {
    const { fuseau } = await lireLaConfiguration(base);
    await poserLesColonnesDeColles(base, annee, jourDuCentre(new Date(), fuseau));
  } catch (erreur) {
    logger.error('SIS : la colonne des colles ne s’est pas posée', { error: erreur instanceof Error ? erreur.message : 'inconnu' });
  }

  const bornes = await base
    .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
    .from(trimestres)
    .where(eq(trimestres.annee, annee))
    .orderBy(asc(trimestres.rang));

  /** Tous les devoirs publiés de l'année, avec ce qui les pèse et les échelle. */
  const lesDevoirs = await base
    .select({
      id: devoirs.id,
      libelle: periodes.libelle,
      jour: periodes.debutLe,
      matiereId: periodes.matiereId,
      matiere: matieres.nom,
      coefficient: devoirs.coefficient,
      noteMin20: devoirs.noteMin20,
      noteMax20: devoirs.noteMax20,
      bareme: devoirs.bareme,
      periodeId: devoirs.periodeId,
      source: devoirs.source,
      renduLe: devoirs.renduLe
    })
    .from(devoirs)
    .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    .where(eq(periodes.annee, annee))
    .orderBy(asc(periodes.debutLe));

  if (lesDevoirs.length === 0) return [];

  const toutesLesNotes = await base
    .select({
      devoirId: notes.devoirId,
      personneId: notes.personneId,
      valeur: notes.valeur,
      absent: notes.absent,
      sur20Fixee: notes.sur20Fixee
    })
    .from(notes)
    .where(
      inArray(
        notes.devoirId,
        lesDevoirs.map((d) => d.id)
      )
    );

  const eleves = await base
    .select({
      personneId: personnes.id,
      nom: personnes.nom,
      prenom: personnes.prenom,
      classeId: inscriptions.classeId,
      classe: classes.nom
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(classeIds ? and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, classeIds.length ? classeIds : ['—'])) : eq(inscriptions.annee, annee))
    .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));

  /**
   * **L'harmonisation porte sur l'épreuve entière** (règle 4) — le devoir et
   * toutes ses classes, sans distinction. Classe par classe, on obtiendrait
   * autant d'échelles que de classes, sous lesquelles un rang ne veut plus
   * rien dire.
   */
  const sur20 = new Map<string, Map<string, number>>();

  for (const d of lesDevoirs) {
    // L'échelle commune (0.13.6) : la fourchette entière, sinon le barème, sinon rien.
    if ((d.noteMin20 === null || d.noteMax20 === null) && d.bareme === null) continue;

    const copies: Copie[] = toutesLesNotes
      .filter((n) => n.devoirId === d.id)
      .map((n) => ({
        personneId: n.personneId,
        valeur: n.valeur === null ? null : Number(n.valeur),
        absent: n.absent,
        sur20Fixee: n.sur20Fixee === null ? null : Number(n.sur20Fixee)
      }));

    const h = notesSur20(copies, { bareme: nombreOuRien(d.bareme), min: nombreOuRien(d.noteMin20), max: nombreOuRien(d.noteMax20) });
    if (h.ok) sur20.set(d.id, h.notes);
  }

  /**
   * **Le devoir « Colles »** (0.22, lot 9) : ses notes sont la moyenne de
   * colles de sa matière, sur son trimestre, pour chaque élève de ses
   * classes — déjà sur 20, sans harmonisation. Elles se lisent ici, à chaque
   * calcul, par le même calcul que la fiche et l'écran *Colles* ; rien ne
   * s'écrit dans `notes`.
   */
  // Les colles se lisent **une fois** pour toutes les colonnes : chacune les relirait,
  // biais des colleurs compris, sur toute l'année (29 nov. : 22 colonnes, 4 s au conseil).
  const lesClasses = new Set(eleves.map((e) => e.classeId));
  const visees = new Map<string, string[]>();
  const devoirsColles: typeof lesDevoirs = [];
  const lesPeriodes = lesDevoirs.filter((d) => d.source === 'colles').map((d) => d.periodeId);
  if (lesPeriodes.length) {
    const cibles = await base.select({ periodeId: periodesClasses.periodeId, classeId: periodesClasses.classeId }).from(periodesClasses).where(inArray(periodesClasses.periodeId, lesPeriodes));
    for (const c of cibles) visees.set(c.periodeId, [...(visees.get(c.periodeId) ?? []), c.classeId]);
    for (const d of lesDevoirs) if (d.source === 'colles' && (visees.get(d.periodeId) ?? []).some((c) => lesClasses.has(c))) devoirsColles.push(d);
  }
  const lesColles = devoirsColles.length ? await collesDesEleves(base, { annee, eleveIds: eleves.map((e) => e.personneId) }) : new Map();
  const posees = new Map(toutesLesNotes.filter((n) => !n.absent && n.valeur !== null).map((n) => [`${n.devoirId}\u0000${n.personneId}`, Number(n.valeur)]));
  const classesDuDevoir = new Map<string, string[]>();
  for (const d of devoirsColles) {
    const { eleves: lesSiens, moyennes } = await notesDuDevoirColles(base, d, annee, bornes, { colles: lesColles, classeIds: (visees.get(d.periodeId) ?? []).filter((c) => lesClasses.has(c)) });
    classesDuDevoir.set(d.id, [...new Set(lesSiens.map((e) => e.classeId))]);
    const parEleve = new Map<string, number>();
    for (const [personneId, moyenne] of moyennes) {
      // La moyenne de colles fait la note ; à défaut, celle que la direction a posée.
      const note = moyenne ?? posees.get(`${d.id}\u0000${personneId}`) ?? null;
      if (note !== null) parEleve.set(personneId, note);
    }
    sur20.set(d.id, parEleve);
  }

  /** Les classes où une épreuve a des copies : la grille d'une classe n'en montre pas d'autres. */
  const classeDe = new Map(eleves.map((e) => [e.personneId, e.classeId]));
  const classesNotees = new Map<string, Set<string>>();
  for (const n of toutesLesNotes) {
    const c = classeDe.get(n.personneId);
    if (!c) continue;
    const s = classesNotees.get(n.devoirId) ?? new Set<string>();
    s.add(c);
    classesNotees.set(n.devoirId, s);
  }

  /** Les copies déclarées absentes — une ligne de `notes`, et non l'absence de ligne. */
  // Un absent qui a reçu une note décidée (0.13.8) a une note : il n'est plus compté absent.
  const declares = new Set(
    toutesLesNotes.filter((n) => n.absent && n.sur20Fixee === null).map((n) => `${n.devoirId}\u0000${n.personneId}`)
  );

  // Un élève dispensé d'une matière n'est pas dans sa grille (0.04.12) : ni case, ni moyenne, ni rang.
  const dispenses = await lesDispenses(base, annee);

  const parClasse = new Map<string, typeof eleves>();
  for (const e of eleves) {
    parClasse.set(e.classeId, [...(parClasse.get(e.classeId) ?? []), e]);
  }

  /** Rien pour ce qui n'a pas de matière : une moyenne de quoi ? */
  const devoirsParMatiere = new Map<string, typeof lesDevoirs>();
  for (const d of lesDevoirs) {
    if (!d.matiereId) continue;
    devoirsParMatiere.set(d.matiereId, [...(devoirsParMatiere.get(d.matiereId) ?? []), d]);
  }

  const grilles: Grille[] = [];

  for (const [classeId, sesEleves] of parClasse) {
    for (const [matiereId, sesDevoirs] of devoirsParMatiere) {
      // **La classe est la seule limite** (règle 29). La matière n'en est pas
      // une : les professeurs d'une classe forment une équipe, et restreindre
      // chacun à la sienne les traiterait en intrus chez leurs propres élèves.
      //
      // La portée de l'écran vaut aussi ici : un remplaçant ne voit pas ce qui
      // précède son arrivée (règle 23).
      const lisibles = sesDevoirs.filter(
        (d) => portee.toutes || etendueSurLesNotes(tableau, portee, classeId, d.jour) === 'classe'
      );

      // Un devoir ne concerne cette classe que si l'un de ses élèves y a une
      // note. On lit cette forme-là : elle suffit à ranger, et elle ne demande
      // pas une requête de plus.
      // Un devoir « Colles » concerne les classes qu'il vise : il n'a pas de copie.
      const concernes = lisibles.filter((d) =>
        d.source === 'colles'
          ? (classesDuDevoir.get(d.id) ?? []).includes(classeId)
          : (classesNotees.get(d.id)?.has(classeId) ?? false)
      );

      if (concernes.length === 0) continue;

      grilles.push({
        classeId,
        classe: sesEleves[0].classe,
        matiereId,
        matiere: concernes[0].matiere ?? matiereId,
        devoirs: concernes.map((d) => ({
          id: d.id,
          libelle: d.libelle,
          jour: d.jour,
          trimestre: trimestreDuJour(d.jour, bornes)?.rang ?? null,
          coefficient: d.coefficient,
          sansEchelle: d.source !== 'colles' && (d.noteMin20 === null || d.noteMax20 === null) && d.bareme === null,
          rendu: d.source === 'colles' || d.renduLe !== null,
          source: d.source
        })),
        // Un dispensé n'y entre que par une note décidée ou une moyenne de
        // colles posée (0.13.8) : elle compte, et ses autres cases sont
        // dispensées, pas trouées.
        eleves: sesEleves
          .filter((e) => !estDispense(dispenses, e.personneId, matiereId) || concernes.some((d) => sur20.get(d.id)?.has(e.personneId)))
          .map((e) => ({
            personneId: e.personneId,
            eleve: nomAffiche(e.prenom, e.nom),
            notes: Object.fromEntries(
              concernes.map((d) => {
                const n = sur20.get(d.id)?.get(e.personneId);
                return [d.id, n === undefined ? null : pourAfficher(n)];
              })
            ),
            ...(estDispense(dispenses, e.personneId, matiereId)
              ? { dispenses: concernes.filter((d) => !sur20.get(d.id)?.has(e.personneId)).map((d) => d.id) }
              : {}),
            // Déclarés absents : la grille les rend `null` comme les cases
            // oubliées, et seule cette liste les en distingue (règle 30).
            absents: concernes
              .filter((d) => declares.has(`${d.id}\u0000${e.personneId}`))
              .map((d) => d.id)
          }))
      });
    }
  }

  return grilles.sort((a, b) => a.classe.localeCompare(b.classe) || a.matiere.localeCompare(b.matiere));
}
