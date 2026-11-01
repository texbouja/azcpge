/**
 * **L'emploi du temps d'un professeur** (chantier 0.03.8, lot 4) — chez
 * `diffuseur@`, partagé à lui seul, en deux calendriers :
 *
 * - « Cours — Prénom NOM » : ce qu'il tient ou remplace — cours,
 *   préparations, TP, TIPE, DS de ses matières ;
 * - « Colles — Prénom NOM » : ses colles et ses simulations, toutes classes
 *   (Sadik, 29 oct. : « un prof peut coller dans d'autres classes que la
 *   sienne »).
 *
 * Les deux mêlent les classes : le titre la porte (« Mathématiques · MP2 »).
 * Ce sont les séances de *Ma semaine*, par la même source.
 */
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, personnes, seances } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { bornesDeLAnnee, titreDeSeance } from '@/lib/sis/calendrier';
import { comptesDuCentre } from '@/lib/sis/annuaire';
import { collesDuProfesseur, coursDuProfesseur, seancesDuProfesseur, type SeanceDeCible } from '@/lib/sis/seances-des-cibles';
import { leDiffuseur, publier } from '@/lib/sis/diffuseur';
import { aPousser } from '@/lib/sis/correctifs';
import { lesNaturesDuTemps } from '@/lib/sis/natures-en-base';

/** Le titre chez le professeur : ce qui a lieu, et dans quelle classe ; ses colles sans son propre nom. */
const titreChezLui = (s: SeanceDeCible) => {
  const quoi = titreDeSeance(aPousser({ ...s, colleur: null }));
  return s.classe ? `${quoi} · ${s.classe}` : quoi;
};

export async function publierLesEmploisDuTemps({ creds, pourDeVrai, journal, parametres }: ContexteDeTache, annee: string, classeIds?: string[]): Promise<number> {
  const base = baseSis();
  // Les libellés des natures (0.03.10), que les titres disent.
  await lesNaturesDuTemps(base);
  if (classeIds && !classeIds.length) return 0;
  const { du, au } = bornesDeLAnnee(annee);
  const seul = parametres?.get('adresse')?.toLowerCase() ?? null;

  // Qui enseigne ou colle cette année : ses affectations, ses colles, ses remplacements.
  // `classeIds` : un geste qui ne touche que ces classes ne republie que leurs professeurs.
  const affectes = await base
    .selectDistinct({ id: affectations.personneId })
    .from(affectations)
    .where(and(eq(affectations.annee, annee), classeIds ? inArray(affectations.classeId, classeIds) : undefined));
  const colleurs = await base
    .selectDistinct({ id: seances.colleurId })
    .from(seances)
    .where(and(eq(seances.annee, annee), isNotNull(seances.colleurId), classeIds ? inArray(seances.classeId, classeIds) : undefined));
  const remplacants = await base
    .selectDistinct({ id: seances.remplacantId })
    .from(seances)
    .where(and(eq(seances.annee, annee), isNotNull(seances.remplacantId), classeIds ? inArray(seances.classeId, classeIds) : undefined));
  const ids = [...new Set([...affectes, ...colleurs, ...remplacants].map((x) => x.id).filter((x): x is string => !!x))];
  const gens = (ids.length ? await base.select({ id: personnes.id, email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, ids)) : [])
    .filter((p) => p.email && (!seul || p.email.toLowerCase() === seul))
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`));

  const idDe = new Map((await comptesDuCentre(creds)).map((c) => [c.name.toLowerCase(), c.id]));
  const diffuseur = pourDeVrai ? await leDiffuseur() : null;

  let faits = 0;
  for (const p of gens) {
    const adresse = (p.email as string).toLowerCase();
    const compte = idDe.get(adresse.split('@')[0]);
    const lues = await seancesDuProfesseur(base, p.id, du, au, annee);
    const cours = coursDuProfesseur(lues, p.id);
    const colles = collesDuProfesseur(lues, p.id);
    const qui = `${p.prenom} ${p.nom}`;
    if (!compte) {
      journal(`${qui} — sans compte dans l'annuaire`);
      continue;
    }
    if (!diffuseur) {
      journal(`${qui} — ${cours.length} séance(s), ${colles.length} colle(s)`);
      continue;
    }
    const lignes: string[] = [];
    for (const [cle, nom, liste] of [
      [`azcpge:cours:${p.id}`, `Cours — ${qui}`, cours],
      [`azcpge:colles:${p.id}`, `Colles — ${qui}`, colles]
    ] as const) {
      if (!liste.length && !diffuseur.calendriers.has(cle)) continue;
      const r = await publier(diffuseur, { cle, nom, lecteurs: [compte], seances: liste.map((s) => aPousser(s, titreChezLui(s))), du, au });
      lignes.push(`${nom.split(' — ')[0]}${r.cree ? ' (créé)' : ''} ${r.posees}/${r.corrigees}/${r.retirees}`);
    }
    faits++;
    journal(`${qui} — ${lignes.join(' ; ')}`);
  }
  journal(`${gens.length} personne(s)${pourDeVrai ? '' : ' (à blanc)'}`);
  return faits;
}
