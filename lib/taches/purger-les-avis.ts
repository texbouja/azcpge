/**
 * **Purger les courriels de la plateforme** — une tâche ponctuelle, avant le
 * lancement du 5 octobre 2026 (Sadik, 4 oct.) : les rappels et les avis
 * envoyés pendant les essais ne disent rien d'une vraie classe.
 *
 * Un courriel de la plateforme se reconnaît à son en-tête `X-Azcpge-Lien`
 * (`lib/sis/courrier.ts`) — rappels, avis de publication, rapports. Les
 * invitations n'en portent pas : elles restent. La démonstration est
 * épargnée. Chaque boîte se lit au nom de son titulaire, par un jeton que
 * le socle signe ; **jamais pour un compte que Stalwart ne connaît pas**
 * (`lib/identite/jeton.ts`) — un porteur inconnu se verrait créer une boîte.
 *
 * Elle retire aussi, du dossier `Colles/` de chaque colleur, les fichiers de
 * planche qu'aucune planche ne référence plus — ceux des essais, une fois la
 * base remise à zéro. Seul le colleur a des droits sur son dossier : la
 * tâche agit en son nom.
 *
 * À blanc, la tâche compte ; `--pour-de-vrai`, elle supprime.
 */
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';
import { ENTETE_LIEN } from '@/lib/sis/courrier';
import { constaterComptes } from '@/lib/sis/annuaire';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { baseSis } from '@/db/client';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';

const USING = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'] as const;
const PAR_LOT = 200;

/**
 * **Stalwart limite le débit** (HTTP 429) : 232 comptes enchaînés sans pause
 * l'atteignent dès le premier, et une session refusée se lisait comme une
 * boîte absente. Une pause entre les comptes, et une reprise à délai
 * croissant quand il refuse.
 */
const PAUSE_MS = 1000;
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function avecPatience<T>(faire: () => Promise<T | null>): Promise<T | null> {
  for (let essai = 0; essai < 6; essai++) {
    try {
      const fait = await faire();
      if (fait !== null) return fait;
    } catch (erreur) {
      if (!(erreur instanceof Error && /429/.test(erreur.message))) throw erreur;
    }
    await attendre(2000 * 2 ** essai);
  }
  return null;
}

type Reponse = [string, Record<string, unknown>, string];

