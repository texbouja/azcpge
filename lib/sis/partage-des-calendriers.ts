/**
 * **Les calendriers de classe, aux professeurs de la classe** (chantier
 * 0.03.7, lot 2).
 *
 * Un professeur n'entre pas dans le groupe d'une classe : ce serait recevoir
 * tout ce qui s'y publie (Sadik, 29 oct. : « un prof de math n'a pas besoin
 * de voir tout ce que publie le prof de français, ni en être notifié »). Le
 * calendrier du groupe lui est **partagé en lecture** — le calendrier seul,
 * sans courrier ni avis : ce que faisait `diffuseur@` avant 0.03.
 *
 * Qui : les professeurs affectés à la classe, et les colleurs de ses colles
 * de l'année. Le partage suit les affectations, chaque nuit. Les droits
 * d'écriture de la scolarité (`scripts/partager-les-calendriers.mjs`) se
 * gardent : `shareWith` se pose en entier, et la carte les reprend.
 *
 * Un professeur nouvellement partagé est **abonné** une fois, à son nom :
 * sans cela, le calendrier reste hors de la barre de Calendar (le défaut de
 * `diffuseur@`). Qui se désabonne ensuite le reste.
 */
import { and, eq, gte, inArray, isNotNull, lte } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, personnes, seances } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { comptesDuCentre } from '@/lib/sis/annuaire';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';

const CALENDRIERS = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'] as const;

type Droits = Record<string, boolean>;

/** La lecture seule : voir les événements, rien d'autre. */
const LECTURE: Droits = {
  mayReadFreeBusy: true,
  mayReadItems: true,
  mayWriteAll: false,
  mayWriteOwn: false,
  mayUpdatePrivate: false,
  mayRSVP: false,
  mayShare: false,
  mayDelete: false
};

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Stalwart limite le débit (429) : on reprend, à délai croissant, plutôt que d'échouer. */
async function avecPatience<T>(faire: () => Promise<T>): Promise<T> {
  for (let essai = 0; ; essai++) {
    try {
      return await faire();
    } catch (erreur) {
      if (essai >= 5 || !(erreur instanceof Error && /429/.test(erreur.message))) throw erreur;
      await attendre(2000 * 2 ** essai);
    }
  }
}

const tire = <T>(reponses: Array<[string, unknown, string]>, methode: string) => reponses.find((r) => r[0] === methode)?.[1] as T | undefined;

/** Les adresses des professeurs et des colleurs de chaque classe de l'année. */
async function professeursDesClasses(annee: string): Promise<Array<{ classe: string; groupe: string; adresses: string[] }>> {
  const base = baseSis();
  const { du, au } = bornesDeLAnnee(annee);
  const lesClasses = await base
    .select({ id: classes.id, nom: classes.nom, groupe: classes.adresseGroupe })
    .from(classes)
    .where(and(eq(classes.annee, annee), isNotNull(classes.adresseGroupe)));
  const ids = lesClasses.map((c) => c.id);
  if (!ids.length) return [];
  const affectes = await base
    .selectDistinct({ classe: affectations.classeId, email: personnes.email })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .where(inArray(affectations.classeId, ids));
  const colleurs = await base
    .selectDistinct({ classe: seances.classeId, email: personnes.email })
    .from(seances)
    .innerJoin(personnes, eq(personnes.id, seances.colleurId))
    .where(and(inArray(seances.classeId, ids), eq(seances.type, 'colle'), gte(seances.debut, `${du} 00:00:00`), lte(seances.debut, `${au} 23:59:59`)));
  return lesClasses.map((c) => ({
    classe: c.nom,
    groupe: (c.groupe as string).split('@')[0].toLowerCase(),
    adresses: [...new Set([...affectes, ...colleurs].filter((x) => x.classe === c.id && x.email).map((x) => (x.email as string).trim().toLowerCase()))].sort()
  }));
}

/** Le nom local d'une adresse du centre : ce que l'annuaire appelle `name`. */
const local = (adresse: string) => adresse.split('@')[0];

