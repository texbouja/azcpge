/**
 * **Les correctifs** (chantier 0.03.8, lot 3) — un calendrier par groupe,
 * chez `diffuseur@` : les colles d'un groupe de colle, les TP d'un groupe,
 * la simulation d'un élève. Ce qui bouge vit là ; la base, le calendrier de
 * la classe, ne porte que ce qui vaut pour toute la classe.
 *
 * Lecteurs : les élèves du groupe, et la scolarité et la direction, qui
 * voient tout (Sadik, 29 oct. : « pour les colles ils voient les créneaux,
 * horaires et profs »).
 */
import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, cohortesMembres, cohortesSeries, personnes, seances } from '@/db/schema';
import { user } from '@/db/schema/identite';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { bornesDeLAnnee, type SeanceAPousser } from '@/lib/sis/calendrier';
import { comptesDuCentre } from '@/lib/sis/annuaire';
import { seancesDuGroupe, type SeanceDeCible } from '@/lib/sis/seances-des-cibles';
import { leDiffuseur, publier } from '@/lib/sis/diffuseur';

/** Une séance de la source, telle que le calendrier la pousse. */
export const aPousser = (s: SeanceDeCible, titre?: string): SeanceAPousser => ({
  id: s.id,
  type: s.type,
  debut: s.debut,
  fin: s.fin,
  salle: s.salle,
  groupe: s.groupe,
  matiere: s.matiere,
  libellePeriode: s.libellePeriode,
  colleur: s.colleur,
  ...(titre ? { titre } : {})
});

/** Le nom d'un correctif : « Colles — MP1 G7 », « TP — MP1 G1 », « Simulations — Prénom NOM ». */
export function nomDuCorrectif(g: { nom: string; nature: string | null; libelle: string | null; classe: string | null }): string {
  if (g.nature === 'simulation') return `Simulations — ${g.nom}`;
  if (g.libelle && g.libelle !== g.nom) return `${g.libelle} ${g.nom}`;
  if (g.libelle) return g.nom;
  return [g.classe, g.nom].filter(Boolean).join(' ');
}

/** Les adresses de la scolarité et de la direction : elles lisent tous les correctifs. */
async function adressesDeLaScolarite(): Promise<string[]> {
  const lignes = await baseSis()
    .select({ email: user.email })
    .from(user)
    .where(or(sql`${user.role} ~ '(^|,)(staff|superStaff)(,|$)'`));
  return lignes.map((l) => l.email.toLowerCase());
}

export async function publierLesCorrectifs({ creds, pourDeVrai, journal, parametres }: ContexteDeTache, annee: string, classeIds?: string[]): Promise<number> {
  const base = baseSis();
  const { du, au } = bornesDeLAnnee(annee);
  const seuleClasse = parametres?.get('classe') ?? null;
  if (classeIds && !classeIds.length) return 0;

  const groupes = await base
    .selectDistinct({ id: cohortes.id, nom: cohortes.nom, nature: cohortesSeries.nature, libelle: cohortesSeries.libelle, classe: classes.nom })
    .from(seances)
    .innerJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .leftJoin(classes, eq(classes.id, seances.classeId))
    .where(and(eq(seances.annee, annee), isNotNull(seances.cohorteId), seuleClasse ? eq(classes.nom, seuleClasse) : undefined, classeIds ? inArray(seances.classeId, classeIds) : undefined));
  if (!groupes.length) {
    journal('aucun groupe');
    return 0;
  }
  // Une activité couvre plusieurs classes (0.20.10) : un calendrier par groupe, non par classe.
  const vus = new Set<string>();
  for (let i = groupes.length - 1; i >= 0; i--) if (vus.has(groupes[i].id)) groupes.splice(i, 1); else vus.add(groupes[i].id);

  const membres = await base
    .select({ cohorte: cohortesMembres.cohorteId, email: personnes.email })
    .from(cohortesMembres)
    .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
    .where(inArray(cohortesMembres.cohorteId, groupes.map((g) => g.id)));
  const scolarite = await adressesDeLaScolarite();

  // L'annuaire, par le compte des tâches : diffuseur@ n'en lit rien.
  const idDe = new Map((await comptesDuCentre(creds)).map((c) => [c.name.toLowerCase(), c.id]));
  const idsDe = (adresses: string[]) => [...new Set(adresses.map((a) => idDe.get(a.split('@')[0].toLowerCase())).filter((x): x is string => !!x))];

  const diffuseur = pourDeVrai ? await leDiffuseur() : null;
  let faits = 0;
  let refuses = 0;
  for (const g of groupes.sort((a, b) => nomDuCorrectif(a).localeCompare(nomDuCorrectif(b)))) {
    const nom = nomDuCorrectif(g);
    const eleves = membres.filter((m) => m.cohorte === g.id && m.email).map((m) => (m.email as string).toLowerCase());
    const lecteurs = idsDe([...eleves, ...scolarite]);
    const lues = await seancesDuGroupe(base, g.id, du, au);
    if (!diffuseur) {
      journal(`${nom} — ${eleves.length} élève(s), ${lues.length} séance(s)`);
      continue;
    }
    // Un groupe refusé (15 nov. 2026 : plus de lecteurs que `Sharing.maxShares`) se dit, et n'arrête pas les autres.
    try {
      const r = await publier(diffuseur, { cle: `azcpge:groupe:${g.id}`, nom, lecteurs, seances: lues.map((s) => aPousser(s)), du, au });
      faits++;
      journal(`${nom}${r.cree ? ' (créé)' : ''} — ${eleves.length} élève(s) : ${r.posees} posée(s), ${r.corrigees} corrigée(s), ${r.retirees} retirée(s)`);
    } catch (e) {
      refuses++;
      journal(`✗ ${nom} — ${lecteurs.length} lecteur(s) : ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
    }
  }
  journal(`${groupes.length} groupe(s)${pourDeVrai ? '' : ' (à blanc)'}${refuses ? `, ${refuses} refusé(s)` : ''}`);
  return faits;
}
