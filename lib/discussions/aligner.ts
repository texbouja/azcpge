/**
 * **Les discussions, alignées sur le centre** — une tâche du socle
 * (chantier 0.95, lots 5 et 6), chaque nuit et à la demande.
 *
 * - **Les comptes** : tout compte de l'identité du socle a le sien dans
 *   MAS, lié au socle par son sujet ; un compte fermé (`banned`) y est
 *   verrouillé, ses messages restent. Le rattrapage de ce que l'inscription
 *   n'aurait pas posé.
 * - **Les salons** : un par groupe reconduit (`regles.ts`), créé et tenu au
 *   nom de `sisadmin@` ; on y entre et on en sort avec le groupe.
 *
 * Sans `pourDeVrai`, elle dit ce qu'elle ferait et n'écrit rien — hors le
 * jeton d'une heure qu'elle prend pour lire les salons, révoqué à la fin.
 */
import { baseSis } from '@/db/client';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { aliasDuSalon, ecartDuSalon, localpart, salonsVoulus, type AffectationLue, type InscriptionLue } from './regles';
import { jetonMas, mas, SERVEUR, synapse, type CompteMas } from './matrix';

/** Ce qu'un identifiant Matrix admet (spécification, « user identifiers »). */
const LOCALPART_VALIDE = /^[a-z0-9._=\-/]+$/;
const DOMAINE = `@${SERVEUR}`;

export async function alignerLesDiscussions(ctx: ContexteDeTache): Promise<number> {
  const { sql, pourDeVrai, journal } = ctx;
  const compte = process.env.TACHES_COMPTE?.trim().toLowerCase() ?? '';
  const centre = localpart(compte);
  let gestes = 0;

  const identites = await sql<{ id: string; email: string; name: string; banned: boolean | null; role: string | null }[]>`
    SELECT id, lower(email) AS email, name, banned, role FROM identite."user" WHERE lower(email) LIKE ${'%' + DOMAINE}`;
  const m = mas(await jetonMas());
  const parNom = new Map((await m.comptes()).map((c) => [c.username, c]));

  // — les comptes
  for (const p of identites) {
    const lp = localpart(p.email);
    if (!LOCALPART_VALIDE.test(lp)) {
      journal(`compte ignoré, identifiant impossible : ${p.email}`);
      continue;
    }
    let c: CompteMas | undefined = parNom.get(lp);
    if (!c) {
      journal(`compte à créer : ${lp}`);
      gestes++;
      if (!pourDeVrai) continue;
      c = await m.creer(lp, p.name || p.email, p.email, p.id);
      parNom.set(lp, c);
    }
    if (!!p.banned !== c.locked) {
      journal(`${p.banned ? 'à verrouiller' : 'à déverrouiller'} : ${lp}`);
      gestes++;
      if (pourDeVrai) await (p.banned ? m.verrouiller(c.id) : m.deverrouiller(c.id));
    }
  }

  // — le compte du centre, qui tient les salons
  const lui = parNom.get(centre);
  if (!lui) {
    journal(`${centre} n'a pas encore de compte : les salons attendent.`);
    return gestes;
  }
  if (!lui.admin) {
    journal(`${centre} : administrateur des discussions`);
    gestes++;
    if (pourDeVrai) await m.administrer(lui.id);
    else return gestes;
  }

  // — les salons
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const anneeCourante = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const inscriptions = await sql<InscriptionLue[]>`
    SELECT lower(p.email) AS adresse, c.annee, c.niveau, c.nom AS classe, c.adresse_groupe AS "adresseGroupe"
    FROM inscriptions i JOIN personnes p ON p.id = i.personne_id JOIN classes c ON c.id = i.classe_id`;
  const affectations = await sql<AffectationLue[]>`
    SELECT lower(p.email) AS adresse, a.annee, c.niveau, c.nom AS classe, c.adresse_groupe AS "adresseGroupe", m.nom_court AS "matiereNomCourt", m.nom AS matiere
    FROM affectations a JOIN personnes p ON p.id = a.personne_id JOIN classes c ON c.id = a.classe_id JOIN matieres m ON m.id = a.matiere_id`;
  const direction = identites.filter((p) => (p.role ?? '').split(',').map((r) => r.trim()).includes('superStaff')).map((p) => p.email);
  const salons = salonsVoulus(inscriptions, affectations, direction, anneeCourante);

  const session = await m.session(lui.id, 'Tâche du socle : les salons');
  try {
    const s = synapse(session.jeton);
    const mxid = (lp: string) => `@${lp}:${SERVEUR}`;
    if (pourDeVrai) await s.exempter(mxid(centre));
    for (const [groupe, voulu] of [...salons].sort(([a], [b]) => a.localeCompare(b))) {
      // Seuls ceux qui ont un compte : un compte à créer entrera la nuit suivante.
      const membres = new Set([...voulu.membres].filter((lp) => parNom.has(lp) && !parNom.get(lp)!.locked));
      let salon = await s.salonParAlias(aliasDuSalon(groupe, SERVEUR));
      if (!salon) {
        journal(`salon à créer : ${groupe} (${voulu.nom})`);
        gestes++;
        if (!pourDeVrai) continue;
        salon = await s.creerLeSalon(groupe, voulu.nom);
      }
      const presents = new Set((await s.membres(salon)).filter((x) => x.endsWith(`:${SERVEUR}`)).map((x) => x.slice(1, x.indexOf(':'))));
      const { entrer, sortir } = ecartDuSalon(membres, presents, centre);
      if (entrer.length || sortir.length) journal(`${groupe} : +${entrer.length} −${sortir.length}`);
      gestes += entrer.length + sortir.length;
      if (!pourDeVrai) continue;
      for (const lp of entrer) await s.faireEntrer(salon, mxid(lp));
      for (const lp of sortir) await s.faireSortir(salon, mxid(lp));
    }
  } finally {
    await m.revoquer(session.id).catch(() => undefined);
  }
  return gestes;
}
