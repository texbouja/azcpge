/**
 * **Les plafonds de Stalwart, alignés chaque nuit** — une tâche du socle
 * (chantier 0.10.4, lot 1). L'inscription pose le plafond d'un compte ;
 * celle-ci rattrape ce qui manquerait (un refus à l'inscription, un compte
 * créé autrement) et suit un changement de statut.
 *
 * Le plafond se lit au statut du SIS (`eleve`, `enseignant`) ; un compte sans
 * statut à plafond (le staff, les comptes de service, les groupes) n'est pas
 * touché. Les comptes de démonstration suivent la règle commune.
 */
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { CLE_PLAFOND_ELEVE, CLE_PLAFOND_ENSEIGNANT, plafondDe, type PlafondsDeStalwart } from '@/lib/sis/plafonds';
import type { ContexteDeTache } from '@/lib/taches/rappel-appel';

interface Compte {
  id: string;
  name: string;
  '@type': string;
  quotas?: Record<string, number> | null;
}

/** Ce qu'il faut changer : un plafond par compte, là où il diffère. Pur. */
export function plafondsAAligner(
  comptes: Compte[],
  statuts: Map<string, string>,
  domaine: string,
  p: PlafondsDeStalwart,
  propres: Map<string, number> = new Map()
): Array<{ id: string; name: string; avant: number | null; apres: number }> {
  const a: Array<{ id: string; name: string; avant: number | null; apres: number }> = [];
  for (const c of comptes) {
    if (c['@type'] !== 'User') continue;
    const adresse = `${c.name}@${domaine}`.toLowerCase();
    // Le plafond propre à la personne l'emporte sur son statut (lot 5).
    const voulu = propres.get(adresse) ?? plafondDe(statuts.get(adresse), p);
    const actuel = c.quotas?.maxDiskQuota ?? null;
    if (voulu && voulu !== actuel) a.push({ id: c.id, name: c.name, avant: actuel, apres: voulu });
  }
  return a;
}

export async function alignerLesPlafonds({ sql, creds, pourDeVrai, journal }: ContexteDeTache): Promise<number> {
  const lignes = await sql`SELECT cle, valeur FROM parametres WHERE cle IN (${CLE_PLAFOND_ELEVE}, ${CLE_PLAFOND_ENSEIGNANT})`;
  const par = new Map(lignes.map((l) => [l.cle as string, Number(l.valeur)]));
  const p: PlafondsDeStalwart = { eleve: par.get(CLE_PLAFOND_ELEVE) || null, enseignant: par.get(CLE_PLAFOND_ENSEIGNANT) || null };
  if (!p.eleve && !p.enseignant) throw new Error('Aucun plafond dans la configuration du centre (migration 0102).');

  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!accountId) throw new Error('Le document de session ne dit pas le compte courant.');
  const domaine = creds.username.split('@')[1] ?? '';

  const etat = (await serverStalwartJmap(creds, [
    ['x:Account/query', { accountId, limit: 5000 }, 'q'],
    ['x:Account/get', { accountId, '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' }, properties: ['name', '@type', 'quotas'] }, 'g']
  ])) as unknown as Array<[string, { list?: Compte[] }, string]>;
  const comptes = etat.find(([m]) => m === 'x:Account/get')?.[1].list ?? [];
  const statuts = new Map(
    (await sql`SELECT lower(email) AS email, statut FROM personnes WHERE email IS NOT NULL`).map((l) => [l.email as string, l.statut as string])
  );

  const propres = new Map(
    (await sql`SELECT lower(adresse) AS adresse, plafond FROM quotas_personnels WHERE plafond IS NOT NULL`).map((l) => [l.adresse as string, Number(l.plafond)])
  );
  const a = plafondsAAligner(comptes, statuts, domaine, p, propres);
  const soumis = comptes.filter((c) => {
    const adresse = `${c.name}@${domaine}`.toLowerCase();
    return c['@type'] === 'User' && (propres.has(adresse) || plafondDe(statuts.get(adresse), p));
  }).length;
  journal(`${comptes.length} comptes, ${soumis} à plafond ; ${a.length} à aligner.`);
  if (!a.length) return 0;
  if (!pourDeVrai) {
    for (const x of a.slice(0, 20)) journal(`  → ${x.name} : ${x.avant ?? 'aucun'} → ${x.apres}`);
    journal('Rien n’a été écrit.');
    return 0;
  }
  const update = Object.fromEntries(a.map((x) => [x.id, { quotas: { maxDiskQuota: x.apres } }]));
  const r = (await serverStalwartJmap(creds, [['x:Account/set', { accountId, update }, 's']])) as unknown as Array<[string, { updated?: Record<string, unknown>; notUpdated?: Record<string, { description?: string }> }, string]>;
  const res = r[0]?.[1] ?? {};
  const faits = Object.keys(res.updated ?? {}).length;
  const refus = Object.values(res.notUpdated ?? {});
  journal(`${faits} plafond(s) aligné(s)${refus.length ? ` ; ${refus.length} refus : ${refus[0]?.description ?? ''}` : ''}.`);
  await sql`
    INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
    VALUES (gen_random_uuid()::text, ${creds.username}, 'service', 'ecriture', 'plafonds', 'stalwart', ${`${faits} aligné(s)`})
  `;
  return faits;
}
