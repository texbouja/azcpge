import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { naturesDuTemps } from '@/db/schema';
import { comportementsDe, estAjoutee, libelleDeLaNature, type Comportements, type ComportementDePeriode, type NatureDuTemps } from '@/lib/sis/natures';

/**
 * **Les natures du temps, lues en base** (chantier 0.03.10) — gardées une
 * minute : le calcul du temps les lit à chaque classe, la direction les
 * change rarement, et ce qui les change les oublie aussitôt.
 */
type Base = ReturnType<typeof baseSis>;
type Lecteur = Pick<Base, 'select'>;

const GARDE = 60_000;
let gardees: { natures: NatureDuTemps[]; le: number } | null = null;

export async function lesNaturesDuTemps(base: Lecteur): Promise<NatureDuTemps[]> {
  if (gardees && Date.now() - gardees.le < GARDE) return gardees.natures;
  const lignes = await base.select().from(naturesDuTemps).orderBy(asc(naturesDuTemps.rang), asc(naturesDuTemps.libelle));
  const natures = lignes.map((l) => ({
    id: l.id,
    libelle: l.libelle,
    libelleAgenda: l.libelleAgenda,
    regle: l.regle,
    periode: l.periode,
    comportement: l.comportement as ComportementDePeriode,
    intervenant: l.intervenant,
    systeme: l.systeme,
    rang: l.rang
  }));
  gardees = { natures, le: Date.now() };
  return natures;
}

export function oublierLesNatures(): void {
  gardees = null;
}

export async function comportementsEnBase(base: Lecteur): Promise<Comportements> {
  return comportementsDe(await lesNaturesDuTemps(base));
}

/** Le mot d'une nature, pour ce qui se lit hors de l'application — un titre de calendrier. Lit les natures gardées, sinon le mot d'origine. */
export function motDeLaNature(id: string, agenda = false): string {
  return libelleDeLaNature(gardees?.natures, id, agenda);
}

/** Une nature que la direction propose, ici : un *Type* (`regle`) ou une *Nature* de l'Agenda (`periode`). */
export async function estProposee(base: Lecteur, id: string, plan: 'regle' | 'periode'): Promise<boolean> {
  const n = (await lesNaturesDuTemps(base)).find((x) => x.id === id);
  return !!n && n[plan];
}

export class NaturesRefusees extends Error {
  constructor(readonly code: 'libelle_vide' | 'libelle_pris' | 'nature_utilisee' | 'nature_d_origine' | 'trop_de_natures', readonly libelle = '') {
    super(code);
    this.name = 'NaturesRefusees';
  }
}

/** Les natures que porte au moins une règle, une séance ou une période : elles ne s'effacent pas. */
export async function naturesUtilisees(base: Pick<Base, 'execute'>): Promise<Set<string>> {
  const lignes = (await base.execute(
    sql`SELECT type FROM regles_seance UNION SELECT type FROM seances UNION SELECT type FROM periodes`
  )) as unknown as Array<{ type: string }>;
  return new Set(lignes.map((l) => l.type));
}

export interface NatureVoulue {
  id?: string;
  libelle: string;
  libelleAgenda?: string | null;
  regle: boolean;
  periode: boolean;
  comportement: ComportementDePeriode;
  intervenant: boolean;
}

/**
 * **Écrire les natures, comme la direction les veut** : dans l'ordre donné.
 * Une nature du socle ne change que de libellé ; une nature neuve reçoit
 * une clé sans nom ; une nature d'origine ne s'efface pas — elle se décoche ;
 * une nature ajoutée absente s'efface si rien ne la porte, sinon c'est un refus.
 */
export async function ecrireLesNaturesDuTemps(base: Base, voulues: NatureVoulue[], par: string): Promise<void> {
  if (voulues.length > 60) throw new NaturesRefusees('trop_de_natures');
  const vues = new Set<string>();
  for (const v of voulues) {
    const l = v.libelle.trim().toLocaleLowerCase('fr');
    if (!l) throw new NaturesRefusees('libelle_vide');
    if (vues.has(l)) throw new NaturesRefusees('libelle_pris', v.libelle.trim());
    vues.add(l);
  }
  oublierLesNatures();
  const avant = await lesNaturesDuTemps(base);
  const gardees = new Set(voulues.flatMap((v) => (v.id ? [v.id] : [])));
  const absentes = avant.filter((n) => !gardees.has(n.id));
  const dOrigine = absentes.find((n) => !estAjoutee(n.id));
  if (dOrigine) throw new NaturesRefusees('nature_d_origine', dOrigine.libelle);
  const parties = absentes;
  const utilisees = parties.length ? await naturesUtilisees(base) : new Set<string>();
  const portee = parties.find((n) => utilisees.has(n.id));
  if (portee) throw new NaturesRefusees('nature_utilisee', portee.libelle);

  await base.transaction(async (tx) => {
    if (parties.length) await tx.delete(naturesDuTemps).where(inArray(naturesDuTemps.id, parties.map((n) => n.id)));
    for (const [i, v] of voulues.entries()) {
      const libelle = v.libelle.trim().slice(0, 40);
      const libelleAgenda = v.libelleAgenda?.trim().slice(0, 40) || null;
      const connue = v.id ? avant.find((n) => n.id === v.id) : undefined;
      const rang = (i + 1) * 10;
      if (connue?.systeme) {
        await tx.update(naturesDuTemps).set({ libelle, libelleAgenda, rang, modifieePar: par }).where(eq(naturesDuTemps.id, connue.id));
        continue;
      }
      const sens = { regle: v.regle, periode: v.periode, comportement: v.comportement, intervenant: v.regle && v.intervenant };
      if (connue) await tx.update(naturesDuTemps).set({ libelle, libelleAgenda, rang, ...sens, modifieePar: par }).where(eq(naturesDuTemps.id, connue.id));
      else await tx.insert(naturesDuTemps).values({ id: `n-${crypto.randomUUID().slice(0, 8)}`, libelle, libelleAgenda, rang, ...sens, modifieePar: par });
    }
  });
  oublierLesNatures();
}
