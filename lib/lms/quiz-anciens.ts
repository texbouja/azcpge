import { and, eq, inArray, isNotNull, isNull, notInArray, sql } from 'drizzle-orm';
import { formulaires, formulairesClasses, formulairesCohortes, lmsPublications } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { contexteDe } from '@/lib/lms/acces';
import { creerLeQuiz, lesFiles } from '@/lib/lms/contenu';
import { creerPublication } from '@/lib/lms/publications';
import { CATEGORIE_QUIZ } from '@/lib/lms/categorie-quiz';
import { ecrireUnFormulaire } from '@/lib/formulaires/import';
import type { Definition } from '@/lib/formulaires/questions';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';

/**
 * **Les quiz d'avant la publication** (chantier 0.68.4, lot 5) — un quiz
 * publié depuis la section *Quiz*, ses copies rendues, rejoint le fil de
 * son cours ou de son activité : son fichier naît dans `Contenu/Quiz/` de
 * son auteur, une publication *Quiz* le porte, à sa date, sans avis.
 *
 * Cela se fait **dans la session de l'auteur**, à son ouverture du LMS : le
 * fichier vit dans ses Files, et le socle n'agit jamais au nom d'un membre.
 * Une fois par quiz : celui qu'une publication porte n'est plus repris.
 */
const enCours = new Map<string, Promise<number>>();

export function migrerLesQuizDeLAuteur(acteur: Acteur): Promise<number> {
  const cle = acteur.adresse.toLowerCase();
  const deja = enCours.get(cle);
  if (deja) return deja;
  const travail = migrer(acteur).finally(() => enCours.delete(cle));
  enCours.set(cle, travail);
  return travail;
}

type Base = Acteur['base'];

/** Les quiz d'avant d'un auteur : publiés depuis la section, qu'aucune publication ne porte. */
const filtreDesAnciens = (base: Base, adresse: string) => {
  const portes = base.select({ id: lmsPublications.formulaireId }).from(lmsPublications).where(isNotNull(lmsPublications.formulaireId));
  return and(
    eq(formulaires.espace, 'lms'),
    eq(formulaires.nature, 'quiz'),
    eq(formulaires.auteur, adresse.toLowerCase()),
    isNotNull(formulaires.publieLe),
    isNull(formulaires.retireLe),
    notInArray(formulaires.id, sql`(${portes})`)
  );
};

/** Un auteur a-t-il des quiz d'avant ? Une requête, à chaque ouverture du LMS. */
export async function aDesQuizDAvant(base: Base, adresse: string): Promise<boolean> {
  const [un] = await base.select({ id: formulaires.id }).from(formulaires).where(filtreDesAnciens(base, adresse)).limit(1);
  return !!un;
}

async function migrer(acteur: Acteur): Promise<number> {
  const { base } = acteur;
  const anciens = await base.select().from(formulaires).where(filtreDesAnciens(base, acteur.adresse));
  if (!anciens.length || !acteur.lmsId) return 0;
  const ids = anciens.map((f) => f.id);
  const [classes, cohortes] = await Promise.all([
    base.select().from(formulairesClasses).where(inArray(formulairesClasses.formulaireId, ids)),
    base.select().from(formulairesCohortes).where(inArray(formulairesCohortes.formulaireId, ids))
  ]);
  const ctx = contexteDe(acteur);
  const files = await lesFiles(acteur);
  let n = 0;
  for (const f of anciens) {
    const classeIds = classes.filter((c) => c.formulaireId === f.id).map((c) => c.classeId);
    const cohorteIds = cohortes.filter((c) => c.formulaireId === f.id).map((c) => c.cohorteId);
    if (!f.matiereId || (!classeIds.length && !cohorteIds.length)) continue;
    try {
      const mural = (d: Date | null) => (d ? heureMuraleDuCentre(d, acteur.fuseau) : null);
      const { objet } = ecrireUnFormulaire({
        nature: 'quiz',
        titre: f.titre,
        description: f.description,
        prerequis: f.prerequis,
        anonyme: false,
        modifiable: f.modifiable,
        correction: f.correction,
        ouvreLe: mural(f.ouvreLe),
        fermeLe: mural(f.fermeLe),
        definition: f.definition as Definition
      });
      const fichier = await creerLeQuiz(acteur, files, f.titre, `${JSON.stringify(objet, null, 2)}\n`);
      await creerPublication(
        ctx,
        acteur.adresse,
        {
          annee: f.annee,
          matiereId: f.matiereId,
          classeIds,
          cohorteIds,
          espace: null,
          categorieId: CATEGORIE_QUIZ,
          titre: f.titre,
          description: f.description,
          programmeePour: null,
          prevenir: false,
          directionAccede: true,
          solutions: true,
          droits: [],
          pieces: [],
          quizDejaPublie: { formulaireId: f.id, document: fichier.id, publieeLe: f.publieLe as Date }
        },
        acteur.maintenant
      );
      n++;
      logger.info('LMS : un quiz d’avant rejoint son fil', { formulaire: f.id });
    } catch (error) {
      logger.error('LMS : un quiz d’avant n’a pas rejoint son fil', { formulaire: f.id, error: error instanceof Error ? error.message : 'inconnu' });
    }
  }
  return n;
}
