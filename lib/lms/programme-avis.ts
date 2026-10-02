/**
 * **Les avis du programme de colle** (chantier 0.28, lot 5) — le porteur de
 * notification du socle (0.04.2) : un courrier, l'auteur en destinataire,
 * les autres en copie cachée ; un message qui arrive fait sonner un
 * téléphone.
 *
 * - les **élèves** de la classe, à la première publication ;
 * - les **colleurs** de la matière, à la publication et à chaque
 *   modification — ils l'appliquent.
 */
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { anneeScolaire } from '@/lib/sis/horloge';
import { tiptapEnMarkdown, type NoeudTiptap } from '@/lib/sis/tiptap-markdown';
import { colleursDeLaMatiere, elevesDeLaClasse, ligneDuProgramme, type CoursDeColle, type ProgrammeEcrit } from '@/lib/lms/programme-de-colle';
import type { baseSis } from '@/db/client';

const jjmm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** Le détail en Markdown, quel que soit le mode d'écriture. Pur. */
export function detailsEnTexte(mode: string, details: string): string {
  if (mode !== 'riche') return details.trim();
  try {
    return tiptapEnMarkdown(JSON.parse(details || '{"type":"doc"}') as NoeudTiptap).trim();
  } catch {
    return '';
  }
}

/** Le sujet et le corps d'un avis. Pur. */
export function courrierDuProgramme(cours: CoursDeColle, p: ProgrammeEcrit, modifie: boolean, lien: string) {
  const sujet = `Programme de colle — ${cours.matiere}, ${cours.classe}, semaine du ${jjmm(p.semaine)}${modifie ? ' (mis à jour)' : ''}`;
  const corps = [ligneDuProgramme(p.notions) ?? '', detailsEnTexte(p.mode, p.details), lien].filter(Boolean).join('\n\n');
  return { sujet, corps };
}

export async function avisDuProgramme(
  ctx: { base: ReturnType<typeof baseSis>; creds: StalwartCredentials; origine: string },
  auteur: string,
  cours: CoursDeColle,
  p: ProgrammeEcrit,
  premiere: boolean
): Promise<{ eleves: number; colleurs: number }> {
  const annee = anneeScolaire(p.semaine);
  const lien = `${ctx.origine}/lms/colles`;
  const moi = auteur.toLowerCase();
  const [eleves, colleurs] = await Promise.all([
    premiere ? elevesDeLaClasse(ctx.base, cours.classeId, annee) : Promise.resolve([]),
    colleursDeLaMatiere(ctx.base, cours.classeId, cours.matiereId, annee)
  ]);
  const autres = colleurs.filter((c) => c.toLowerCase() !== moi);
  if (eleves.length) {
    const { sujet, corps } = courrierDuProgramme(cours, p, false, lien);
    await expedierCourrier(ctx.creds, { destinataire: auteur, copiesCachees: eleves, sujet, corps, lien });
  }
  if (autres.length) {
    const { sujet, corps } = courrierDuProgramme(cours, p, !premiere, lien);
    await expedierCourrier(ctx.creds, { destinataire: auteur, copiesCachees: autres, sujet, corps, lien });
  }
  return { eleves: eleves.length, colleurs: autres.length };
}
