/**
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
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, collesCreneaux, collesLignes, colloscopes, inscriptions, matieres, personnes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tientLeTemps } from '@/lib/sis/portee';
import { porteeDesReleves } from '@/lib/sis/portee-des-releves';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import { fenetresDeLaClasse } from '@/lib/sis/colloscope-en-base';
import { semainesDeColle } from '@/lib/sis/colles-dates';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
    const annee = anneeScolaire(aujourdhui);
    // La portée des relevés (0.04.10) : toute classe où l'on intervient — cours,
    // colles, simulations ; un colleur sans classe n'y lit que ses matières.
    const portee = await porteeDesReleves(base, verdict.garde.adresse, tientLeTemps(verdict.garde), annee);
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

    return NextResponse.json({
      annee,
      aujourdhui,
      trimestres: bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) })),
      classes: lesClasses
        .map((c) => {
          const permises = restreintes.get(c.id);
          const eleves = inscrits
            .filter((i) => i.classeId === c.id)
            .map((i) => ({
              personneId: i.personneId,
              eleve: nomAffiche(i.prenom, i.nom),
              matieres: (colles.get(i.personneId) ?? []).filter((m) => !permises || permises.has(m.matiereId))
            }));
          // Les matières de l'écran : celles que la classe colle, et celles
          // déjà notées (une colle hors colloscope, un rattrapage) — réduites
          // aux siennes pour un colleur sans classe.
          const noms = new Map<string, string>();
          for (const x of collees) if (x.classeId === c.id && (!permises || permises.has(x.matiereId))) noms.set(x.matiereId, x.matiere);
          for (const e of eleves) for (const m of e.matieres) noms.set(m.matiereId, m.matiere);
          const lesMatieres = [...noms].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom));
          return { ...c, matieres: lesMatieres, semaines: semaines.get(c.id) ?? [], eleves };
        })
        .filter((c) => portee.toutes || c.matieres.length > 0)
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colles ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
