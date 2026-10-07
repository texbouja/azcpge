/**
 * **Les tâches qu'une personne se pose** (0.29, lot 4) : ce qu'elle a
 * écrit, lu et validé ici — un titre, une note, un jour, une heure.
 */
import { and, asc, eq, gte, isNotNull, isNull, lt, or } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { tachesPersonnelles } from '@/db/schema';
import { bornesDeLaVue, JOURS_DE_RETARD, type Statut, type Vue } from '@/lib/taches-dues/liste';

type Base = ReturnType<typeof baseSis>;

export interface SaisieDeTache {
  titre: string;
  note: string | null;
  jour: string | null;
  heure: string | null;
}

export interface TachePersonnelle extends SaisieDeTache {
  id: string;
  faite: boolean;
}

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Une saisie lisible, ou le champ fautif. Pur. */
export function lireLaSaisie(corps: Record<string, unknown>): { ok: true; saisie: SaisieDeTache } | { ok: false; champ: string } {
  const titre = typeof corps.titre === 'string' ? corps.titre.trim() : '';
  if (!titre || titre.length > 200) return { ok: false, champ: 'titre' };
  const note = typeof corps.note === 'string' && corps.note.trim() ? corps.note : null;
  if (note && note.length > 2000) return { ok: false, champ: 'note' };
  const jour = typeof corps.jour === 'string' && corps.jour ? corps.jour : null;
  if (jour && !JOUR.test(jour)) return { ok: false, champ: 'jour' };
  const heure = typeof corps.heure === 'string' && corps.heure ? corps.heure.slice(0, 5) : null;
  // L'heure ne va pas sans le jour.
  if (heure && (!HEURE.test(heure) || !jour)) return { ok: false, champ: 'heure' };
  return { ok: true, saisie: { titre, note, jour, heure } };
}

const enTache = (l: typeof tachesPersonnelles.$inferSelect): TachePersonnelle => ({
  id: l.id,
  titre: l.titre,
  note: l.note,
  jour: l.jour,
  heure: l.heure ? l.heure.slice(0, 5) : null,
  faite: l.faiteLe !== null
});

/**
 * **Les tâches d'une vue.** Ouvertes : celles de ses jours, celles sans jour,
 * et — si elle contient aujourd'hui — celles d'avant, restées ouvertes.
 * Faites : celles de ses jours, et celles sans jour faites depuis sept jours.
 */
export async function tachesDeLaVue(base: Base, personneId: string, vue: Vue, du: string, aujourdhui: string, maintenant: Date): Promise<TachePersonnelle[]> {
  const { debut, fin } = bornesDeLaVue(vue, du);
  const contientAujourdhui = aujourdhui >= debut && aujourdhui < fin;
  const t = tachesPersonnelles;
  const lignes = await base
    .select()
    .from(t)
    .where(
      and(
        eq(t.personneId, personneId),
        or(
          and(gte(t.jour, debut), lt(t.jour, fin)),
          and(isNull(t.faiteLe), isNull(t.jour)),
          contientAujourdhui ? and(isNull(t.faiteLe), lt(t.jour, debut)) : undefined,
          and(isNotNull(t.faiteLe), isNull(t.jour), gte(t.faiteLe, new Date(maintenant.getTime() - JOURS_DE_RETARD * 86400000)))
        )
      )
    )
    .orderBy(asc(t.jour), asc(t.heure), asc(t.creeLe));
  return lignes.map(enTache);
}

/**
 * **Le statut d'une tâche personnelle** (0.29.1) : cochée, terminée ; sans
 * jour, ouverte ; sinon son jour — et son heure, le jour même — la dit à
 * venir, ouverte ou en retard. `mur` : l'heure murale du centre,
 * `AAAA-MM-JJ HH:MM`. Pur.
 */
export function statutPersonnel(t: Pick<TachePersonnelle, 'faite' | 'jour' | 'heure'>, mur: string): Statut {
  if (t.faite) return 'terminee';
  if (!t.jour) return 'ouverte';
  const aujourdhui = mur.slice(0, 10);
  if (t.jour > aujourdhui) return 'a_venir';
  if (t.jour < aujourdhui) return 'en_retard';
  return t.heure && t.heure <= mur.slice(11, 16) ? 'en_retard' : 'ouverte';
}

export async function poserLaTache(base: Base, personneId: string, s: SaisieDeTache): Promise<TachePersonnelle> {
  const [l] = await base
    .insert(tachesPersonnelles)
    .values({ id: crypto.randomUUID(), personneId, titre: s.titre, note: s.note, jour: s.jour, heure: s.heure })
    .returning();
  return enTache(l);
}

/** Rend la tâche modifiée, ou rien si elle n'est pas à cette personne. */
export async function modifierLaTache(
  base: Base,
  personneId: string,
  id: string,
  s: { saisie?: SaisieDeTache; faite?: boolean },
  maintenant: Date
): Promise<TachePersonnelle | null> {
  const [l] = await base
    .update(tachesPersonnelles)
    .set({ ...(s.saisie ?? {}), ...(s.faite === undefined ? {} : { faiteLe: s.faite ? maintenant : null }), modifieLe: maintenant })
    .where(and(eq(tachesPersonnelles.id, id), eq(tachesPersonnelles.personneId, personneId)))
    .returning();
  return l ? enTache(l) : null;
}

export async function retirerLaTache(base: Base, personneId: string, id: string): Promise<boolean> {
  const lignes = await base
    .delete(tachesPersonnelles)
    .where(and(eq(tachesPersonnelles.id, id), eq(tachesPersonnelles.personneId, personneId)))
    .returning({ id: tachesPersonnelles.id });
  return lignes.length > 0;
}

