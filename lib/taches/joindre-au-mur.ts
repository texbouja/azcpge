import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsAnnonces, lmsArticles } from '@/db/schema';
import { lesFichiers, nomDuFichier, poserLesFichiers, typeDuNom, type GenreDObjet } from '@/lib/lms/mur-fichiers';
import { TAILLE_MAX } from '@/lib/lms/mur-fichiers-noms';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Joindre un fichier à une publication du Mur** (chantier 0.66) — ce que
 * sisadmin@ met à disposition dans un article, une annonce ou un tutoriel,
 * de la machine : le corps de la requête, sous le nom dit
 * (`genre=article&id=<uuid>&nom=guide.md`). Un fichier de même nom se
 * remplace. Sans `pour-de-vrai`, elle dit ce qu'elle ferait.
 */
export async function joindreAuMur(ctx: ContexteDeTache): Promise<number> {
  const genre = ctx.parametres?.get('genre') as GenreDObjet | undefined;
  const id = ctx.parametres?.get('id') ?? '';
  const nom = nomDuFichier(ctx.parametres?.get('nom') ?? '');
  if ((genre !== 'article' && genre !== 'annonce') || !id) throw new Error('genre=article|annonce et id=<publication> manquent.');
  if (!nom) throw new Error('nom=<fichier> manque, ou son format n’est pas admis.');
  const corps = ctx.corps;
  if (!corps || !corps.byteLength) throw new Error('Le fichier manque : le corps de la requête est vide.');
  if (corps.byteLength > TAILLE_MAX) throw new Error(`${nom} dépasse ${TAILLE_MAX / 1024 / 1024} Mo.`);

  const base = baseSis();
  const table = genre === 'article' ? lmsArticles : lmsAnnonces;
  const [publication] = await base.select({ id: table.id }).from(table).where(eq(table.id, id)).limit(1);
  if (!publication) throw new Error(`${genre} ${id} : introuvable.`);

  const objet = { genre, id };
  const presents = await lesFichiers(base, objet);
  const present = presents.find((f) => f.nom === nom);
  ctx.journal(`${present ? '~' : '+'} ${genre} ${id} : ${nom} (${corps.byteLength} o)`);
  if (!ctx.pourDeVrai) return 1;
  await poserLesFichiers(base, objet, presents, [{ nom, type: typeDuNom(nom), octets: corps }], ctx.creds.username);
  return 1;
}
