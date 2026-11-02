/**
 * **La personne du bandeau** (chantier 0.08, lot 2) — ce que Sadik a retenu
 * pour l'accueil : le nom, le statut, la ou les classes. Rien d'autre ne
 * quitte le serveur.
 *
 * Le statut est le titre de la fonction quand elle en a un (*Direction
 * pédagogique*) ; sinon le statut de la fiche, que l'écran traduit. Les
 * classes sont celles de l'année : l'inscription d'un élève, les
 * affectations d'un enseignant. Un compte sans fiche (`sisadmin@`, une
 * recette) n'a que son adresse et sa fonction.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, inscriptions, personnes } from '@/db/schema';
import { lireFonctions, roleDeLaPersonne } from '@/lib/sis/fonctions';
import { titreDeLaFonction } from '@/lib/sis/titres';
import { natureDuStatut } from '@/lib/sis/attributs';

type Base = ReturnType<typeof baseSis>;

export interface PersonneDeLAccueil {
  prenom: string | null;
  nom: string;
  /** Le titre de la fonction, s'il en est un ; sinon `null`, et `statut` se traduit. */
  titre: string | null;
  statut: string | null;
  classes: string[];
}

export async function personneDeLAccueil(base: Base, adresse: string, annee: string): Promise<PersonneDeLAccueil> {
  const [personne] = await base
    .select({ id: personnes.id, email: personnes.email, prenom: personnes.prenom, nom: personnes.nom, statut: personnes.statut })
    .from(personnes)
    .where(eq(personnes.email, adresse))
    .limit(1);
  const fonctions = await lireFonctions();
  if (!personne) {
    const titre = titreDeLaFonction(fonctions.get(adresse.split('@')[0].toLowerCase()));
    return { prenom: null, nom: adresse.split('@')[0], titre, statut: null, classes: [] };
  }

  const nature = natureDuStatut(personne.statut);
  const lignes =
    nature === 'eleve'
      ? await base
          .select({ nom: classes.nom })
          .from(inscriptions)
          .innerJoin(classes, eq(classes.id, inscriptions.classeId))
          .where(and(eq(inscriptions.personneId, personne.id), eq(inscriptions.annee, annee)))
      : nature === 'enseignant'
        ? await base
            .selectDistinct({ nom: classes.nom })
            .from(affectations)
            .innerJoin(classes, eq(classes.id, affectations.classeId))
            .where(and(eq(affectations.personneId, personne.id), eq(affectations.annee, annee)))
            .orderBy(asc(classes.nom))
        : [];

  return {
    prenom: personne.prenom,
    nom: personne.nom,
    titre: titreDeLaFonction(roleDeLaPersonne(personne, fonctions)),
    statut: personne.statut,
    classes: lignes.map((l) => l.nom)
  };
}
