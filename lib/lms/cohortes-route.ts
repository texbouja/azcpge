import type { NextRequest } from 'next/server';
import { and, eq, isNotNull } from 'drizzle-orm';
import { affectations, classes, cohortesSeries } from '@/db/schema';
import type { ContexteDesCohortes } from '@/lib/sis/cohortes-en-base';
import { baseSis } from '@/db/client';
import { exigerEcran, type Garde } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { peutFormer, type Qui } from '@/lib/lms/cohortes';

/**
 * **Qui demande, pour les routes des cohortes du LMS** (0.20.1, lot 2) : le
 * garde de l'écran `lms`, la personne, l'année du centre. Qui ne publie pas
 * et n'a pas le regard de la direction ne trouve rien ici (404).
 */
export async function demandeur(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict;
  const garde: Garde = verdict.garde;
  const base = baseSis();
  const qui: Qui = {
    adresse: garde.adresse,
    personneId: await personneParAdresse(base, garde.adresse),
    publier: garde.peut('lms', 'publier'),
    tout: !!garde.session.ecrans.lms?.consulter_tout
  };
  if (!peutFormer(qui)) return { ok: false as const, reponse: Response.json({ error: 'Introuvable' }, { status: 404 }) };
  const { fuseau } = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), fuseau);
  return { ok: true as const, garde, base, qui, aujourdhui, annee: anneeScolaire(aujourdhui) };
}

type Base = ReturnType<typeof baseSis>;

/**
 * **Ce que la modale propose à un professeur** (0.20.3) : ses matières de
 * l'année, et elles seules ; la direction les voit toutes.
 */
export async function pourLeProfesseur(base: Base, qui: Qui, annee: string, contexte: ContexteDesCohortes): Promise<ContexteDesCohortes> {
  if (qui.tout || !qui.personneId) return contexte;
  const siennes = await base
    .selectDistinct({ matiereId: affectations.matiereId })
    .from(affectations)
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .where(and(eq(affectations.personneId, qui.personneId), eq(classes.annee, annee), isNotNull(affectations.matiereId)));
  const ids = new Set(siennes.map((s) => s.matiereId));
  return { ...contexte, matieres: contexte.matieres.filter((m) => ids.has(m.id)) };
}

/**
 * **La série d'une activité** (0.20.3) : chaque activité a la sienne, sans
 * qu'on la nomme ; elle prend le nom de l'activité, libre dans sa nature.
 */
export async function serieLibre(base: Base, annee: string, nature: string, voulu: string): Promise<string> {
  const prises = new Set(
    (await base.select({ libelle: cohortesSeries.libelle }).from(cohortesSeries).where(and(eq(cohortesSeries.annee, annee), eq(cohortesSeries.nature, nature)))).map(
      (s) => s.libelle
    )
  );
  const tete = voulu.trim().slice(0, 70) || nature;
  if (!prises.has(tete)) return tete;
  for (let i = 2; ; i++) if (!prises.has(`${tete} (${i})`)) return `${tete} (${i})`;
}
