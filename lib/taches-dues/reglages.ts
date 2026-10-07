/**
 * **Les échéances de *Mes tâches*** (0.29) : l'appel en retard trente
 * minutes après le début, le cahier à 19 h, le programme ouvert le vendredi
 * à 19 h, les rapports le samedi à 14 h. Heures murales du centre.
 */
import type { Sql } from 'postgres';
import type { Reglages } from '@/lib/taches-dues/liste';

export const REGLAGES: Reglages = {
  delaiAppelMinutes: 30,
  heureCahier: '19:00',
  heureProgramme: '19:00',
  heureRapports: '14:00'
};

/**
 * **La mise en service du centre** (0107) : un jour mural, ou rien.
 * *Mes tâches* ne réclame rien d'antérieur — avant le
 * lancement, les professeurs n'avaient pas d'accès (Sadik, 4 oct.).
 */
export async function miseEnServiceDe(sql: Sql): Promise<string | null> {
  const [l] = await sql`SELECT valeur FROM parametres WHERE cle = 'mise_en_service'`;
  const jour = String(l?.valeur ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour : null;
}

/** La plus tardive de deux bornes murales ; la mise en service se compare à minuit. Pur. */
export function apresLaMiseEnService(borne: string, miseEnService: string | null): string {
  const seuil = miseEnService ? `${miseEnService} 00:00:00` : null;
  return seuil && seuil > borne ? seuil : borne;
}
