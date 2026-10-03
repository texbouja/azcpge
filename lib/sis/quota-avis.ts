import { and, eq, gt, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { personnes, traces } from '@/db/schema';
import { user } from '@/db/schema/identite';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne, urlDuSocle } from '@/lib/identite/mode';
import { expedierCourrier } from '@/lib/sis/courrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;

const PORTES: Record<string, string> = { files: 'Fichiers', webdav: 'Fichiers', wopi: 'Fichiers', lms: 'LMS' };

/** Des octets, en mégaoctets lisibles : `240 Mo`, `0,3 Mo`. Pur. */
export function enMo(octets: number): string {
  const mo = octets / 1048576;
  return `${(mo < 10 ? Math.round(mo * 10) / 10 : Math.round(mo)).toLocaleString('fr-FR')} Mo`;
}

/** Le courrier de l'avis : des données, pas de récit. Pur. */
export function avisDeQuota(p: { nom: string; adresse: string; statut: string | null; utilise: number; quota: number; demande: number; porte: string }) {
  return {
    sujet: `Quota atteint — ${p.nom}`,
    corps: [
      `${p.nom} <${p.adresse}>${p.statut ? ` — ${p.statut}` : ''}`,
      `Place prise : ${enMo(p.utilise)} sur ${enMo(p.quota)}`,
      `Dépôt refusé : ${enMo(p.demande)} — ${PORTES[p.porte] ?? p.porte}`
    ].join('\n')
  };
}

/**
 * **L'avis à l'administration** (chantier 0.10.4, lot 4) : un dépôt refusé
 * pour quota se signale à qui peut relever le plafond — les comptes `admin`
 * du socle —, une fois par personne et par vingt-quatre heures. Le besoin
 * d'un professeur est peut-être légitime (Sadik, 3 oct.).
 *
 * Il part du compte des tâches du socle, jamais de celui de la personne
 * refusée : il n'a rien à faire dans ses messages envoyés. Un échec se
 * consigne ; il ne change rien au refus.
 */
export async function prevenirLAdministration(
  base: Base,
  refus: { adresse: string; statut: string | null; utilise: number; quota: number; demande: number; porte: string }
): Promise<void> {
  try {
    const compte = process.env.TACHES_COMPTE?.trim();
    if (!compte) return;
    const [deja] = await base
      .select({ id: traces.id })
      .from(traces)
      .where(and(eq(traces.objet, 'quota_avis'), eq(traces.sujetId, refus.adresse), gt(traces.quand, sql`now() - interval '24 hours'`)))
      .limit(1);
    if (deja) return;

    const admins = (await base.select({ email: user.email }).from(user).where(sql`'admin' = ANY (string_to_array(${user.role}, ','))`)).map((u) => u.email);
    if (!admins.length) return;
    const [personne] = await base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.email, refus.adresse)).limit(1);
    const nom = personne ? `${personne.prenom} ${personne.nom}` : refus.adresse;

    const { jeton } = await jetonAuNomDe(compte, 'avis:quota');
    const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
    const [destinataire, ...copiesCachees] = admins;
    await expedierCourrier(creds, { destinataire, copiesCachees, ...avisDeQuota({ ...refus, nom }), lien: `${urlDuSocle()}/admin` });
    await tracer({ sujet: refus.adresse, role: 'service', genre: 'ecriture', objet: 'quota_avis', objetId: refus.porte, detail: admins.join(',') });
  } catch (error) {
    logger.error('Quota : l’avis à l’administration n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}
