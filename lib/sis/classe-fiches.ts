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
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  attributsValeurs,
  classes,
  inscriptions,
  personnes
} from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { suiviDesEleves, suiviVide } from '@/lib/sis/suivi';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { nomAffiche } from '@/lib/sis/noms';
import { definitions, pourNature } from '@/lib/sis/attributs';
import { statutAffiche } from '@/lib/sis/cursus';
import { groupeDeColleDeLInscription } from '@/lib/sis/groupes-de-colle';
import { cohortesDuCompte, elevesParCohorte, lireLeTableauDesCohortes } from '@/lib/sis/cohortes-portee';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';
import { elevesEncadresPar } from '@/lib/sis/tipe-en-base';
import { sectionsTipe, type SectionTipe } from '@/lib/sis/tipe-suivi';
import { baremes, baremesLignes } from '@/db/schema';
import { filiereDuNiveau } from '@/lib/sis/conseil';
import { lireLesRangs } from '@/lib/sis/rangs-en-base';
import { quizDesEleves, type QuizDeFiche } from '@/lib/formulaires/notes-des-quiz';
import { dansLesReleves, porteeDesReleves } from '@/lib/sis/portee-des-releves';
import type { RangsDeLEleve } from '@/lib/sis/rangs-des-moyennes';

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
  /** Son statut : `1/2`, `3/2`, `5/2`, `7/2`. Vide si personne ne l'a renseigné. */
  statut: string | null;
  /** Sa classe, telle que le centre la nomme. */
  classe: string | null;
  groupeTp: string | null;
  groupeColle: string | null;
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
  /** Son rang dans la classe et dans le niveau, sur l'année ; `null` sans moyenne. */
  rang?: RangsDeLEleve | null;
  /** Dispensé : la moyenne est reprise de cette matière (0.04.15). */
  reprise?: string;
}

export interface FicheEleve {
  personneId: string;
  eleve: string;
  email: string;
  /** `null` sur une carte restreinte (professeur) — jamais une valeur tue côté écran. */
  detail: DetailEleve | null;
  matieres: MatiereDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
  /** Le TIPE de l'élève (0.90) : à tout lecteur de la fiche, sans les pièces. */
  tipe: SectionTipe | null;
  /** Les rangs de sa moyenne de toutes les matières, par grille de coefficients (`''` : sans). */
  rangs: Record<string, RangsDeLEleve>;
  /** Ses quiz (0.68) : à part, ni moyenne ni bulletin. */
  quiz: QuizDeFiche[];
}

/** Une grille de coefficients de la filière (*Paramètres › Coefficients*), qui peut pondérer la moyenne indicative des cartes (0.04.5). */
export interface GrilleDeCoefficients {
  id: string;
  libelle: string;
  parDefaut: boolean;
  coefficients: Record<string, number>;
}

export type ChargementDesFiches =
  | { ok: true; classe: { id: string; nom: string }; niveau: string; carteEntiere: boolean; fiches: FicheEleve[]; filiere: string | null; grilles: GrilleDeCoefficients[] }
  | { ok: false };

/** **Les grilles de coefficients de la filière d'un niveau** (0.04.5) : la grille par défaut en tête. */
export async function grillesDuNiveau(base: Base, niveau: string): Promise<{ filiere: string | null; grilles: GrilleDeCoefficients[] }> {
  const filiere = filiereDuNiveau(niveau);
  if (!filiere) return { filiere: null, grilles: [] };
  const lues = await base
    .select({ id: baremes.id, libelle: baremes.libelle, parDefaut: baremes.parDefaut })
    .from(baremes)
    .where(eq(baremes.filiere, filiere))
    .orderBy(desc(baremes.parDefaut), asc(baremes.libelle));
  const lignes = lues.length
    ? await base.select({ baremeId: baremesLignes.baremeId, matiereId: baremesLignes.matiereId, coefficient: baremesLignes.coefficient }).from(baremesLignes).where(inArray(baremesLignes.baremeId, lues.map((g) => g.id)))
    : [];
  return {
    filiere,
    grilles: lues.map((g) => ({ ...g, coefficients: Object.fromEntries(lignes.filter((l) => l.baremeId === g.id).map((l) => [l.matiereId, Number(l.coefficient)])) }))
  };
}

