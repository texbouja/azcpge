/**
 * **Les fiches d'une classe — tout ce que la base sait de chaque élève,
 * réuni** (chantier 0.11).
 *
 * Rien ici ne calcule à neuf : la grille de notes vient du même calcul que
 * *Moyennes* et le bulletin, les absences du même calcul que l'écran
 * *Absences*. Ce module ne fait que les lire **par élève** plutôt que par
 * classe ou par trimestre, et les réunir sous un même nom.
 *
 * **La carte n'est pas la même pour tous** (§2 du plan). `carteEntiere`
 * distingue les deux : vrai pour qui tient le temps (scolarité, direction,
 * administration), faux pour un professeur — auquel cas `contact` est
 * toujours `null`, jamais une valeur qu'il faudrait cacher côté écran. Ce
 * qui ne doit pas se voir ne se sert pas.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  attributsDefinitions,
  attributsValeurs,
  classes,
  inscriptions,
  personnes,
  presences,
  seances
} from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille } from '@/lib/sis/moyennes';
import { etatDeLAbsence } from '@/lib/sis/absences';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/** Ce que l'identité et les attributs déjà déclarés portent — jamais rendu à un professeur. */
export interface ContactEleve {
  telephone: string | null;
  professionPere: string | null;
  professionMere: string | null;
}

export interface DevoirDeFiche {
  id: string;
  libelle: string;
  jour: string;
  /** `null` : ni note ni fourchette d'harmonisation encore posée. */
  note: number | null;
}

export interface MatiereDeFiche {
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeFiche[];
  /** `null` : rien de noté cette année — ce n'est pas zéro. */
  moyenne: number | null;
}

export interface FicheEleve {
  personneId: string;
  eleve: string;
  email: string;
  /** `null` sur une carte restreinte (professeur) — jamais une valeur tue côté écran. */
  contact: ContactEleve | null;
  matieres: MatiereDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
}

export type ChargementDesFiches =
  | { ok: true; classe: { id: string; nom: string }; carteEntiere: boolean; fiches: FicheEleve[] }
  | { ok: false };

const ATTRIBUTS_DE_CONTACT = ['telephone', 'profession_pere', 'profession_mere'] as const;

export async function chargerLesFichesDeClasse(
  base: Base,
  { classeId, garde }: { classeId: string; garde: Garde }
): Promise<ChargementDesFiches> {
  const [classe] = await base
    .select({ id: classes.id, nom: classes.nom })
    .from(classes)
    .where(eq(classes.id, classeId))
    .limit(1);

  if (!classe) return { ok: false };

  const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

  // **La classe reste la limite** (règle 1, règle 29). Hors portée = introuvable,
  // comme partout ailleurs dans le module : le refus ne dit pas ce qui existe.
  if (!dansLaPortee(portee, classeId)) return { ok: false };

  const configuration = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

  const eleves = await base
    .select({
      personneId: personnes.id,
      nom: personnes.nom,
      prenom: personnes.prenom,
      email: personnes.email
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(eq(inscriptions.classeId, classeId), eq(inscriptions.annee, annee)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));

  if (eleves.length === 0) {
    return { ok: true, classe, carteEntiere: portee.toutes, fiches: [] };
  }

  const idsDesEleves = eleves.map((e) => e.personneId);

  /** Les grilles de la classe, une par matière — même lecture que *Moyennes*. */
  const tableau = await liensDeLEcran(base, 'notes');
  const grilles = (await grillesDesMoyennes(base, { annee, portee, tableau })).filter(
    (g) => g.classeId === classeId
  );

  /** Le bilan d'absences — même lecture que le bulletin (`assemblerBulletins`). */
  const lesAbsences = await base
    .select({ personneId: presences.personneId, etat: presences.etat, fin: seances.fin })
    .from(presences)
    .innerJoin(seances, eq(seances.id, presences.seanceId))
    .where(
      and(eq(presences.presence, 'absent'), eq(seances.annee, annee), eq(seances.classeId, classeId))
    );

  const comptesAbsences = new Map<string, { justifiees: number; nonJustifiees: number }>();

  for (const a of lesAbsences) {
    const compte = comptesAbsences.get(a.personneId) ?? { justifiees: 0, nonJustifiees: 0 };
    const verdict = etatDeLAbsence(
      { etat: a.etat, finDeSeance: a.fin },
      configuration.fuseau,
      configuration.delaiJustificationHeures,
      new Date()
    );

    if (verdict === 'justifiee') compte.justifiees += 1;
    else if (verdict === 'non_justifiee') compte.nonJustifiees += 1;

    comptesAbsences.set(a.personneId, compte);
  }

  /**
   * **Le contact ne se lit que pour qui tient le temps** (§2 du plan). Une
   * requête en moins pour un professeur, et surtout rien à filtrer après
   * coup : ce qui ne doit pas se voir ne se sert pas.
   */
  const contactsParPersonne = new Map<string, ContactEleve>();

  if (portee.toutes) {
    const lignes = await base
      .select({
        personneId: attributsValeurs.personneId,
        nom: attributsDefinitions.nom,
        valeur: attributsValeurs.valeur
      })
      .from(attributsValeurs)
      .innerJoin(attributsDefinitions, eq(attributsDefinitions.id, attributsValeurs.definitionId))
      .where(
        and(
          inArray(attributsValeurs.personneId, idsDesEleves),
          inArray(attributsDefinitions.nom, [...ATTRIBUTS_DE_CONTACT])
        )
      );

    for (const l of lignes) {
      const contact = contactsParPersonne.get(l.personneId) ?? {
        telephone: null,
        professionPere: null,
        professionMere: null
      };

      if (l.nom === 'telephone') contact.telephone = l.valeur;
      else if (l.nom === 'profession_pere') contact.professionPere = l.valeur;
      else if (l.nom === 'profession_mere') contact.professionMere = l.valeur;

      contactsParPersonne.set(l.personneId, contact);
    }
  }

  const fiches: FicheEleve[] = eleves.map((e) => {
    const matieres: MatiereDeFiche[] = grilles.map((g) => {
      const sienne = g.eleves.find((x) => x.personneId === e.personneId);
      const moyenne = moyennesDeLaGrille(g, (d) => Number(d.coefficient)).get(e.personneId);

      return {
        matiereId: g.matiereId,
        matiere: g.matiere,
        devoirs: g.devoirs.map((d) => ({
          id: d.id,
          libelle: d.libelle,
          jour: d.jour,
          note: sienne?.notes[d.id] ?? null
        })),
        moyenne: moyenne?.valeur ?? null
      };
    });

    return {
      personneId: e.personneId,
      eleve: nomAffiche(e.prenom, e.nom),
      email: e.email,
      contact: contactsParPersonne.get(e.personneId) ?? (portee.toutes ? { telephone: null, professionPere: null, professionMere: null } : null),
      matieres,
      absences: comptesAbsences.get(e.personneId) ?? { justifiees: 0, nonJustifiees: 0 }
    };
  });

  return { ok: true, classe, carteEntiere: portee.toutes, fiches };
}
