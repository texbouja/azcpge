import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, matieres, periodes, periodesClasses, reglesSeance, seances } from '@/db/schema';
import { comportementsDe } from '@/lib/sis/natures';
import { lesNaturesDuTemps, motDeLaNature } from '@/lib/sis/natures-en-base';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { recalculerLesColles } from '@/lib/sis/colloscope-en-base';
import { calculerLaClasse, chevauchements, dansLaPortee, remplaceLesSeances, type PeriodeDeLaClasse, type Portee, type SeanceEnBase } from '@/lib/sis/temps-calcul';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Le calcul de l'emploi du temps, en base** (chantier 0.03.2) — chaque
 * geste qui touche une règle ou une période l'appelle, pour les classes qu'il
 * touche : poser, corriger une règle ; intégrer, corriger, retirer une
 * période ; publier un DS. Il n'écrit que la différence (`temps-calcul.ts`).
 */

export interface BilanDeClasse {
  classeId: string;
  classe: string;
  posees: number;
  retirees: number;
  /** Parmi les retirées, celles qui tombaient dans une période spéciale : le calcul les remet en règle. */
  speciales: number;
  corrigees: number;
  gardees: number;
  /** Ce que le geste aurait retiré, gardé parce que cela a servi (appel, absence, cahier). */
  preservees: number;
}

export interface Chevauchement {
  classe: string;
  a: string;
  b: string;
  nombre: number;
  premier: string;
}

