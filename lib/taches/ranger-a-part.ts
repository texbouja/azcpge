import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { creer, modifier, nomLibre, tousLesNoeuds, TOUT } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/** La racine où se range ce qu'aucune règle n'explique : au compte des tâches seul. */
export const CLE_A_RANGER = 'racine:À ranger';
const NOM = 'À ranger';

/**
 * **Ranger à part** (0.42, lot 5 ; Sadik, 7 nov.) — un nœud du Drive du
 * centre qu'aucune règle n'explique passe, avec ce qu'il contient, sous
 * `À ranger/`, au compte des tâches seul : rien ne s'efface, plus personne
 * ne le voit dans *Files*. `chemin=` le désigne depuis la racine du compte.
 * Sans `pour-de-vrai`, la tâche dit ce qu'elle ferait.
 */
export async function rangerAPart(ctx: ContexteDeTache): Promise<number> {
  const chemin = ctx.parametres?.get('chemin')?.replace(/^\/+|\/+$/g, '');
  if (!chemin) throw new Error('chemin= manque.');
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');
  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);

  let courant: string | null = null;
  for (const nom of chemin.split('/')) {
    const n = noeuds.find((x) => x.parentId === courant && x.name === nom);
    if (!n) throw new Error(`Introuvable : ${chemin}`);
    courant = n.id;
  }
  const cible = courant as string;
  ctx.journal(`> ${chemin} → ${NOM}/`);
  if (!ctx.pourDeVrai) return 1;

  const nom = await rangerLeNoeud({ base, creds: ctx.creds, lmsId }, noeuds, cible, chemin.replace(/\//g, ' — '));
  ctx.journal(`= rangé : ${NOM}/${nom}`);
  return 1;
}

/**
 * **Ranger un nœud à part** : sous `À ranger/` (créé au besoin, au compte des
 * tâches seul), avec ce qu'il contient, sans partage propre. Rend son nom
 * là-bas. Rien ne s'efface.
 */
export async function rangerLeNoeud(
  ctx: { base: ReturnType<typeof baseSis>; creds: ContexteDeTache['creds']; lmsId: string },
  noeuds: Awaited<ReturnType<typeof tousLesNoeuds>>,
  cible: string,
  voulu: string
): Promise<string> {
  let racine = await dossierRacine(ctx.base, CLE_A_RANGER);
  if (racine && !noeuds.some((n) => n.id === racine)) racine = null;
  if (!racine) {
    const moi = ctx.creds.username.toLowerCase();
    const titulaire = (await principaux(ctx.creds, [moi])).get(moi);
    if (!titulaire) throw new Error(`${moi} est introuvable dans l'annuaire.`);
    [racine] = await creer(ctx.creds, ctx.lmsId, [{ name: NOM, parentId: null, shareWith: { [titulaire]: TOUT } }]);
    await ctx.base.insert(lmsDossiers).values({ cle: CLE_A_RANGER, noeud: racine }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: racine } });
  }
  // Déplacé, il perd son partage propre, et ce qu'il contient aussi : il n'a plus que celui de `À ranger`.
  const sousArbre = [cible];
  for (let i = 0; i < sousArbre.length; i++) for (const n of noeuds) if (n.parentId === sousArbre[i]) sousArbre.push(n.id);
  const nom = nomLibre(noeuds, racine, voulu);
  await modifier(ctx.creds, ctx.lmsId, {
    [cible]: { parentId: racine, name: nom, shareWith: null },
    ...Object.fromEntries(sousArbre.slice(1).map((id) => [id, { shareWith: null }]))
  });
  return nom;
}
