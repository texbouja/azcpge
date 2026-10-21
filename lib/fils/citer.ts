/**
 * **Citer dans un fil** (chantier 0.23.1) — qui proposer après `@`, le nom
 * d'une citation, qui aviser. **Seuls ceux qui lisent l'objet** (Sadik,
 * 21 oct.) : chaque route passe sa règle (`lisent`), évaluée pour chaque
 * adresse ; on cherche d'abord par le nom, et la règle n'examine que ces
 * candidats-là, par tranches, cent au plus : jamais l'annuaire entier.
 */
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { personnes } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { clesCitees } from './citations';

type Base = PostgresJsDatabase<typeof schema>;

/** Parmi ces adresses, celles qui lisent l'objet du fil. */
export type Lisent = (adresses: string[]) => Promise<Set<string>>;

/** Une règle par adresse, évaluée pour toutes à la fois. */
export const lisentPar =
  (lit: (adresse: string) => Promise<boolean>): Lisent =>
  async (adresses) => {
    const uniques = [...new Set(adresses.map((a) => a.trim().toLowerCase()))];
    const lus = await Promise.all(uniques.map((a) => lit(a).catch(() => false)));
    return new Set(uniques.filter((_, i) => lus[i]));
  };

export interface Citable {
  cle: string;
  nom: string;
  adresse: string;
}

/** Ce que la liste propose ; combien de candidats la règle examine au plus, et par tranche. */
const PROPOSES = 8;
const EXAMINES = 100;
const TRANCHE = 20;

const replier = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** L'annuaire des personnes réelles, nommées et citables. */
async function annuaire(base: Base): Promise<Citable[]> {
  const lignes = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.demonstration, false));
  return lignes.map((l) => {
    const adresse = l.email.trim().toLowerCase();
    return { adresse, cle: adresse.split('@')[0], nom: nomAffiche(l.prenom, l.nom) };
  });
}

/**
 * **Qui proposer après `@`** — sans rien tapé, ceux qui ont déjà écrit dans
 * le fil (et l'auteur de l'objet) ; sinon, ceux dont un mot du nom ou
 * l'identifiant commence par la frappe. Jamais qui écrit. Les noms d'abord,
 * la règle ensuite, sur cent candidats au plus.
 */
export async function aCiter(base: Base, { frappe, ecrivain, participants, lisent }: { frappe: string; ecrivain: string; participants: string[]; lisent: Lisent }): Promise<Array<{ cle: string; nom: string }>> {
  const tous = await annuaire(base);
  const moi = ecrivain.trim().toLowerCase();
  const f = replier(frappe.trim());
  const voulus = f
    ? tous.filter((p) => [...replier(p.nom).split(/[\s-]+/), p.cle, ...p.cle.split(/[._-]/)].some((mot) => mot.startsWith(f)))
    : participants.map((a) => tous.find((p) => p.adresse === a.trim().toLowerCase())).filter((p): p is Citable => !!p);
  const candidats = [...new Map(voulus.filter((p) => p.adresse !== moi).map((p) => [p.adresse, p])).values()];
  // Par tranches : un lecteur peut venir loin dans l'ordre des noms, mais la
  // règle ne s'évalue pas pour l'annuaire entier à chaque lettre.
  const retenus: Citable[] = [];
  for (let i = 0; i < Math.min(candidats.length, EXAMINES) && retenus.length < PROPOSES; i += TRANCHE) {
    const tranche = candidats.slice(i, i + TRANCHE);
    const lisant = await lisent(tranche.map((p) => p.adresse));
    retenus.push(...tranche.filter((p) => lisant.has(p.adresse)));
  }
  return retenus.slice(0, PROPOSES).map(({ cle, nom }) => ({ cle, nom }));
}

/** Les personnes que ces textes citent, et qui lisent l'objet. */
async function citees(base: Base, textes: string[], lisent: Lisent): Promise<Citable[]> {
  const cles = new Set(textes.flatMap(clesCitees));
  if (!cles.size) return [];
  const connues = (await annuaire(base)).filter((p) => cles.has(p.cle));
  const lisant = await lisent(connues.map((p) => p.adresse));
  return connues.filter((p) => lisant.has(p.adresse));
}

/** Le nom de chaque citation qu'on peut nommer : une citation d'une personne qui ne lit pas reste du texte. */
export async function nomsDesCitations(base: Base, textes: string[], lisent: Lisent): Promise<Record<string, string>> {
  return Object.fromEntries((await citees(base, textes, lisent)).map((p) => [p.cle, p.nom]));
}

/** Les adresses citées par un message, à aviser. */
export async function adressesCitees(base: Base, texte: string, lisent: Lisent): Promise<string[]> {
  return (await citees(base, [texte], lisent)).map((p) => p.adresse);
}