export interface BilanDuCalcul {
  classes: BilanDeClasse[];
  chevauchements: Chevauchement[];
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** « TIPE lundi 14:00–16:00 », « Maths (TD) mardi 8:00–10:00 » : une règle, pour un humain. */
function libelleDeRegle(r: { type: string; matiere: string | null; rrule: string; heureDebut: string; heureFin: string }): string {
  const code = /BYDAY=(..)/.exec(r.rrule)?.[1] ?? '';
  const nature = motDeLaNature(r.type);
  const quoi = r.matiere ? (r.type === 'cours' ? r.matiere : `${r.matiere} (${nature})`) : nature;
  return `${quoi} ${JOURS[CODES.indexOf(code)] ?? ''} ${r.heureDebut}–${r.heureFin}`;
}

async function periodesDeLaClasse(tx: Tx | Base, classeId: string) {
  return tx
    .select({ type: periodes.type, etat: periodes.etat, remplace: periodes.remplace, debutLe: periodes.debutLe, finLe: periodes.finLe, heureDebut: periodes.heureDebut, heureFin: periodes.heureFin })
    .from(periodes)
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .where(eq(periodesClasses.classeId, classeId));
}

/** **Recalcule ces classes et écrit la différence.** Rend le bilan, chevauchements compris. */
export async function recalculerLesClasses(tx: Tx | Base, classeIds: string[], portee?: Portee): Promise<BilanDuCalcul> {
  const bilan: BilanDuCalcul = { classes: [], chevauchements: [] };
  // Les natures de la direction (0.03.10) : ce qui interrompt, ce qui pose, ce qu'une règle engendre.
  const natures = await lesNaturesDuTemps(tx);
  const c = comportementsDe(natures);
  const deRegle = natures.filter((n) => n.regle).map((n) => n.id);
  for (const classeId of [...new Set(classeIds)]) {
    const [classe] = await tx.select({ nom: classes.nom }).from(classes).where(eq(classes.id, classeId)).limit(1);
    if (!classe) continue;
    const regles = await tx
      .select({
        id: reglesSeance.id,
        annee: reglesSeance.annee,
        type: reglesSeance.type,
        matiereId: reglesSeance.matiereId,
        matiere: matieres.nomCourt,
        cohorteId: reglesSeance.cohorteId,
        salle: reglesSeance.salle,
        debutLe: reglesSeance.debutLe,
        heureDebut: reglesSeance.heureDebut,
        heureFin: reglesSeance.heureFin,
        rrule: reglesSeance.rrule,
        exdates: reglesSeance.exdates,
        periodesSpeciales: reglesSeance.periodesSpeciales,
        intervenantId: reglesSeance.intervenantId
      })
      .from(reglesSeance)
      .leftJoin(matieres, eq(matieres.id, reglesSeance.matiereId))
      .where(eq(reglesSeance.classeId, classeId));

    const sesPeriodes = await periodesDeLaClasse(tx, classeId);
    const speciales: PeriodeDeLaClasse[] = sesPeriodes.filter((p) => c.interrompent.has(p.type));
    const remplacantes: PeriodeDeLaClasse[] = sesPeriodes.filter((p) => remplaceLesSeances(p, c));

    // Ce qui a servi : un appel, une absence, une entrée du cahier, ou un réaménagement.
    const aServiSql = sql<boolean>`(${seances.appelLe} IS NOT NULL OR ${seances.detachee} OR EXISTS (SELECT 1 FROM cahier_entrees ce WHERE ce.seance_id = ${seances.id}) OR EXISTS (SELECT 1 FROM presences pr WHERE pr.seance_id = ${seances.id}))`;
    const colonnes = {
      id: seances.id,
      regleId: seances.regleId,
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      matiereId: seances.matiereId,
      type: seances.type,
      cohorteId: seances.cohorteId,
      remplacantId: seances.remplacantId,
      aServi: aServiSql
    };
    const desRegles = regles.length
      ? await tx
          .select(colonnes)
          .from(seances)
          .where(inArray(
            seances.regleId,
            regles.map((r) => r.id)
          ))
      : [];
    const orphelines = await tx
      .select(colonnes)
      .from(seances)
      .where(
        and(
          eq(seances.classeId, classeId),
          isNull(seances.regleId),
          isNull(seances.periodeId),
          isNull(seances.creneauColleId),
          inArray(seances.type, deRegle)
        )
      );
    const enBase: SeanceEnBase[] = [...desRegles, ...orphelines].map((s) => ({ ...s, aServi: !!s.aServi }));

    const ecart = calculerLaClasse({ regles, speciales, remplacantes, enBase }, portee);
    const annee = new Map(regles.map((r) => [r.id, r.annee]));

    const jourDe = new Map(enBase.map((s) => [s.id, s.debut.slice(0, 10)]));
    const enSpeciale = (j: string) => speciales.some((p) => j >= p.debutLe && j <= p.finLe);
    const speciauxRetires = ecart.aRetirer.filter((id) => enSpeciale(jourDe.get(id) ?? '')).length;
    if (ecart.aRetirer.length) await tx.delete(seances).where(inArray(seances.id, ecart.aRetirer));
    for (const c of ecart.aCorriger) {
      await tx.update(seances).set({ debut: c.debut, fin: c.fin, salle: c.salle, matiereId: c.matiereId, type: c.type, cohorteId: c.cohorteId, remplacantId: c.remplacantId }).where(eq(seances.id, c.id));
    }
    for (let i = 0; i < ecart.aPoser.length; i += 400) {
      await tx.insert(seances).values(
        ecart.aPoser.slice(i, i + 400).map((s) => ({ id: crypto.randomUUID(), annee: annee.get(s.regleId) as string, classeId, ...s }))
      );
    }

    bilan.classes.push({ classeId, classe: classe.nom, posees: ecart.aPoser.length, retirees: ecart.aRetirer.length, speciales: speciauxRetires, corrigees: ecart.aCorriger.length, gardees: ecart.gardees, preservees: ecart.preservees });

    if (regles.length) {
      const apres = await tx
        .select({ regleId: seances.regleId, debut: seances.debut, fin: seances.fin, cohorteId: seances.cohorteId })
        .from(seances)
        .where(inArray(
          seances.regleId,
          regles.map((r) => r.id)
        ));
      const nom = new Map(regles.map((r) => [r.id, libelleDeRegle(r)]));
      // Les chevauchements que le geste touche : ceux de ses règles, dans ses dates.
      const vus = apres.filter((x) => dansLaPortee(portee, x.debut.slice(0, 10)));
      const siens = (c: { a: string; b: string }) => !portee?.regleIds || portee.regleIds.includes(c.a) || portee.regleIds.includes(c.b);
      for (const c of chevauchements(vus).filter(siens)) bilan.chevauchements.push({ classe: classe.nom, a: nom.get(c.a) ?? c.a, b: nom.get(c.b) ?? c.b, nombre: c.nombre, premier: c.premier });
    }
  }

  // Un geste sur une période touche aussi les colles (0.03.3) ; un geste sur
  // une règle, jamais.
  if (!portee?.regleIds) {
    const { fuseau } = await lireLaConfiguration(tx);
    const instant = new Date();
    const maintenant = heureMuraleDuCentre(instant, fuseau).replace('T', ' ');
    const depuis = portee?.du && portee.du > maintenant ? portee.du : maintenant;
    for (const { classe, r } of await recalculerLesColles(tx, classeIds, anneeScolaire(jourDuCentre(instant, fuseau)), depuis)) {
      if (!r.poser.length && !r.retirer.length && !r.corriger.length && !r.detacher.length) continue;
      const classeId = bilan.classes.find((c) => c.classe === classe)?.classeId ?? '';
      bilan.classes.push({
        classeId,
        classe: `${classe} · colles`,
        posees: r.poser.length,
        retirees: r.retirer.length,
        speciales: 0,
        corrigees: r.corriger.length,
        gardees: r.inchangees,
        preservees: r.detacher.length
      });
    }
  }
  return bilan;
}

/** Les classes qu'une période vise. */
export async function classesDeLaPeriode(tx: Tx | Base, periodeId: string): Promise<string[]> {
  return (await tx.select({ id: periodesClasses.classeId }).from(periodesClasses).where(eq(periodesClasses.periodeId, periodeId))).map((c) => c.id);
}

class Apercu extends Error {
  constructor(readonly bilan: BilanDuCalcul) {
    super('aperçu');
  }
}

/**
 * **L'aperçu d'un geste** : il s'exécute en entier, le calcul compris, dans
 * une transaction qui ne s'écrit jamais. Rend le bilan de ce qu'il ferait.
 */
export async function apercu(base: Base, geste: (tx: Tx) => Promise<string[]>, portee?: Portee): Promise<BilanDuCalcul> {
  try {
    await base.transaction(async (tx) => {
      const classeIds = await geste(tx);
      throw new Apercu(await recalculerLesClasses(tx, classeIds, portee));
    });
  } catch (e) {
    if (e instanceof Apercu) return e.bilan;
    throw e;
  }
  return { classes: [], chevauchements: [] };
}

/** Un bilan dont il faut avertir avant d'écrire : quelque chose se retire, ou se chevauche. */
export function demandeConfirmation(b: BilanDuCalcul): boolean {
  return b.classes.some((c) => c.retirees > 0) || b.chevauchements.length > 0;
}
