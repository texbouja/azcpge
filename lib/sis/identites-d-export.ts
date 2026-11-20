import { inArray } from 'drizzle-orm';
import { personnes } from '@/db/schema';
import type { baseSis } from '@/db/client';
import type { IdentiteExportee } from '@/lib/sis/export-releves';

/**
 * **Ce qui désigne les élèves d'un export** (Sadik, 20 nov. 2026) : le code
 * d'inscription, le nom, le prénom — d'une requête, pour les colonnes de
 * tête de chaque feuille.
 */
export async function identitesDExport(base: ReturnType<typeof baseSis>, personneIds: Iterable<string>): Promise<Map<string, IdentiteExportee>> {
  const ids = [...new Set(personneIds)];
  if (!ids.length) return new Map();
  const lues = await base
    .select({ id: personnes.id, code: personnes.codeInscription, nom: personnes.nom, prenom: personnes.prenom })
    .from(personnes)
    .where(inArray(personnes.id, ids));
  return new Map(lues.map((p) => [p.id, { code: p.code, nom: p.nom, prenom: p.prenom }]));
}
