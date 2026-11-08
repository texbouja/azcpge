import { baseSis } from '@/db/client';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { faireVoirLesLecteurs, nomsDesPrincipaux } from '@/lib/lms/publications';
import { isNotNull } from 'drizzle-orm';
import { lmsPublications } from '@/db/schema';
import { modifier } from '@/lib/lms/fichiers';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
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
    // Chaque nœud dans son compte : `lms` au nom du compte des tâches ; chez son auteur, en son nom (0.42, lot 10.4).
    const parCompte = new Map<string, typeof aReparer>();
    for (const c of aReparer) parCompte.set(c.compte ?? lmsId, [...(parCompte.get(c.compte ?? lmsId) ?? []), c]);
    for (const [compte, siens] of parCompte) {
      const au = siens[0].au;
      const creds = au ? { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(au, 'lms-partages')).jeton}`, username: au, hasSessionCookie: false, slot: 0, trusted: true } : ctx.creds;
      for (let i = 0; i < siens.length; i += 50) {
        const lot = siens.slice(i, i + 50);
        await modifier(creds, compte, Object.fromEntries(lot.map((c) => [c.noeud, { shareWith: repare(c.voulu, c.pose, c.ecart!) }])));
      }
    }
    ctx.journal(`= réparés : ${aReparer.length}`);
  } else if (aReparer.length) ctx.journal(`= à réparer : ${aReparer.length} (à blanc)`);

  // Le remède au compte neuf, rattrapé (0.42, lot 10.2) : chaque publication chez son auteur, ses lecteurs.
  if (ctx.pourDeVrai) {
    const chezEux = await base.select({ compte: lmsPublications.compte, partagePose: lmsPublications.partagePose }).from(lmsPublications).where(isNotNull(lmsPublications.compte));
    for (const p of chezEux) if (p.compte && p.partagePose) await faireVoirLesLecteurs(base, p.compte, Object.keys(p.partagePose));
  }

  return r.constats.filter((c) => c.ecart || c.erreur).length + r.sansRegle.length;
}
