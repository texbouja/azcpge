import { and, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, lmsDossiers } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDePromotion } from '@/lib/lms/groupes';
import { LECTURE, TOUT, creer, lirePartages, modifier, tousLesNoeuds, type Droits, type Noeud } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import type { ContexteDeTache } from '@/lib/taches/contexte';

export interface RacinePartagee {
  lmsId: string;
  /** Nulle à blanc, quand elle manque encore. */
  racine: string | null;
  noeuds: Noeud[];
  changes: number;
}

/**
 * **Une racine du Mur dans Files** (0.38, 0.39, 0.64) — un dossier du compte
 * `lms`, partagé en lecture aux promotions de l'année, aux professeurs et à
 * la direction, et en entier au compte des tâches (sisadmin@), qui seul y
 * publie. Posée si elle manque ; une promotion nouvelle entre au partage,
 * ceux qui y sont restent. Sans `pour-de-vrai`, elle dit ce qu'elle ferait.
 */
export async function tenirLaRacine(ctx: ContexteDeTache, cle: string, nom: string): Promise<RacinePartagee> {
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');

  const partage = await partageDesRacines(ctx);

  let changes = 0;
  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);
  let racine = await dossierRacine(base, cle);
  if (racine && !noeuds.some((n) => n.id === racine)) racine = null;
  if (!racine) {
    ctx.journal(`+ ${nom}/`);
    changes++;
    if (!ctx.pourDeVrai) return { lmsId, racine: null, noeuds, changes };
    [racine] = await creer(ctx.creds, lmsId, [{ name: nom, parentId: null, shareWith: partage }]);
    noeuds.push({ id: racine, name: nom, parentId: null });
    await base.insert(lmsDossiers).values({ cle, noeud: racine }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: racine } });
  } else {
    const actuel = (await lirePartages(ctx.creds, lmsId, [racine])).get(racine) ?? {};
    const manquants = Object.keys(partage).filter((p) => !actuel[p]);
    if (manquants.length) {
      ctx.journal(`~ ${nom}/ : ${manquants.length} lecteur(s) de plus`);
      changes++;
      if (ctx.pourDeVrai) await modifier(ctx.creds, lmsId, { [racine]: { shareWith: { ...actuel, ...Object.fromEntries(manquants.map((p) => [p, partage[p]])) } } });
    }
  }
  return { lmsId, racine, noeuds, changes };
}

/**
 * **Le partage d'une racine du Mur** (0.42, lot 5) : en entier au compte des
 * tâches, en lecture aux promotions de l'année, aux professeurs et à la
 * direction. Ce que `tenirLaRacine` pose, et ce que le relevé des partages
 * attend.
 */
export async function partageDesRacines(ctx: Pick<ContexteDeTache, 'creds' | 'journal'>): Promise<Record<string, Droits>> {
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  // À qui le dossier se lit : les promotions de l'année, les professeurs, la direction.
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const lesClasses = await base
    .select({ adresseGroupe: classes.adresseGroupe, annee: classes.annee })
    .from(classes)
    .where(and(eq(classes.annee, annee), isNotNull(classes.adresseGroupe)));
  const groupes = [...new Set(lesClasses.map((c) => groupeDePromotion(c.adresseGroupe as string, c.annee))), GROUPE_PROFS, GROUPE_DIRECTION];
  const moi = ctx.creds.username.toLowerCase();
  const ids = await principaux(ctx.creds, [moi, ...groupes.map((g) => `${g}@${domaine}`)]);
  const titulaire = ids.get(moi);
  if (!titulaire) throw new Error(`${moi} est introuvable dans l'annuaire.`);
  const partage: Record<string, Droits> = { [titulaire]: TOUT };
  for (const g of groupes) {
    const p = ids.get(`${g}@${domaine}`);
    if (p) partage[p] = LECTURE;
    else ctx.journal(`! groupe inconnu : ${g}@${domaine}`);
  }

  return partage;
}
