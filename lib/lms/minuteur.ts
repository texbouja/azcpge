import { and, eq, isNotNull, isNull, lte } from 'drizzle-orm';
import { baseSis, sisConfiguree } from '@/db/client';
import { lmsPieces, lmsPublications } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { credentialsDeLaCle, retirerLaCle } from '@/lib/lms/cles';
import { dossierRacine, rendreVisible, revelerPiece, type Contexte } from '@/lib/lms/publications';
import { logger } from '@/lib/logger';
import { convertirLaPublication } from '@/lib/lms/conversion-bureautique';

/**
 * **Le minuteur du LMS** (plan 0.20, § 9) : chaque minute, il rend visibles
 * les publications et les pièces dont l'heure murale est passée, **au nom de
 * leur auteur**, par le jeton que le socle signe pour lui (0.20.5).
 *
 * Ce qui échoue reste en attente et se retente à la minute suivante ; la
 * raison s'écrit sur la publication, où l'auteur la lit. Quand plus rien
 * n'attend un auteur, sa clé se détruit.
 */
const PERIODE_MS = 60_000;
let enCours = false;

export async function tourDeMinuteur(maintenant = new Date()): Promise<void> {
  if (enCours || !sisConfiguree()) return;
  enCours = true;
  try {
    const base = baseSis();
    const serverUrl = (process.env.JMAP_SERVER_URL ?? '').replace(/\/+$/, '');
    if (!serverUrl) return;
    const { fuseau } = await lireLaConfiguration(base);
    const mural = heureMuraleDuCentre(maintenant, fuseau);
    const lmsId = await dossierRacine(base, 'compte');
    if (!lmsId) return;

    const publications = await base
      .select({ id: lmsPublications.id, auteur: lmsPublications.auteur })
      .from(lmsPublications)
      .where(
        and(
          isNull(lmsPublications.publieeLe),
          isNull(lmsPublications.retireeLe),
          isNotNull(lmsPublications.programmeePour),
          lte(lmsPublications.programmeePour, mural)
        )
      );

    const pieces = await base
      .select({ id: lmsPieces.id, publicationId: lmsPieces.publicationId, auteur: lmsPublications.auteur })
      .from(lmsPieces)
      .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
      .where(
        and(
          isNull(lmsPieces.publieeLe),
          isNotNull(lmsPieces.programmeePour),
          lte(lmsPieces.programmeePour, mural),
          isNotNull(lmsPublications.publieeLe),
          isNull(lmsPublications.retireeLe)
        )
      );

    const auteurs = new Set([...publications.map((p) => p.auteur), ...pieces.map((p) => p.auteur)]);

    for (const auteur of auteurs) {
      // Le jeton de l'auteur, signé par le socle (0.20.5) : plus de mot de passe d'application.
      const cle = await credentialsDeLaCle(base, auteur, serverUrl).catch((error) => {
        logger.warn('LMS : le jeton de l’auteur n’a pas pu se signer', { error: error instanceof Error ? error.message : 'inconnu' });
        return null;
      });
      if (!cle) continue;

      const ctx: Contexte = { base, creds: cle.creds, lmsId, domaine: auteur.split('@')[1] ?? '', origine: cle.origine };

      for (const p of publications.filter((p) => p.auteur === auteur)) {
        try {
          await rendreVisible(ctx, p.id);
          convertirLaPublication(p.id);
        } catch (error) {
          const raison = error instanceof Error ? error.message : 'inconnu';
          await base.update(lmsPublications).set({ echec: raison.slice(0, 200) }).where(eq(lmsPublications.id, p.id));
          logger.warn('LMS : publication programmée non publiée', { error: raison });
        }
      }
      // L'échec d'une pièce s'écrit sur sa publication, où l'auteur le lit (0.20.5) : le journal seul ne survit pas au redémarrage.
      for (const p of pieces.filter((p) => p.auteur === auteur)) {
        try {
          await revelerPiece(ctx, p.id);
          convertirLaPublication(p.publicationId);
        } catch (error) {
          const raison = error instanceof Error ? error.message : 'inconnu';
          await base.update(lmsPublications).set({ echec: raison.slice(0, 200) }).where(eq(lmsPublications.id, p.publicationId));
          logger.warn('LMS : pièce programmée non révélée', { error: raison });
        }
      }

      // Plus rien n'attend l'auteur : sa clé n'a plus d'usage.
      const restantes = await base
        .select({ id: lmsPublications.id })
        .from(lmsPublications)
        .leftJoin(lmsPieces, eq(lmsPieces.publicationId, lmsPublications.id))
        .where(
          and(
            eq(lmsPublications.auteur, auteur),
            isNull(lmsPublications.retireeLe),
            isNotNull(lmsPublications.programmeePour),
            isNull(lmsPublications.publieeLe)
          )
        )
        .limit(1);
      const piecesRestantes = await base
        .select({ id: lmsPieces.id })
        .from(lmsPieces)
        .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
        .where(and(eq(lmsPublications.auteur, auteur), isNull(lmsPieces.publieeLe), isNotNull(lmsPieces.programmeePour)))
        .limit(1);
      if (restantes.length === 0 && piecesRestantes.length === 0) await retirerLaCle(base, auteur, serverUrl);
    }
  } catch (error) {
    logger.warn('LMS : le minuteur a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  } finally {
    enCours = false;
  }
}

/** Démarre le minuteur, une fois par processus. */
let demarre = false;
export function demarrerLeMinuteur(): void {
  if (demarre) return;
  demarre = true;
  setInterval(() => {
    void tourDeMinuteur();
  }, PERIODE_MS).unref?.();
}