export async function purgerLesAvis({ sql, creds, pourDeVrai, journal }: ContexteDeTache): Promise<number> {
  const lignes = (await sql`SELECT lower(email) AS email FROM personnes WHERE NOT demonstration AND email IS NOT NULL`) as unknown as Array<{ email: string }>;
  const adresses = [...new Set([...lignes.map((l) => l.email.trim()), creds.username.trim().toLowerCase()])];
  const comptes = await constaterComptes(creds, adresses);
  journal(`${adresses.length} adresse(s), ${comptes.size} compte(s) dans Stalwart.`);

  let total = 0;
  for (const adresse of adresses) {
    if (!comptes.has(adresse)) continue;
    await attendre(PAUSE_MS);
    try {
      const { jeton } = await jetonAuNomDe(adresse, 'tache:purger-les-avis');
      const siens = { ...creds, authHeader: `Bearer ${jeton}`, username: adresse };
      const session = await avecPatience(() => fetchJmapSession(siens.serverUrl, siens.authHeader, { trusted: siens.trusted }));
      if (!session) {
        journal(`  ✗ ${adresse} : pas de session (refusée ou débit).`);
        continue;
      }
      const accountId = session.primaryAccounts?.['urn:ietf:params:jmap:mail'];
      if (!accountId) {
        journal(`  ✗ ${adresse} : aucune boîte.`);
        continue;
      }
      const chercher = async (position: number) => {
        const [r] = ((await avecPatience(() =>
          serverStalwartJmap(
            siens,
            [['Email/query', { accountId, filter: { header: [ENTETE_LIEN] }, position, limit: PAR_LOT, calculateTotal: true }, 'q']],
            USING
          )
        )) ?? [['erreur', { motif: 'débit' }, 'q']]) as unknown as Reponse[];
        if (r[0] !== 'Email/query') throw new Error(`Email/query : ${JSON.stringify(r[1]).slice(0, 200)}`);
        return r[1] as { ids: string[]; total: number };
      };

      const premier = await chercher(0);
      if (!premier.total) continue;
      if (!pourDeVrai) {
        journal(`  → ${adresse} : ${premier.total} courriel(s)`);
        total += premier.total;
        continue;
      }
      let partis = 0;
      for (let lot = premier; lot.ids.length; lot = await chercher(0)) {
        const [r] = ((await avecPatience(() => serverStalwartJmap(siens, [['Email/set', { accountId, destroy: lot.ids }, 's']], USING))) ??
          [['erreur', { motif: 'débit' }, 's']]) as unknown as Reponse[];
        const detruits = (r[1].destroyed as string[] | undefined) ?? [];
        if (r[0] !== 'Email/set' || detruits.length === 0) throw new Error(`Email/set : ${JSON.stringify(r[1]).slice(0, 200)}`);
        partis += detruits.length;
      }
      journal(`  ✓ ${adresse} : ${partis} courriel(s) supprimé(s)`);
      total += partis;
    } catch (erreur) {
      journal(`  ✗ ${adresse} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
  journal(pourDeVrai ? `${total} courriel(s) supprimé(s).` : `${total} courriel(s) à supprimer. Rien n’a été supprimé.`);
  return total + (await purgerLesPlanchesOrphelines({ sql, creds, pourDeVrai, journal }, comptes));
}

async function purgerLesPlanchesOrphelines(
  { sql, creds, pourDeVrai, journal }: ContexteDeTache,
  comptes: Map<string, unknown>
): Promise<number> {
  const base = baseSis();
  const lmsId = await dossierRacine(base, 'compte');
  if (!lmsId) return 0;
  const references = new Set(
    ((await sql`SELECT fichier FROM colles_planches WHERE fichier IS NOT NULL`) as unknown as Array<{ fichier: string }>).map((r) => r.fichier)
  );
  const colleurs = (await sql`
    SELECT DISTINCT lower(p.email) AS email FROM colles_creneaux cr JOIN personnes p ON p.id = cr.colleur_id WHERE NOT p.demonstration
  `) as unknown as Array<{ email: string }>;

  let total = 0;
  for (const { email } of colleurs) {
    if (!comptes.has(email)) continue;
    const racine = await dossierRacine(base, cleDuProfesseur(email));
    if (!racine) continue;
    await attendre(PAUSE_MS);
    try {
      const { jeton } = await jetonAuNomDe(email, 'tache:purger-les-avis');
      const siens = { ...creds, authHeader: `Bearer ${jeton}`, username: email };
      const noeuds = (await avecPatience(() => tousLesNoeuds(siens, lmsId))) ?? [];
      const colles = noeuds.find((n) => n.parentId === racine && n.name === 'Colles');
      if (!colles) continue;
      const dessous = new Set([colles.id]);
      for (let ajoute = true; ajoute; ) {
        ajoute = false;
        for (const n of noeuds) {
          if (n.parentId && dessous.has(n.parentId) && !dessous.has(n.id)) {
            dessous.add(n.id);
            ajoute = true;
          }
        }
      }
      const orphelins = noeuds.filter((n) => dessous.has(n.id) && n.blobId && !references.has(n.id)).map((n) => n.id);
      if (!orphelins.length) continue;
      if (pourDeVrai) await supprimer(siens, lmsId, orphelins);
      journal(`  ${pourDeVrai ? '✓' : '→'} ${email} : ${orphelins.length} fichier(s) de planche orphelin(s)`);
      total += orphelins.length;
    } catch (erreur) {
      journal(`  ✗ ${email} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
  journal(pourDeVrai ? `${total} fichier(s) de planche supprimé(s).` : `${total} fichier(s) de planche à supprimer.`);
  return total;
}
