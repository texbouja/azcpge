import { baseSis } from '@/db/client';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { faireVoirLesLecteurs, nomsDesPrincipaux, oublierLaPublication } from '@/lib/lms/publications';
import { isNotNull } from 'drizzle-orm';
import { lmsPublications } from '@/db/schema';
import { absents, modifier } from '@/lib/lms/fichiers';
import { tracer } from '@/lib/sis/trace';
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

  // Retirée par son auteur dans Files (0.42, lot 9) : son dossier n'est plus — Stalwart a répondu sans lui —, elle quitte le LMS.
  // Une lecture qui échoue ne retire rien.
  const chezLeurAuteur = await base
    .select({ id: lmsPublications.id, titre: lmsPublications.titre, auteur: lmsPublications.auteur, compte: lmsPublications.compte, dossier: lmsPublications.dossier })
    .from(lmsPublications)
    .where(isNotNull(lmsPublications.compte));
  // Une lecture par auteur, ses dossiers ensemble : Stalwart borne le rythme des requêtes (429).
  const parAuteur = new Map<string, typeof chezLeurAuteur>();
  for (const p of chezLeurAuteur) if (p.compte && p.dossier) parAuteur.set(`${p.auteur}|${p.compte}`, [...(parAuteur.get(`${p.auteur}|${p.compte}`) ?? []), p]);
  for (const siennes of parAuteur.values()) {
    const { auteur, compte } = siennes[0];
    try {
      const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(auteur, 'lms-partages')).jeton}`, username: auteur, hasSessionCookie: false, slot: 0, trusted: true };
      const manquants = new Set(await absents(creds, compte as string, siennes.map((p) => p.dossier as string)));
      for (const p of siennes.filter((x) => manquants.has(x.dossier as string))) {
        ctx.journal(`- retirée par son auteur dans Files : ${p.titre} (${p.auteur})`);
        if (ctx.pourDeVrai) {
          await oublierLaPublication(base, p.id);
          await tracer({ sujet: p.auteur, role: 'auteur', genre: 'ecriture', objet: 'lms_publication', objetId: p.id, detail: 'retirée par son auteur dans Files' });
        }
      }
    } catch (error) {
      ctx.journal(`! ${auteur} : non lu (${error instanceof Error ? error.message : 'inconnu'}) — rien de retiré`);
    }
  }

  // Le remède au compte neuf, rattrapé (0.42, lot 10.2) : chaque publication chez son auteur, ses lecteurs.
  if (ctx.pourDeVrai) {
    const chezEux = await base.select({ compte: lmsPublications.compte, partagePose: lmsPublications.partagePose }).from(lmsPublications).where(isNotNull(lmsPublications.compte));
    for (const p of chezEux) if (p.compte && p.partagePose) await faireVoirLesLecteurs(base, p.compte, Object.keys(p.partagePose));
  }

  return r.constats.filter((c) => c.ecart || c.erreur).length + r.sansRegle.length;
}
