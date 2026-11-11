import { eq } from 'drizzle-orm';
import { collesEvaluations } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { enoncesEnregistres } from '@/lib/lms/enonces';
import { jointSesEnonces } from '@/lib/lms/voie';
import { baremeDe, lesEvaluations, noteDe, type Rubrique } from '@/lib/lms/evaluation';
import { enteteDeLEleve, lesPlanches, type Colle } from '@/lib/lms/planche';
import { expedierCourrier } from '@/lib/sis/courrier';
import { sourceDuRapport } from '@/lib/sis/rapport-de-colle';
import { composer } from '@/lib/sis/typst';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

/**
 * **Le rapport de colle d'un élève, composé puis envoyé** (0.22, lot 8).
 *
 * Il part **de l'adresse du colleur** vers l'adresse interne de l'élève
 * (plan § 5) : c'est le compte de qui agit qui envoie, comme tout courrier du
 * SIS et du LMS. Rien n'est gardé du PDF : il se recompose à la demande.
 */
type Evaluation = Awaited<ReturnType<typeof lesEvaluations>>[number];

export async function composerLeRapport(
  acteur: Acteur,
  colle: Colle,
  grille: Rubrique[],
  ev: Evaluation,
  creneauId: string,
  semaine: string
): Promise<Buffer> {
  const { programme } = await lesPlanches(acteur.base, creneauId, semaine);
  const entete = enteteDeLEleve(colle, ev.eleveId, programme);
  if (!entete) throw new Error('élève hors de la colle');
  // Un colleur qui ne joint pas ses énoncés (11 nov. 2026) : le rapport part sans.
  const enonces = (await jointSesEnonces(acteur.base, colle.colleurId)) ? await enoncesEnregistres(acteur, creneauId, semaine, ev.eleveId) : null;
  // Un fichier illisible se dit à sa place : le rapport part quand même.
  const lus = enonces;
  const source = sourceDuRapport(
    entete,
    {
      absent: ev.absent,
      note: noteDe(ev, grille),
      bareme: baremeDe(grille),
      rubriques: grille.map((r) => ({ libelle: r.libelle, note: ev.notes[r.id] ?? null, maximum: r.maximum })),
      observations: ev.observations
    },
    lus?.enonces ?? null,
    await lePreambuleDuCentre(acteur.base)
  );
  return composer(source, 'pdf', lus?.fichiers);
}

/** Le nom du fichier joint : lisible, sans caractère qu'un client de courrier refuserait. */
export function nomDuRapport(colle: Colle, semaine: string): string {
  const matiere = colle.matiere.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `rapport-colle-${matiere || 'colle'}-${semaine}.pdf`;
}

/** Compose, envoie, et date l'envoi. */
export async function envoyerLeRapport(
  acteur: Acteur,
  colle: Colle,
  grille: Rubrique[],
  ev: Evaluation,
  creneauId: string,
  semaine: string
): Promise<void> {
  const eleve = colle.eleves.find((e) => e.id === ev.eleveId);
  if (!eleve?.email) throw new Error('élève sans adresse');
  const pdf = await composerLeRapport(acteur, colle, grille, ev, creneauId, semaine);
  await expedierCourrier(acteur.creds, {
    destinataire: eleve.email,
    sujet: `Colle de ${colle.matiere} — ${colle.creneau}`,
    corps: `${eleve.nom},\n\nLe rapport de ta colle de ${colle.matiere} (${colle.creneau}) est en pièce jointe.\n\n${colle.colleur}\n`,
    pieces: [{ nom: nomDuRapport(colle, semaine), type: 'application/pdf', octets: pdf }],
    // L'élève lit ses colles sur sa fiche.
    lien: '/sis/fiche'
  });
  await acteur.base.update(collesEvaluations).set({ rapportEnvoyeLe: new Date() }).where(eq(collesEvaluations.id, ev.id));
}
