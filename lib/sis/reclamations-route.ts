import type { NextRequest } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { exigerEcran, type Garde, type Verdict } from '@/lib/sis/garde';
import { expedierCourrier } from '@/lib/sis/courrier';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { jourDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';
import { origineDe } from '@/lib/lms/origine';
import { aAviser } from '@/lib/fils/fils-en-base';
import { adressesDeLaScolarite } from '@/lib/sis/reclamations';

/**
 * **Qui lit les réclamations, et à quel titre** (chantier 0.23, lot 3) —
 * la scolarité et la direction (`consulter`, `traiter` pour qui répond), ou
 * l'élève (`deposer`), qui ne lit que les siennes.
 */
export interface Lecteur {
  garde: Garde;
  base: ReturnType<typeof baseSis>;
  fuseau: string;
  aujourdhui: string;
  /** Nul pour la scolarité : elle lit tout. */
  eleveId: string | null;
  traiter: boolean;
  role: string;
}

export async function lecteurDe(request: NextRequest): Promise<{ lecteur: Lecteur } | { reponse: Response }> {
  let verdict: Verdict = await exigerEcran(request, 'reclamations', 'consulter');
  let eleve = false;
  if (!verdict.ok) {
    verdict = await exigerEcran(request, 'reclamations', 'deposer', 'ecriture');
    if (!verdict.ok) return { reponse: verdict.reponse };
    eleve = true;
  }
  const { garde } = verdict;
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  let eleveId: string | null = null;
  if (eleve) {
    const [p] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(and(eq(personnes.email, garde.adresse), eq(personnes.statut, 'eleve')))
      .limit(1);
    // Un compte élève sans fiche n'a rien à réclamer.
    if (!p) return { reponse: Response.json({ error: 'Introuvable' }, { status: 404 }) };
    eleveId = p.id;
  }
  return {
    lecteur: {
      garde,
      base,
      fuseau,
      aujourdhui: jourDuCentre(new Date(), fuseau),
      eleveId,
      traiter: !eleve && garde.peut('reclamations', 'traiter'),
      role: garde.session.roles[0] ?? 'inconnu'
    }
  };
}

/**
 * **L'avis** (plan § 6) — de l'adresse de qui écrit : de l'élève à la
 * scolarité, en copie cachée ; de la scolarité à l'élève. Un par fil, par
 * destinataire et par heure. Un avis qui échoue ne retire rien : le message
 * est écrit.
 */
export async function aviser(
  request: NextRequest,
  lecteur: Lecteur,
  { filId, versEleve, libelle, texte }: { filId: string; versEleve: string | null; libelle: string; texte: string }
): Promise<void> {
  try {
    const voulus = versEleve ? [versEleve] : (await adressesDeLaScolarite(lecteur.base)).filter((a) => a !== lecteur.garde.adresse);
    const retenus = await aAviser(lecteur.base, filId, voulus);
    if (!retenus.length) return;
    const creds = await getStalwartCredentials(request);
    if (!creds) return;
    const lien = `${origineDe(request)}${versEleve ? '/sis/fiche' : '/sis/reclamations'}`;
    await expedierCourrier(creds, {
      destinataire: retenus[0],
      copiesCachees: retenus.slice(1),
      sujet: `Réclamation — ${libelle}`,
      corps: `${texte}\n\n${lien}`,
      lien
    });
  } catch (error) {
    logger.error('SIS : l’avis de réclamation n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}

/** L'adresse d'un élève, pour lui répondre. */
export async function adresseDeLEleve(lecteur: Lecteur, eleveId: string): Promise<string | null> {
  const [p] = await lecteur.base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, eleveId)).limit(1);
  return p?.email ?? null;
}
