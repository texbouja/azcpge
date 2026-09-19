/**
 * Les attributs métier — ce que l'annuaire ne peut pas porter.
 *
 * L'objet `Account` de Stalwart ne porte **aucun champ extensible** (constat du
 * 17 sept.) : téléphone, adresse, moyenne du bac n'ont pas leur place dans
 * l'annuaire. Ils vivent ici, en base SIS, et **ne servent qu'au SIS** — seuls
 * les champs natifs qui ont un sens (`description`, `aliases`, `memberGroupIds`,
 * `roles`) sont poussés vers Stalwart par JMAP.
 *
 * Les définitions sont **préétablies en développement** — `telephone` pour tout
 * le monde ; `adresse`, `date_naissance`, `moyenne_bac`, `profession_pere` et
 * `profession_mere` pour les élèves — et **extensibles par `superStaff`** : un
 * centre ajoute l'attribut qu'il veut depuis l'écran, sans redéploiement.
 */
import { sql } from 'drizzle-orm';
import { pgTable, primaryKey, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { personnes } from './personnes';

export const attributsDefinitions = pgTable(
  'attributs_definitions',
  {
    id: text('id').primaryKey(),
    /** Le nom technique, stable, celui qui code (`telephone`). */
    nom: text('nom').notNull(),
    /** Le libellé montré à l'écran (« Téléphone »). */
    libelle: text('libelle').notNull(),
    /** `texte` | `nombre` | `date` — la fermeture vit dans la migration. */
    type: text('type').notNull().default('texte'),
    /**
     * **À qui le champ s'applique** — `tous` | `eleve` | `enseignant` |
     * `administration`.
     *
     * Un enseignant a un téléphone, pas une moyenne du bac. La portée est une
     * propriété **du champ**, et non une condition écrite dans l'écran : un
     * centre qui déclare un champ de plus n'a pas besoin qu'on redéploie pour
     * qu'il apparaisse au bon endroit.
     */
    portee: text('portee').notNull().default('tous'),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [uniqueIndex('attributs_definitions_nom').on(table.nom)]
);

/** Une valeur, pour une personne et une définition. Une seule par couple. */
export const attributsValeurs = pgTable(
  'attributs_valeurs',
  {
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    definitionId: text('definition_id')
      .notNull()
      .references(() => attributsDefinitions.id, { onDelete: 'cascade' }),
    valeur: text('valeur').notNull()
  },
  (table) => [primaryKey({ columns: [table.personneId, table.definitionId] })]
);