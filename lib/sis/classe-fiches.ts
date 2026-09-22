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
 * administration), faux pour un professeur — auquel cas `detail` est
 * toujours `null`, jamais une valeur qu'il faudrait cacher côté écran. Ce
 * qui ne doit pas se voir ne se sert pas.
 *
 * **Tout ce qu'*Inscriptions* détient sur une personne se retrouve ici** —
 * y compris les champs que sa grille ne montre pas et qui ne s'éditent que
 * dans la fiche d'un inscrit. La liste se lit dans `attributs_definitions`,
 * par la portée du champ : c'est la seule façon qu'un champ déclaré demain
 * n'attende pas un déploiement pour apparaître.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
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
import { definitions, pourNature } from '@/lib/sis/attributs';

type Base = ReturnType<typeof baseSis>;

/**
 * **Un champ du centre, tel qu'il est déclaré** — et sa valeur, si elle existe.
 *
 * La liste n'est pas écrite ici : elle vient de `attributs_definitions`, par
 * la portée du champ (`pourNature`), exactement comme le formulaire
 * d'édition d'un inscrit la construit. Un centre qui déclare un champ de plus
 * le voit apparaître sur la fiche sans qu'on redéploie — et surtout, aucun
 * champ déjà éditable ne peut rester invisible ici, ce qui était le défaut de
 * la première version : trois champs choisis à la main sur les sept posés.
 *
 * **Les champs vides sont rendus quand même**, avec `valeur: null` : la fiche
 * sert autant à voir ce qui manque qu'à lire ce qui est là.
 */
export interface ChampDeFiche {
  id: string;
  libelle: string;
  /** `texte` | `nombre` | `date` — l'écran s'en sert pour présenter, pas pour valider. */
  type: string;
  valeur: string | null;
}

/**
 * **Ce qui n'est pas rendu à un professeur** (§2 du plan 0.11) : les champs
 * du centre — téléphone, adresse, professions des parents, moyenne du bac —
 * et le second courriel. Ce qu'un professeur garde : l'identité, l'adresse du
 * centre, et le suivi.
 */
export interface DetailEleve {
  /** Le courriel personnel, canal d'invitation — distinct de l'adresse du centre. */
  mailSecondaire: string | null;
  /** Tous les champs déclarés pour cette nature, renseignés ou non. */
  champs: ChampDeFiche[];
  /** Où il en est de son cursus : `3/2`, `5/2`… Vide en première année. */
  statutCursus: string | null;
  anneeDeCycle: number | null;
  groupeTp: string | null;
  /** `jamaisInvitee` | `invitee` | … — le compte existe-t-il, et depuis quand. */
  etatInvitation: string;
  entreeLe: string | null;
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
  detail: DetailEleve | null;
  matieres: MatiereDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
}

export type ChargementDesFiches =
  | { ok: true; classe: { id: string; nom: string }; carteEntiere: boolean; fiches: FicheEleve[] }
  | { ok: false };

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
      email: personnes.email,
      mailSecondaire: personnes.mailSecondaire,
      statut: personnes.statut,
      etatInvitation: personnes.etatInvitation,
      entreeLe: personnes.entreeLe,
      statutCursus: inscriptions.statutCursus,
      anneeDeCycle: inscriptions.anneeDeCycle,
      groupeTp: inscriptions.groupeTp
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
   * **Le détail ne se lit que pour qui tient le temps** (§2 du plan). Deux
   * requêtes en moins pour un professeur, et surtout rien à filtrer après
   * coup : ce qui ne doit pas se voir ne se sert pas.
   *
   * **Les champs viennent de leur déclaration, jamais d'une liste écrite
   * ici.** `pourNature` est la même règle que le formulaire d'édition d'un
   * inscrit : ce qu'on peut y poser se lit donc forcément ici. La première
   * version en choisissait trois sur les sept posés — un champ éditable
   * restait invisible, ce qui est exactement ce que la fiche doit empêcher.
   */
  const champsParPersonne = new Map<string, ChampDeFiche[]>();

  if (portee.toutes) {
    const declarations = pourNature(await definitions(), 'eleve');

    const valeurs = declarations.length
      ? await base
          .select({
            personneId: attributsValeurs.personneId,
            definitionId: attributsValeurs.definitionId,
            valeur: attributsValeurs.valeur
          })
          .from(attributsValeurs)
          .where(
            and(
              inArray(attributsValeurs.personneId, idsDesEleves),
              inArray(
                attributsValeurs.definitionId,
                declarations.map((d) => d.id)
              )
            )
          )
      : [];

    const parCle = new Map(valeurs.map((v) => [`${v.personneId}\u0000${v.definitionId}`, v.valeur]));

    for (const id of idsDesEleves) {
      champsParPersonne.set(
        id,
        declarations.map((d) => ({
          id: d.id,
          libelle: d.libelle,
          type: d.type,
          valeur: parCle.get(`${id}\u0000${d.id}`) ?? null
        }))
      );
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
      detail: portee.toutes
        ? {
            mailSecondaire: e.mailSecondaire,
            champs: champsParPersonne.get(e.personneId) ?? [],
            statutCursus: e.statutCursus,
            anneeDeCycle: e.anneeDeCycle,
            groupeTp: e.groupeTp,
            etatInvitation: e.etatInvitation,
            entreeLe: e.entreeLe ? e.entreeLe.toISOString().slice(0, 10) : null
          }
        : null,
      matieres,
      absences: comptesAbsences.get(e.personneId) ?? { justifiees: 0, nonJustifiees: 0 }
    };
  });

  return { ok: true, classe, carteEntiere: portee.toutes, fiches };
}
