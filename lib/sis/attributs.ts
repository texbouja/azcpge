/**
 * **Les champs du métier, et à qui ils s'appliquent.**
 *
 * L'annuaire ne porte aucun champ libre : téléphone, date de naissance,
 * moyenne du bac vivent ici et **ne se poussent jamais** vers Stalwart. Ce
 * module tient la seule chose que le reste du code a besoin de savoir d'eux :
 * lesquels s'appliquent à qui, et ce qu'une valeur a le droit d'être.
 *
 * **La portée est une propriété du champ, pas une condition dans l'écran.**
 * Un centre qui déclare un champ de plus n'a rien à redéployer pour qu'il
 * apparaisse au bon endroit — c'est tout l'intérêt de la lire en base.
 */
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { attributsDefinitions, attributsValeurs } from '@/db/schema';

export interface Definition {
  id: string;
  libelle: string;
  /** `texte` | `nombre` | `date`. */
  type: string;
  /** `tous` | `eleve` | `enseignant`. */
  portee: string;
}

/** Ce qu'une personne est, du point de vue de la portée d'un champ. */
export type Nature = 'eleve' | 'enseignant' | 'administration';

/**
 * **Trois natures, pas deux.**
 *
 * Un candidat est un élève qui n'est pas encore inscrit : il voit les mêmes
 * champs. `ancien` aussi — il l'a été. Mais qui **enseigne** et qui
 * **administre** ne suivent aucune scolarité : ni moyenne du bac, ni rang au
 * concours d'accès, ni profession des parents.
 *
 * L'administration retombait sur `eleve` faute d'être nommée ici, et se voyait
 * proposer une moyenne du bac. Une nature qui manque ne rend pas la liste
 * vide : elle la rend fausse.
 */
export function natureDuStatut(statut: string): Nature {
  if (statut === 'enseignant') return 'enseignant';
  // La direction est de l'administration : mêmes champs, un téléphone.
  if (statut === 'administration' || statut === 'direction') return 'administration';

  return 'eleve';
}

/** Les champs qui s'appliquent à cette nature, dans l'ordre d'affichage. */
export function pourNature(definitions: Definition[], nature: Nature): Definition[] {
  return definitions.filter((d) => d.portee === 'tous' || d.portee === nature);
}

export async function definitions(): Promise<Definition[]> {
  return baseSis()
    .select({
      id: attributsDefinitions.id,
      libelle: attributsDefinitions.libelle,
      type: attributsDefinitions.type,
      portee: attributsDefinitions.portee
    })
    .from(attributsDefinitions)
    .orderBy(attributsDefinitions.libelle);
}

/**
 * Une valeur est refusée quand elle ne tient pas dans le type déclaré.
 *
 * **La vérification nomme le champ**, comme celle des vocabulaires fermés : une
 * erreur de contrainte dit qu'une ligne est mauvaise, pas laquelle des six.
 */
export function valeurFautive(definition: Definition, valeur: string): boolean {
  if (definition.type === 'nombre') return !Number.isFinite(Number(valeur.replace(',', '.')));
  // Une date se stocke telle qu'elle s'écrit — `AAAA-MM-JJ`, sans heure et
  // donc sans fuseau. Une date de naissance n'est pas un instant.
  if (definition.type === 'date') return !/^\d{4}-\d{2}-\d{2}$/.test(valeur);

  return false;
}

/**
 * Pose les valeurs d'une personne. Une valeur vide **efface** la ligne au lieu
 * de stocker une chaîne vide : sans cela « pas de téléphone » et « téléphone
 * effacé » se ressemblent en base et divergent à l'écran.
 *
 * Reçoit la transaction en cours, pour que les attributs et la fiche qu'ils
 * décrivent ne puissent pas se séparer.
 */
type Transaction = Parameters<Parameters<ReturnType<typeof baseSis>['transaction']>[0]>[0];

export async function poserValeurs(
  tx: Transaction,
  personneId: string,
  valeurs: Array<{ definitionId: string; valeur: string }>
): Promise<void> {
  if (valeurs.length === 0) return;

  // Un seul DELETE pour tout ce que le geste touche : effacer champ par champ
  // multiplierait les allers-retours sans rien rendre de plus sûr.
  await tx.delete(attributsValeurs).where(
    and(
      eq(attributsValeurs.personneId, personneId),
      inArray(
        attributsValeurs.definitionId,
        valeurs.map((v) => v.definitionId)
      )
    )
  );

  const aPoser = valeurs.filter((v) => v.valeur !== '');

  if (aPoser.length > 0) {
    await tx
      .insert(attributsValeurs)
      .values(aPoser.map((v) => ({ personneId, definitionId: v.definitionId, valeur: v.valeur })));
  }
}