export async function chargerLesFichesDeClasse(
  base: Base,
  { classeId, garde }: { classeId: string; garde: Garde }
): Promise<ChargementDesFiches> {
  const [lue] = await base
    .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(classes)
    .where(eq(classes.id, classeId))
    .limit(1);

  if (!lue) return { ok: false };
  const classe = { id: lue.id, nom: lue.nom };
  const { filiere, grilles } = await grillesDuNiveau(base, lue.niveau);

  const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

  const configuration = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

  // **La classe reste la limite** (règle 1, règle 29). Hors portée = introuvable,
  // comme partout ailleurs dans le module : le refus ne dit pas ce qui existe.
  // **Sauf ce qu'une cohorte ouvre** (0.14, lot 3) : un colleur voit les
  // élèves de ses groupes, et eux seuls.
  let parCohorte: Set<string> | null = null;
  // La portée des relevés (0.04.10) : une classe où l'on intervient — cours,
  // colles, simulations — s'ouvre entière ; un colleur sans classe n'y lit que
  // ses matières.
  const releve = portee.toutes ? undefined : dansLesReleves(await porteeDesReleves(base, garde.adresse, false, annee), classeId);
  const parReleve = !!releve && !dansLaPortee(portee, classeId);
  if (!dansLaPortee(portee, classeId) && !releve) {
    const [tenues, tableauCohortes] = await Promise.all([
      cohortesDuCompte(base, garde.adresse, annee),
      lireLeTableauDesCohortes(base, 'classes')
    ]);
    // Et ceux qu'on encadre au TIPE, même hors de ses classes (0.90).
    const encadres = (await elevesEncadresPar(base, garde.adresse, annee)).get(classeId) ?? [];
    parCohorte = new Set([...(elevesParCohorte(tableauCohortes, tenues, classeId, 'classes', 'consulter') ?? []), ...encadres]);
    if (!parCohorte.size) return { ok: false };
  }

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
      statutEleve: inscriptions.statutEleve,
      anneeDeCycle: inscriptions.anneeDeCycle,
      groupeTp: groupeDeLInscription('tp'),
      groupeColle: groupeDeColleDeLInscription()
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(
      and(
        eq(inscriptions.classeId, classeId),
        eq(inscriptions.annee, annee),
        parCohorte ? inArray(inscriptions.personneId, [...parCohorte]) : undefined
      )
    )
    .orderBy(asc(personnes.nom), asc(personnes.prenom));

  if (eleves.length === 0) {
    return { ok: true, classe, niveau: lue.niveau, carteEntiere: portee.toutes, fiches: [], filiere, grilles };
  }

  const idsDesEleves = eleves.map((e) => e.personneId);

  /**
   * **Le suivi vient d'un seul endroit** (`lib/sis/suivi.ts`) : *Ma fiche*
   * le lit aussi depuis le chantier 0.12, et l'élève comme la scolarité
   * doivent voir le même chiffre.
   */
  const tableau = await liensDeLEcran(base, 'notes');
  const suivis = await suiviDesEleves(base, {
    classeId,
    annee,
    // Une classe ouverte par les colles se lit entière, comme une classe tenue.
    portee: parReleve ? { ...portee, toutes: true } : portee,
    tableau,
    fuseau: configuration.fuseau,
    delaiHeures: configuration.delaiJustificationHeures,
    maintenant: new Date()
  });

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

  // Les rangs (16 nov. 2026) : par matière, et de la moyenne de la carte sous chaque grille offerte.
  const rangs = await lireLesRangs(base, { annee, portee, tableau, ponderations: [{ id: '', coefficients: null }, ...grilles], niveau: lue.niveau });

  const lesQuiz = await quizDesEleves(base, { annee, eleveIds: idsDesEleves, pourLEleve: false }, new Date());

  const tipes = await sectionsTipe(
    base,
    annee,
    classeId,
    idsDesEleves,
    heureMuraleDuCentre(new Date(), configuration.fuseau).replace('T', ' ')
  );

  const fiches: FicheEleve[] = eleves.map((e) => {
    const suivi = suivis.get(e.personneId) ?? suiviVide();

    return {
      personneId: e.personneId,
      eleve: nomAffiche(e.prenom, e.nom),
      email: e.email,
      detail: portee.toutes
        ? {
            mailSecondaire: e.mailSecondaire,
            champs: champsParPersonne.get(e.personneId) ?? [],
            statut: statutAffiche(e.anneeDeCycle, e.statutEleve),
            classe: classe.nom,
            groupeTp: e.groupeTp,
            groupeColle: e.groupeColle,
            entreeLe: e.entreeLe ? e.entreeLe.toISOString().slice(0, 10) : null
          }
        : null,
      matieres: suivi.matieres
        .filter((m) => !releve?.matieres || releve.matieres.includes(m.matiereId))
        .map((m) => ({ ...m, rang: m.moyenne === null ? null : rangs.dansLaMatiere(classeId, m.matiereId, e.personneId) })),
      absences: suivi.absences,
      tipe: tipes.get(e.personneId) ?? null,
      // Le rang global pèse toutes les matières : pas pour qui n'en lit que les siennes.
      rangs: releve?.matieres ? {} : rangs.globaux(e.personneId),
      // Un colleur sans classe n'en lit que ses matières.
      quiz: (lesQuiz.get(e.personneId) ?? []).filter((q) => !releve?.matieres || (q.matiereId !== null && releve.matieres.includes(q.matiereId)))
    };
  });

  return { ok: true, classe, niveau: lue.niveau, carteEntiere: portee.toutes, fiches, filiere, grilles };
}
