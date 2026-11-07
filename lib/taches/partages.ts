import { baseSis } from '@/db/client';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { nomsDesPrincipaux } from '@/lib/lms/publications';
import { modifier } from '@/lib/lms/fichiers';
import { nomDesDroits, repare } from '@/lib/partages/comparer';
import { releverLesPartages } from '@/lib/partages/releve';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Le relevé des partages, et leur réparation** (0.42, lots 5 et 6) —
 * règle par règle, les nœuds conformes et les écarts ; les nœuds partagés
 * que rien n'explique. `pour-de-vrai` répare les écarts : ce qui manque
 * s'ajoute, les droits voulus se rétablissent ; ce qui est en trop reste,
 * et se dit.
 */
export async function partages(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');
  const r = await releverLesPartages({ base, creds: ctx.creds, lmsId, domaine, origine: '' }, ctx.journal);

  const ids = new Set<string>();
  for (const c of r.constats) if (c.ecart) [...c.ecart.manquants, ...c.ecart.enTrop, ...c.ecart.differents].forEach((i) => ids.add(i));
  for (const s of r.sansRegle) Object.keys(s.partage).forEach((i) => ids.add(i));
  const noms = await nomsDesPrincipaux(ctx.creds, [...ids]);
  const nom = (i: string) => noms.get(i) ?? i;

  ctx.journal(`= ${r.noeuds} nœuds, ${r.partages} partagés${r.incomplet ? ' (liste incomplète)' : ''}`);
  const regles = [...new Set(r.constats.map((c) => c.regle))];
  for (const regle of regles) {
    const siens = r.constats.filter((c) => c.regle === regle);
    ctx.journal(`= ${regle} : ${siens.filter((c) => !c.ecart && !c.erreur).length} conformes, ${siens.filter((c) => c.ecart).length} écarts, ${siens.filter((c) => c.erreur).length} erreurs`);
  }
  ctx.journal(`= recopiés du parent : ${r.recopies}`);
  ctx.journal(`= sans règle : ${r.sansRegle.length}`);

  for (const c of r.constats) {
    if (c.erreur) ctx.journal(`! ${c.regle} · ${c.chemin} : ${c.erreur}`);
    if (!c.ecart) continue;
    const parties = [
      c.ecart.manquants.length && `manque ${c.ecart.manquants.map(nom).join(', ')}`,
      c.ecart.enTrop.length && `en trop ${c.ecart.enTrop.map(nom).join(', ')}`,
      c.ecart.differents.length && `autres droits ${c.ecart.differents.map(nom).join(', ')}`
    ].filter(Boolean);
    ctx.journal(`~ ${c.regle} · ${c.chemin} : ${parties.join(' ; ')}`);
  }
  for (const s of r.sansRegle) ctx.journal(`? ${s.chemin} : ${Object.entries(s.partage).map(([i, d]) => `${nom(i)} (${nomDesDroits(d)})`).join(', ')}`);

  const aReparer = r.constats.filter((c) => c.ecart && (c.ecart.manquants.length || c.ecart.differents.length));
  if (ctx.pourDeVrai && aReparer.length) {
    for (let i = 0; i < aReparer.length; i += 50) {
      const lot = aReparer.slice(i, i + 50);
      await modifier(ctx.creds, lmsId, Object.fromEntries(lot.map((c) => [c.noeud, { shareWith: repare(c.voulu, c.pose, c.ecart!) }])));
    }
    ctx.journal(`= réparés : ${aReparer.length}`);
  } else if (aReparer.length) ctx.journal(`= à réparer : ${aReparer.length} (à blanc)`);

  return r.constats.filter((c) => c.ecart || c.erreur).length + r.sansRegle.length;
}
