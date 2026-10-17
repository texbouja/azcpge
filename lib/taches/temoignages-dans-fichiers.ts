import { and, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, lmsDossiers } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDePromotion } from '@/lib/lms/groupes';
import { LECTURE, TOUT, creer, dossierEnfant, lirePartages, modifier, nomPourLeDrive, tousLesNoeuds, type Droits } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { lesAnnees, lesFichiersDuRecueil } from '@/lib/lms/temoignages';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { ContexteDeTache } from '@/lib/taches/contexte';

export const CLE_RACINE = 'racine:Temoignages';
export const cleDuTemoignage = (cle: string) => `temoignage:${cle}`;

const octets = (texte: string) => new TextEncoder().encode(texte).buffer as ArrayBuffer;

/**
 * **Les témoignages dans Files** (chantier 0.39, lot 5) — le recueil du
 * dépôt recopié dans le Drive du centre, `Témoignages/<année>/`, partagé en
 * lecture à chaque promotion de l'année, aux professeurs et à la direction,
 * comme les programmes officiels (0.38) dont elle suit le modèle.
 *
 * Idempotente : elle pose ce qui manque, remplace le texte d'un fichier que
 * le dépôt a changé, et partage le dossier aux promotions nouvelles. Sans
 * `pour-de-vrai`, elle dit ce qu'elle ferait.
 */
export async function temoignagesDansFichiers(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');

  // À qui le dossier se lit : les promotions de l'année, les professeurs, la direction.
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const lesClasses = await base
    .select({ adresseGroupe: classes.adresseGroupe, annee: classes.annee })
    .from(classes)
    .where(and(eq(classes.annee, annee), eq(classes.demonstration, false), isNotNull(classes.adresseGroupe)));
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

  let changes = 0;
  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);
  let racine = await dossierRacine(base, CLE_RACINE);
  if (racine && !noeuds.some((n) => n.id === racine)) racine = null;
  if (!racine) {
    ctx.journal('+ Témoignages/');
    changes++;
    if (!ctx.pourDeVrai) {
      for (const a of lesAnnees()) for (const f of lesFichiersDuRecueil(a)) ctx.journal(`+ Témoignages/${a}/${f.nom}`);
      return changes;
    }
    [racine] = await creer(ctx.creds, lmsId, [{ name: 'Témoignages', parentId: null, shareWith: partage }]);
    noeuds.push({ id: racine, name: 'Témoignages', parentId: null });
    await base.insert(lmsDossiers).values({ cle: CLE_RACINE, noeud: racine }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: racine } });
  } else {
    // Une promotion nouvelle entre dans le partage ; ceux qui y sont restent.
    const actuel = (await lirePartages(ctx.creds, lmsId, [racine])).get(racine) ?? {};
    const manquants = Object.keys(partage).filter((p) => !actuel[p]);
    if (manquants.length) {
      ctx.journal(`~ Témoignages/ : ${manquants.length} lecteur(s) de plus`);
      changes++;
      if (ctx.pourDeVrai) await modifier(ctx.creds, lmsId, { [racine]: { shareWith: { ...actuel, ...Object.fromEntries(manquants.map((p) => [p, partage[p]])) } } });
    }
  }

  for (const a of lesAnnees()) {
    const dossierAnnee = ctx.pourDeVrai ? await dossierEnfant(ctx.creds, lmsId, noeuds, racine, a) : null;
    for (const f of lesFichiersDuRecueil(a)) {
      const chemin = `Témoignages/${a}/${f.nom}`;
      const cle = cleDuTemoignage(f.cle);
      let noeud = await dossierRacine(base, cle);
      const present = noeud ? noeuds.find((n) => n.id === noeud) : undefined;
      if (!present) noeud = null;
      if (!noeud) {
        ctx.journal(`+ ${chemin}`);
        changes++;
        if (!ctx.pourDeVrai || !dossierAnnee) continue;
        const blob = await uploadFileBlob(ctx.creds, lmsId, octets(f.brut), 'text/markdown');
        [noeud] = await creer(ctx.creds, lmsId, [{ name: nomPourLeDrive(f.nom), parentId: dossierAnnee, blobId: blob.blobId, type: 'text/markdown' }]);
        await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
        continue;
      }
      // Le texte en place, comparé au dépôt : remplacé s'il a changé.
      const lu = present?.blobId ? await downloadFileBlob(ctx.creds, lmsId, present.blobId, present.name, 'text/markdown').then((r) => (r.ok ? r.text() : null)) : null;
      if (lu === f.brut) continue;
      ctx.journal(`~ ${chemin}`);
      changes++;
      if (!ctx.pourDeVrai) continue;
      const blob = await uploadFileBlob(ctx.creds, lmsId, octets(f.brut), 'text/markdown');
      await updateFileNodeBlob(ctx.creds, lmsId, noeud, blob.blobId);
    }
  }
  if (!changes) ctx.journal('= rien à faire');
  return changes;
}
