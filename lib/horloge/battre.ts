/**
 * **Un battement de l'horloge** (chantier 0.10.6) — appelé par le métronome
 * (`/api/taches/horloge`) : fait passer, dans l'ordre de l'agenda, chaque
 * tâche échue, et garde son passage.
 *
 * - **Un seul battement à la fois** : un verrou d'avis ; un battement qui le
 *   trouve pris ne fait rien.
 * - **Un échec ne retient pas les autres** ; il se garde comme un passage,
 *   et le battement finit en erreur — c'est ce qui sonne sur le téléphone.
 * - **À blanc**, les tâches disent ce qu'elles feraient, et aucun passage
 *   ne s'écrit.
 */
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { AGENDA, type TacheDeLHorloge } from '@/lib/horloge/agenda';
import { estEchue } from '@/lib/horloge/echeance';

const VERROU = 'azcpge-horloge';

export async function battre(ctx: ContexteDeTache, agenda: TacheDeLHorloge[] = AGENDA): Promise<number> {
  const { sql, pourDeVrai, journal } = ctx;
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur as string | undefined;
  if (!fuseau) throw new Error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
  const mural = (d: Date) => heureMuraleDuCentre(d, fuseau).replace('T', ' ');

  const [{ pris }] = await sql`SELECT pg_try_advisory_lock(hashtext(${VERROU})) AS pris`;
  if (!pris) {
    journal('Un battement est en cours : rien.');
    return 0;
  }
  try {
    const passages = await sql`SELECT tache, passe_le FROM horloge_passages`;
    const dernier = new Map(passages.map((p) => [p.tache as string, mural(p.passe_le as Date)]));
    let partis = 0;
    const echecs: string[] = [];
    for (const t of agenda) {
      const maintenant = new Date();
      if (!estEchue(t.chaqueJour, dernier.get(t.nom) ?? null, mural(maintenant))) continue;
      journal(`→ ${t.nom} (chaque jour à ${t.chaqueJour})`);
      let detail: string | null = null;
      try {
        partis += await t.executer(ctx);
      } catch (erreur) {
        detail = erreur instanceof Error ? erreur.message : String(erreur);
        echecs.push(t.nom);
        journal(`✗ ${t.nom} : ${detail}`);
      }
      if (pourDeVrai) {
        await sql`
          INSERT INTO horloge_passages (tache, passe_le, issue, detail)
          VALUES (${t.nom}, ${maintenant}, ${detail === null ? 'ok' : 'echec'}, ${detail})
          ON CONFLICT (tache) DO UPDATE SET passe_le = EXCLUDED.passe_le, issue = EXCLUDED.issue, detail = EXCLUDED.detail
        `;
      }
    }
    if (echecs.length) throw new Error(`en échec : ${echecs.join(', ')}`);
    return partis;
  } finally {
    await sql`SELECT pg_advisory_unlock(hashtext(${VERROU}))`;
  }
}
