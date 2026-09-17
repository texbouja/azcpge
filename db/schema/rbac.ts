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