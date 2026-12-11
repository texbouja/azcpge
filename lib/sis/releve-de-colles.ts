/**
 * **Le relevé des colles, lu en base** — ce que *Relevés de colles* et son
 * export lisent (0.04.11).
 *
 * **Le relevé des colles d'une classe** (chantier 0.22, lot 9 ; 0.22.1) :
 * chaque colle notée, semaine après semaine, avec son colleur.
 *
 * Son droit à lui (`colles`, consulter — 0081 ; l'élève ne l'a pas), la même
 * limite que *Relevés de l'écrit* : la portée des relevés (0.04.10). Qui
 * tient le temps voit toutes les classes ; un professeur, toutes celles où il
 * intervient — cours, colles, simulations —, toutes matières (règle 29) ; un
 * colleur sans classe, ses matières seulement. La moyenne ne se sert pas : elle se calcule dans la
 * page, avec le même calcul que la fiche (`colles-moyenne.ts`).
 *
 * Les semaines sont celles de la classe (`semainesDeColle`) : une colonne par
 * semaine de colle, qu'un élève y soit passé ou non.
 *
 * **Les matières sont celles que la classe colle** (0.22.6) : celles de son
 * colloscope, et celles déjà notées. Tirées des seules notes, une classe sans
 * colle évaluée n'avait aucune grille — l'écran restait vide jusqu'à la
 * première note.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, collesCreneaux, collesLignes, colloscopes, devoirs, inscriptions, matieres, notes, periodes, periodesClasses, personnes, trimestres } from '@/db/schema';
import { lesDispenses, estDispense } from '@/lib/sis/dispenses';
import { tientLeTemps } from '@/lib/sis/portee';
import { porteeDesReleves } from '@/lib/sis/portee-des-releves';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import { fenetresDeLaClasse } from '@/lib/sis/colloscope-en-base';
import { semainesDeColle } from '@/lib/sis/colles-dates';
import { nomAffiche } from '@/lib/sis/noms';

import type { Garde } from '@/lib/sis/garde';

export async function relevesDeColles(base: ReturnType<typeof baseSis>, garde: Garde) {
  const configuration = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
  const annee = anneeScolaire(aujourdhui);
  // La portée des relevés (0.04.10) : toute classe où l'on intervient — cours,
  // colles, simulations ; un colleur sans classe n'y lit que ses matières.
  const portee = await porteeDesReleves(base, garde.adresse, tientLeTemps(garde), annee);
  const ids = portee.classes.map((c) => c.id);
  const restreintes = new Map(portee.classes.filter((c) => c.matieres).map((c) => [c.id, new Set(c.matieres)]));

  const [lesClasses, bornes, inscrits] = await Promise.all([
    ids.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, ids)).orderBy(asc(classes.nom)) : [],
    base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)).orderBy(asc(trimestres.rang)),
    ids.length
      ? base
          .select({ classeId: inscriptions.classeId, personneId: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
          .from(inscriptions)
          .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
          .where(and(inArray(inscriptions.classeId, ids), eq(inscriptions.annee, annee)))
          .orderBy(asc(personnes.nom), asc(personnes.prenom))
      : []
  ]);

  // Les matières que chaque classe colle : celles de son colloscope (la
  // simulation de l'oral n'est pas notée, elle n'y entre pas).
  const collees = !ids.length
    ? []
    : await base
        .selectDistinct({ classeId: colloscopes.classeId, matiereId: matieres.id, matiere: matieres.nom })
        .from(collesCreneaux)
        .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
        .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
        .innerJoin(matieres, eq(matieres.id, collesCreneaux.matiereId))
        .where(and(inArray(colloscopes.classeId, ids), eq(colloscopes.annee, annee), eq(colloscopes.nature, 'colle')));

  const [colles, semaines] = await Promise.all([
    collesDesEleves(base, { annee, eleveIds: inscrits.map((i) => i.personneId) }),
    Promise.all(lesClasses.map(async (c) => {
      const { fenetres, retraits } = await fenetresDeLaClasse(base, c.id, annee);
      return [c.id, semainesDeColle(fenetres, retraits, 1).map((s) => s.lundi)] as const;
    })).then((l) => new Map(l))
  ]);

  // **La colonne « Colle » de chaque classe** (29 nov.) : la direction y pose
  // la moyenne d'un élève qui n'en a pas — aucune colle notée, ou dispensé.
  const lesColonnes = ids.length
    ? await base
        .select({ devoirId: devoirs.id, classeId: periodesClasses.classeId, matiereId: periodes.matiereId, jour: periodes.debutLe })
        .from(devoirs)
        .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
        .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
        .where(and(eq(devoirs.source, 'colles'), eq(periodes.annee, annee), inArray(periodesClasses.classeId, ids)))
    : [];
  const posees = lesColonnes.length
    ? await base
        .select({ devoirId: notes.devoirId, personneId: notes.personneId, valeur: notes.valeur })
        .from(notes)
        .where(and(inArray(notes.devoirId, [...new Set(lesColonnes.map((c) => c.devoirId))]), eq(notes.absent, false)))
    : [];
  const dispenses = await lesDispenses(base, annee, inscrits.map((i) => i.personneId));
  const lesBornes = bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) }));
  const colonnesDe = (classeId: string) =>
    lesColonnes.flatMap((c) => {
      const jour = String(c.jour).slice(0, 10);
      const tri = c.classeId === classeId ? lesBornes.find((t) => jour >= t.debut && jour <= t.fin) : undefined;
      if (!tri || !c.matiereId) return [];
      const siennes = Object.fromEntries(posees.filter((p) => p.devoirId === c.devoirId && p.valeur !== null).map((p) => [p.personneId, Number(p.valeur)]));
      return [{ matiereId: c.matiereId, trimestre: tri.rang, devoirId: c.devoirId, posees: siennes }];
    });

  // Les matières gardées en notes brutes (0.22.20) : l'encadré de l'écran les nomme.
  const brutes = configuration.collesAjustement && configuration.collesSansAjustement.length
    ? (await base.select({ nom: matieres.nom }).from(matieres).where(inArray(matieres.id, configuration.collesSansAjustement))).map((m) => m.nom).sort((x, y) => x.localeCompare(y, 'fr'))
    : [];

  return {
    annee,
    aujourdhui,
    sansAjustement: brutes,
    /** L'ajustement est en marche (0.22.21) : sinon, l'encadré du calcul se tait. */
    ajustement: configuration.collesAjustement,
    /** La direction pose la moyenne d'un élève qui n'en a pas (Sadik, 29 nov. 2026). */
    peutPoser: garde.peut('notes', 'saisir') && (garde.session.roles.includes('superStaff') || garde.session.roles.includes('admin')),
    trimestres: lesBornes,
    classes: lesClasses
      .map((c) => {
        const permises = restreintes.get(c.id);
        const eleves = inscrits
          .filter((i) => i.classeId === c.id)
          .map((i) => ({
            personneId: i.personneId,
            eleve: nomAffiche(i.prenom, i.nom),
            matieres: (colles.get(i.personneId) ?? []).filter((m) => !permises || permises.has(m.matiereId)),
            dispensees: [...new Set(collees.filter((x) => x.classeId === c.id).map((x) => x.matiereId))].filter((m) => estDispense(dispenses, i.personneId, m))
          }));
        // Les matières de l'écran : celles que la classe colle, et celles
        // déjà notées (une colle hors colloscope, un rattrapage) — réduites
        // aux siennes pour un colleur sans classe.
        const noms = new Map<string, string>();
        for (const x of collees) if (x.classeId === c.id && (!permises || permises.has(x.matiereId))) noms.set(x.matiereId, x.matiere);
        for (const e of eleves) for (const m of e.matieres) noms.set(m.matiereId, m.matiere);
        const lesMatieres = [...noms].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom));
        return { ...c, matieres: lesMatieres, semaines: semaines.get(c.id) ?? [], eleves, colonnes: colonnesDe(c.id) };
      })
      .filter((c) => portee.toutes || c.matieres.length > 0)
  };
}