export async function partagerLesCalendriers({ creds, pourDeVrai, journal, parametres }: ContexteDeTache, annee: string): Promise<number> {
  // `abonner=tous` : réabonne aussi les professeurs déjà partagés — une fois, quand des abonnements ont échoué.
  const tous = parametres?.get('abonner') === 'tous';
  const voulus = await professeursDesClasses(annee);

  // L'annuaire : les comptes, par leur nom local (`boujaida.sadik`, `mp1`).
  const idDe = new Map((await comptesDuCentre(creds)).map((c) => [c.name.toLowerCase(), c.id]));

  let touches = 0;
  for (const v of voulus) {
    const groupe = idDe.get(v.groupe);
    if (!groupe) {
      journal(`${v.classe} — groupe ${v.groupe} absent de l'annuaire`);
      continue;
    }
    const lu = await avecPatience(() => serverStalwartJmap(creds, [['Calendar/get', { accountId: groupe, ids: null, properties: ['id', 'name', 'shareWith'] }, 'c']], CALENDRIERS));
    const calendriers = tire<{ list?: Array<{ id: string; name: string; shareWith?: Record<string, Droits> | null }> }>(lu, 'Calendar/get')?.list ?? [];
    const professeurs = v.adresses.map((a) => ({ adresse: a, id: idDe.get(local(a)) })).filter((p): p is { adresse: string; id: string } => !!p.id);

    for (const cal of calendriers) {
      const deja = cal.shareWith ?? {};
      // L'écriture de la scolarité se garde ; la lecture se recompose d'après les affectations.
      const carte: Record<string, Droits> = Object.fromEntries(Object.entries(deja).filter(([, d]) => d.mayWriteAll || d.mayWriteOwn));
      for (const p of professeurs) if (!carte[p.id]) carte[p.id] = LECTURE;
      const nouveaux = professeurs.filter((p) => !deja[p.id]);
      const retires = Object.keys(deja).filter((id) => !carte[id]);
      if (tous && pourDeVrai) {
        for (const p of professeurs.filter((x) => deja[x.id])) {
          await abonner(p.adresse, groupe, cal.id).catch((e) => journal(`  ${p.adresse} : abonnement refusé (${e instanceof Error ? e.message : 'inconnu'})`));
          await attendre(300);
        }
      }
      if (!nouveaux.length && !retires.length) continue;
      touches++;
      journal(`${v.classe} (${cal.name}) — ${nouveaux.length} professeur(s) à partager, ${retires.length} à retirer`);
      if (!pourDeVrai) continue;
      const pose = await avecPatience(() => serverStalwartJmap(creds, [['Calendar/set', { accountId: groupe, update: { [cal.id]: { shareWith: carte } } }, 's']], CALENDRIERS));
      const refus = tire<{ notUpdated?: Record<string, unknown> }>(pose, 'Calendar/set')?.notUpdated;
      if (refus && Object.keys(refus).length) {
        journal(`  refusé : ${JSON.stringify(refus).slice(0, 200)}`);
        continue;
      }
      for (const p of nouveaux) {
        await abonner(p.adresse, groupe, cal.id).catch((e) => journal(`  ${p.adresse} : abonnement refusé (${e instanceof Error ? e.message : 'inconnu'})`));
        await attendre(300);
      }
    }
  }
  journal(`${touches} calendrier(s) à changer${pourDeVrai ? '' : ' (à blanc)'}`);
  return touches;
}

/** L'abonnement d'un professeur au calendrier partagé, à son nom : il paraît dans sa barre. */
async function abonner(adresse: string, groupe: string, calendrier: string): Promise<void> {
  const { jeton } = await jetonAuNomDe(adresse, 'tache:partage-des-calendriers');
  const siens: StalwartCredentials = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: adresse, hasSessionCookie: false, slot: 0, trusted: true };
  const r = await avecPatience(() => serverStalwartJmap(siens, [['Calendar/set', { accountId: groupe, update: { [calendrier]: { isSubscribed: true, isVisible: true } } }, 's']], CALENDRIERS));
  const refus = tire<{ notUpdated?: Record<string, { type?: string }> }>(r, 'Calendar/set')?.notUpdated;
  if (refus && Object.keys(refus).length) throw new Error(JSON.stringify(refus).slice(0, 160));
}
