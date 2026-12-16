/**
 * **La sortie d'un élève** (chantier 0.02.10, Sadik, 17 nov. 2026).
 *
 * Deux cas, selon le bulletin : « un élève sans bulletin est complètement
 * retiré de la base ; sinon son compte est fermé mais ses données restent ».
 * Un élève a un bulletin quand un conseil clos l'a retenu, ou qu'un lien de
 * bulletin lui a été tiré.
 *
 * Ce module dit le cas et ce qu'il emporte (`bilanDeSortie`), et efface
 * (`effacerLEleve`) : tout ce qui le nomme en base, en une transaction. Son
 * compte Stalwart et son identité du socle se retirent à part, avant
 * (`lib/sis/sortie-compte.ts`, la route). La trace, elle, reste : elle garde
 * le geste, et c'est tout ce qui doit survivre de lui.
 */
import { sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

export const MOTIFS_DE_SORTIE = ['demission', 'reorientation', 'exclusion', 'autre'] as const;
export type MotifDeSortie = (typeof MOTIFS_DE_SORTIE)[number];

export interface BilanDeSortie {
  personne: { id: string; nom: string; prenom: string; email: string; statut: string; classe: string | null };
  /** Un conseil clos l'a retenu, ou un lien de bulletin lui a été tiré. */
  bulletin: boolean;
  /** Ce que l'effacement emporterait — ce que la fenêtre dit, en données. */
  donnees: { notes: number; absences: number; colles: number; groupes: number; fils: number };
}

const nombre = (r: unknown) => Number((r as Array<{ n: number | string }>)[0]?.n ?? 0);

export async function bilanDeSortie(base: Base, personneId: string, annee: string): Promise<BilanDeSortie | null> {
  const [p] = (await base.execute(sql`
    SELECT p.id, p.nom, p.prenom, p.email, p.statut, c.nom AS classe
      FROM personnes p
      LEFT JOIN inscriptions i ON i.personne_id = p.id AND i.annee = ${annee}
      LEFT JOIN classes c ON c.id = i.classe_id
     WHERE p.id = ${personneId}
  `)) as unknown as Array<BilanDeSortie['personne']>;
  if (!p) return null;

  const [bulletin, notes, absences, colles, groupes, fils] = await Promise.all([
    base.execute(sql`
      SELECT (EXISTS (SELECT 1 FROM conseils_notes_gelees g JOIN conseils k ON k.id = g.conseil_id WHERE g.personne_id = ${personneId} AND k.etat = 'clos')
           OR EXISTS (SELECT 1 FROM conseils_eleves e JOIN conseils k ON k.id = e.conseil_id WHERE e.personne_id = ${personneId} AND k.etat = 'clos')
           OR EXISTS (SELECT 1 FROM bulletins_jetons b WHERE b.personne_id = ${personneId}))::int AS n`),
    base.execute(sql`SELECT count(*)::int AS n FROM notes WHERE personne_id = ${personneId}`),
    base.execute(sql`SELECT count(*)::int AS n FROM presences WHERE personne_id = ${personneId}`),
    base.execute(sql`SELECT count(*)::int AS n FROM colles_evaluations WHERE eleve_id = ${personneId}`),
    base.execute(sql`SELECT count(*)::int AS n FROM cohortes_membres WHERE personne_id = ${personneId}`),
    base.execute(sql`SELECT count(*)::int AS n FROM fils WHERE eleve_id = ${personneId}`)
  ]);

  return {
    personne: p,
    bulletin: nombre(bulletin) === 1,
    donnees: { notes: nombre(notes), absences: nombre(absences), colles: nombre(colles), groupes: nombre(groupes), fils: nombre(fils) }
  };
}

/**
 * **Tout ce qui nomme l'élève, effacé** — par son identifiant, puis par son
 * adresse. Les colonnes où une personne *agit* (`saisie_par`, `constatee_par`,
 * `cree_par`…) ne le concernent pas : un élève n'y figure pas. Les
 * dépendances suivent leurs clés (`ON DELETE CASCADE` : notes de colle,
 * rectifications, messages et avis des fils, tâches). La table des traces
 * reste.
 */
export async function effacerLEleve(tx: Tx, personneId: string, email: string): Promise<void> {
  const id = personneId;
  const adresse = email.trim().toLowerCase();
  const etapes = [
    // Ce qu'il a demandé ou reçu.
    sql`DELETE FROM rectifications WHERE demandee_par = ${id}`,
    sql`DELETE FROM notes WHERE personne_id = ${id}`,
    sql`DELETE FROM notes_corrections WHERE personne_id = ${id}`,
    sql`DELETE FROM appreciations_de_devoir WHERE personne_id = ${id}`,
    sql`DELETE FROM appreciations_de_trimestre WHERE personne_id = ${id}`,
    sql`DELETE FROM presences WHERE personne_id = ${id}`,
    sql`DELETE FROM colles_evaluations WHERE eleve_id = ${id}`,
    sql`DELETE FROM colles_planches WHERE eleve_id = ${id}`,
    sql`DELETE FROM colles_rapports_rappels WHERE personne_id = ${id}`,
    sql`DELETE FROM colles_voies WHERE personne_id = ${id}`,
    sql`DELETE FROM simulations_semaines WHERE eleve_id = ${id}`,
    sql`DELETE FROM seances_eleves WHERE personne_id = ${id}`,
    sql`DELETE FROM periodes_eleves WHERE personne_id = ${id}`,
    sql`DELETE FROM fils_messages WHERE lower(auteur) = ${adresse}`,
    sql`DELETE FROM fils_avis WHERE lower(destinataire) = ${adresse}`,
    sql`DELETE FROM fils WHERE eleve_id = ${id}`,
    sql`DELETE FROM tipe_pieces WHERE eleve_id = ${id}`,
    sql`DELETE FROM tipe_demandes WHERE eleve_id = ${id}`,
    sql`DELETE FROM tipe_sujets WHERE eleve_id = ${id}`,
    sql`DELETE FROM taches_personnelles WHERE personne_id = ${id}`,
    sql`DELETE FROM conseils_notes_gelees WHERE personne_id = ${id}`,
    sql`DELETE FROM conseils_validations WHERE personne_id = ${id}`,
    sql`DELETE FROM conseils_eleves WHERE personne_id = ${id}`,
    sql`DELETE FROM bulletins_jetons WHERE personne_id = ${id}`,
    // Ses groupes, ses publics, ses traces de lecture, ses réglages.
    sql`DELETE FROM cohortes_membres WHERE personne_id = ${id}`,
    sql`DELETE FROM lms_annonces_personnes WHERE personne_id = ${id}`,
    sql`DELETE FROM lms_droits WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM lms_marque_pages WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM lms_visites WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM notifications_rattachements WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM notifications WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM quotas_mesures WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM quotas_personnels WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM attributs_valeurs WHERE personne_id = ${id}`,
    // Son identité du socle (sessions, clés, TOTP suivent en cascade).
    sql`DELETE FROM identite.acces_accordes WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM identite.adresses WHERE lower(adresse) = ${adresse}`,
    sql`DELETE FROM identite.comptes_freines WHERE lower(email) = ${adresse}`,
    sql`DELETE FROM identite."user" WHERE lower(email) = ${adresse}`,
    // Son inscription, puis sa fiche.
    sql`DELETE FROM inscriptions WHERE personne_id = ${id}`,
    sql`DELETE FROM personnes WHERE id = ${id}`
  ];
  for (const etape of etapes) await tx.execute(etape);
}
