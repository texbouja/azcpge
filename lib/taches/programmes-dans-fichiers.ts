import { and, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, lmsDossiers } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDePromotion } from '@/lib/lms/groupes';
import { LECTURE, TOUT, creer, dossierEnfant, lirePartages, modifier, nomPourLeDrive, tousLesNoeuds, type Droits } from '@/lib/lms/fichiers';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { FILIERES, lesProgrammesOfficiels } from '@/lib/lms/programmes-officiels';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { ContexteDeTache } from '@/lib/taches/contexte';

export const CLE_RACINE = 'racine:Programmes';
export const cleDuProgramme = (id: string) => `programme:${id}`;

const octets = (texte: string) => new TextEncoder().encode(texte).buffer as ArrayBuffer;

/**
 * **Les programmes officiels dans Files** (chantier 0.38, lot 1) — le corpus
 * du dépôt recopié dans le Drive du centre, `Programmes/<filière>/<matière>/`,
 * partagé en lecture à chaque promotion de l'année, aux professeurs et à la
 * direction (leurs portes de 0.21 leur ouvrent déjà le Drive).
 *
 * Idempotente : elle pose ce qui manque, remplace le texte d'un programme que
 * le corpus a changé, et partage le dossier aux promotions nouvelles. Sans
 * `pour-de-vrai`, elle dit ce qu'elle ferait. Le dossier d'une filière sans
 * programme (ECS) se pose vide.
 */
export async function programmesDansFichiers(ctx: ContexteDeTache): Promise<number> {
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
    ctx.journal('+ Programmes/');
    changes++;
    if (!ctx.pourDeVrai) {
      for (const p of lesProgrammesOfficiels()) ctx.journal(`+ Programmes/${p.fiche.filiere}/${p.fiche.matiere}/${p.fiche.nomDuFichier}`);
      return changes;
    }
    [racine] = await creer(ctx.creds, lmsId, [{ name: 'Programmes', parentId: null, shareWith: partage }]);
    noeuds.push({ id: racine, name: 'Programmes', parentId: null });
    await base.insert(lmsDossiers).values({ cle: CLE_RACINE, noeud: racine }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: racine } });
  } else {
    // Une promotion nouvelle entre dans le partage ; ceux qui y sont restent.
    const actuel = (await lirePartages(ctx.creds, lmsId, [racine])).get(racine) ?? {};
    const manquants = Object.keys(partage).filter((p) => !actuel[p]);
    if (manquants.length) {
      ctx.journal(`~ Programmes/ : ${manquants.length} lecteur(s) de plus`);
      changes++;
      if (ctx.pourDeVrai) await modifier(ctx.creds, lmsId, { [racine]: { shareWith: { ...actuel, ...Object.fromEntries(manquants.map((p) => [p, partage[p]])) } } });
    }
  }

  for (const filiere of FILIERES) {
    const dossierFiliere = ctx.pourDeVrai ? await dossierEnfant(ctx.creds, lmsId, noeuds, racine, filiere.nom) : null;
    for (const { fiche, texte } of lesProgrammesOfficiels().filter((p) => p.fiche.filiere === filiere.nom)) {
      const chemin = `Programmes/${filiere.nom}/${fiche.matiere}/${fiche.nomDuFichier}`;
      const cle = cleDuProgramme(fiche.id);
      let noeud = await dossierRacine(base, cle);
      const present = noeud ? noeuds.find((n) => n.id === noeud) : undefined;
      if (!present) noeud = null;
      if (!noeud) {
        ctx.journal(`+ ${chemin}`);
        changes++;
        if (!ctx.pourDeVrai || !dossierFiliere) continue;
        const dossierMatiere = await dossierEnfant(ctx.creds, lmsId, noeuds, dossierFiliere, fiche.matiere);
        const blob = await uploadFileBlob(ctx.creds, lmsId, octets(texte), 'text/markdown');
        [noeud] = await creer(ctx.creds, lmsId, [{ name: nomPourLeDrive(fiche.nomDuFichier), parentId: dossierMatiere, blobId: blob.blobId, type: 'text/markdown' }]);
        await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
        continue;
      }
      // Le texte en place, comparé au corpus : remplacé s'il a changé.
      const lu = present?.blobId ? await downloadFileBlob(ctx.creds, lmsId, present.blobId, present.name, 'text/markdown').then((r) => (r.ok ? r.text() : null)) : null;
      if (lu === texte) continue;
      ctx.journal(`~ ${chemin}`);
      changes++;
      if (!ctx.pourDeVrai) continue;
      const blob = await uploadFileBlob(ctx.creds, lmsId, octets(texte), 'text/markdown');
      await updateFileNodeBlob(ctx.creds, lmsId, noeud, blob.blobId);
    }
  }
  if (!changes) ctx.journal('= rien à faire');
  return changes;
}
