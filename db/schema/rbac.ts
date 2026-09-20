/**
 * Le **RBAC d'écran** — ce que l'application montre, distinct de ce que le
 * compte peut dans Stalwart.
 *
 * Deux plans de droits alignés par le **nom du rôle** (`eleve`, `tutor`,
 * `staff`, `superStaff`, `admin`), jamais l'un recopiant l'autre : les
 * permissions de rôle vivent dans Stalwart, le RBAC d'écran vit ici. Le socle
 * résout l'appartenance (rôle Stalwart → nom) puis lit cette table.
 *
 * `acces` vaut `aucun` | `lecture` | `ecriture`, et **l'absence de ligne vaut
 * refus** : la table est une liste blanche. Le cumul de rôles prend le plus
 * large.
 */
import { pgTable, primaryKey, text } from 'drizzle-orm/pg-core';

export const rbacEcrans = pgTable(
  'rbac_ecrans',
  {
    /** Le nom de convention du rôle Stalwart — `staff`, `superStaff`… */
    role: text('role').notNull(),
    /** L'écran — `inscriptions`, `fiche`, `import`… */
    ecran: text('ecran').notNull(),
    /** L'action dans l'écran — `consulter`, `ecrire`. */
    action: text('action').notNull(),
    /** `aucun` | `lecture` | `ecriture`. */
    acces: text('acces').notNull()
  },
  (table) => [primaryKey({ columns: [table.role, table.ecran, table.action] })]
);

/**
 * **Le jumeau du tableau des droits : *quel lien, quel écran, quelle action*.**
 *
 * `rbacEcrans` dit ce qu'un rôle a le droit de **faire** ; celle-ci dit **sur
 * qui** il le fait. Les deux se rencontrent, elles ne se répètent pas : une
 * seconde colonne `acces` ici laisserait les deux tables se contredire, et il
 * faudrait alors décider laquelle ment.
 *
 * Ce sont les **natures de lien** qui s'y déclarent, jamais les classes — une
 * classe nouvelle est prise en charge sans qu'on y touche. Et comme pour les
 * écrans, **l'absence de ligne vaut refus**.
 */
export const rbacLiens = pgTable(
  'rbac_liens',
  {
    /**
     * `enseigne` | `enseigne_anterieur` | `etudie`.
     *
     * `enseigne_anterieur` n'est pas un lien de plus : c'est le même
     * enseignement, quand la direction a voulu qu'il porte aussi sur ce qui
     * précède la prise de charge.
     */
    lien: text('lien').notNull(),
    ecran: text('ecran').notNull(),
    action: text('action').notNull(),
    /**
     * Jusqu'où le lien porte **à l'intérieur** de la classe : `classe` ou
     * `soi`. C'est la différence entre le professeur qui voit qui manque et
     * l'élève qui voit ses propres absences.
     */
    etendue: text('etendue').notNull()
  },
  (table) => [primaryKey({ columns: [table.lien, table.ecran, table.action] })]
);
