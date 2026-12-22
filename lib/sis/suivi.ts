/**
 * **Le suivi d'un élève — ses notes et ses absences** (chantier 0.12).
 *
 * Extrait de `classe-fiches.ts` quand *Ma fiche* en a eu besoin à son tour :
 * l'élève y lit désormais son propre suivi, et la scolarité le lit de lui
 * dans *Classes*. Les deux doivent voir **le même chiffre** — ce qui n'est
 * vrai que s'il n'est calculé qu'une fois.
 *
 * Rien ici n'est neuf : la grille vient du calcul de *Moyennes* et du
 * bulletin (`grillesDesMoyennes`, `moyennesDeLaGrille`), les absences de
 * celui de l'écran *Absences* (`etatDeLAbsence`). Ce module les lit **par
 * classe**, et rend de quoi servir un élève ou trente.
 *
 * **C'est une vue vivante, pas un bulletin** (règles 16 et 20) : elle bouge à
 * chaque note saisie, et aucun conseil ne l'a arrêtée. Le bulletin, lui, se
 * compose après la clôture sur des tuples gelés.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { inscriptions, notesCorrections, presences, seances } from '@/db/schema';
import type { Portee } from '@/lib/sis/portee';
import type { TableauDesLiens } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille, type Grille } from '@/lib/sis/moyennes';
import { etatDeLAbsence } from '@/lib/sis/absences';
import { jourDuCentre } from '@/lib/sis/horloge';
import { collesDesEleves, type MatiereDeColles } from '@/lib/sis/colles-suivi';
import type { RangsDeLEleve } from '@/lib/sis/rangs-des-moyennes';
import { lesDispenses, lesReprises } from '@/lib/sis/dispenses';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { copiesLivrees } from '@/lib/sis/corrections';

type Base = ReturnType<typeof baseSis>;

export interface DevoirDeSuivi {
  id: string;
  libelle: string;
  jour: string;
  /** `null` : ni note saisie, ni fourchette d'harmonisation posée. */
  note: number | null;
  /**
   * **La dernière correction après le rendu** (0.04.4) : le jour du centre,
   * et le motif écrit pour l'élève. Celle de la copie, ou celle de l'épreuve entière.
   */
  correction: { le: string; motif: string } | null;
  /** **Sa copie corrigée** (0.99), livrée et le DS rendu : l'élève l'ouvre depuis sa note. */
  copie?: string | null;
}

export interface MatiereDeSuivi {
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeSuivi[];
  /** `null` : rien de noté — ce n'est pas zéro (règle 5). */
  moyenne: number | null;
  /** Son rang dans la classe et dans le niveau (16 nov. 2026), quand l'appelant l'a lu. */
  rang?: RangsDeLEleve | null;
  /** Dispensé, la moyenne est reprise de cette matière — son nom (0.04.15). */
  reprise?: string;
}

export interface Suivi {
  matieres: MatiereDeSuivi[];
  /**
   * **Les colles, à côté des DS** (0.22, lot 9) — elles n'entrent pas au
   * bulletin (plan § 6) : elles vivent ici, dans leur grille.
   */
  colles: MatiereDeColles[];
  absences: { justifiees: number; nonJustifiees: number };
}

/**
 * **Le suivi de chaque élève d'une classe**, par identifiant de personne.
 *
 * La portée passée est celle de l'appelant : elle décide des devoirs qu'il a
 * le droit de lire (règle 23, le remplaçant). Un élève qui lit sa propre
 * fiche a la sienne, et elle suffit — il est inscrit dans la classe.
 */
export async function suiviDesEleves(
  base: Base,
  {
    classeId,
    annee,
    portee,
    tableau,
    fuseau,
    delaiHeures,
    maintenant,
    rendusSeuls = false
  }: {
    classeId: string;
    annee: string;
    portee: Portee;
    tableau: TableauDesLiens;
    fuseau: string;
    delaiHeures: number;
    maintenant: Date;
    /**
     * **L'élève qui lit sa fiche** (0.04.4) : seules les épreuves rendues,
     * et sa moyenne sur elles seules — une moyenne qui compterait une note
     * non rendue la laisserait deviner.
     */
    rendusSeuls?: boolean;
  }
): Promise<Map<string, Suivi>> {
  const grilles = (await grillesDesMoyennes(base, { annee, portee, tableau, classeIds: [classeId] }))
    .filter((g) => g.classeId === classeId)
    .map((g) => (rendusSeuls ? lesRendus(g) : g));

  const lesCorrections = await correctionsDesDevoirs(base, grilles.flatMap((g) => g.devoirs.map((d) => d.id)), fuseau);

  const lesAbsences = await base
    .select({ personneId: presences.personneId, etat: presences.etat, fin: seances.fin })
    .from(presences)
    .innerJoin(seances, eq(seances.id, presences.seanceId))
    .where(
      and(eq(presences.presence, 'absent'), eq(seances.annee, annee), eq(seances.classeId, classeId))
    );

  const comptes = new Map<string, { justifiees: number; nonJustifiees: number }>();

  for (const a of lesAbsences) {
    const compte = comptes.get(a.personneId) ?? { justifiees: 0, nonJustifiees: 0 };
    const verdict = etatDeLAbsence({ etat: a.etat, finDeSeance: a.fin }, fuseau, delaiHeures, maintenant);

    if (verdict === 'justifiee') compte.justifiees += 1;
    else if (verdict === 'non_justifiee') compte.nonJustifiees += 1;

    comptes.set(a.personneId, compte);
  }

  /** Les moyennes de chaque grille, calculées une fois pour toute la classe. */
  const moyennes = grilles.map((g) => ({
    grille: g,
    parEleve: moyennesDeLaGrille(g, (d) => Number(d.coefficient))
  }));

  const suivis = new Map<string, Suivi>();
  const inscrits = new Set(grilles.flatMap((g) => g.eleves.map((e) => e.personneId)));
  const inscritsDeLaClasse = await base
    .selectDistinct({ personneId: inscriptions.personneId })
    .from(inscriptions)
    .where(and(eq(inscriptions.classeId, classeId), eq(inscriptions.annee, annee)));
  for (const i of inscritsDeLaClasse) inscrits.add(i.personneId);

  /**
   * **Qui tient la classe voit toutes ses colles** — le staff, ses
   * professeurs, l'élève lui-même. Qui n'y arrive que par une cohorte de
   * colle (un colleur, 0.14) n'y lit que les siennes : il interroge ces
   * élèves, il n'en suit pas la scolarité.
   */
  const tientLaClasse = portee.toutes || portee.liens.some((l) => l.classeId === classeId);
  const colles = await collesDesEleves(base, { annee, eleveIds: [...inscrits] });
  const collesLues = (personneId: string): MatiereDeColles[] =>
    (colles.get(personneId) ?? [])
      .map((m) => {
        if (tientLaClasse) return m;
        const siennes = m.colles.filter((c) => c.colleurId === portee.personneId);
        return { ...m, colles: siennes, moyenne: null };
      })
      .filter((m) => m.colles.length > 0);

  // **Ce que reprend une dispense** (0.04.15) : la moyenne d'une autre matière, sur les mêmes épreuves lues.
  const { reprisesDeDispense } = await lireLaConfiguration(base);
  const dispenses = Object.keys(reprisesDeDispense).length ? await lesDispenses(base, annee, [...inscrits]) : new Set<string>();

  // **La copie corrigée ne se montre qu'à l'élève** (0.99) : c'est la vue des seuls rendus.
  const lesCopies = rendusSeuls ? await copiesLivrees(base, grilles.flatMap((g) => g.devoirs.map((d) => d.id)), [...inscrits]) : new Map<string, string>();

  for (const personneId of [...inscrits, ...comptes.keys()]) {
    if (suivis.has(personneId)) continue;

    const matieres: MatiereDeSuivi[] = moyennes.map(({ grille, parEleve }) => {
        const sienne = grille.eleves.find((x) => x.personneId === personneId);

        return {
          matiereId: grille.matiereId,
          matiere: grille.matiere,
          devoirs: grille.devoirs.map((d) => ({
            id: d.id,
            libelle: d.libelle,
            jour: d.jour,
            note: sienne?.notes[d.id] ?? null,
            correction: lesCorrections.get(`${d.id}:${personneId}`) ?? lesCorrections.get(`${d.id}:`) ?? null,
            ...(lesCopies.has(`${d.id}:${personneId}`) ? { copie: lesCopies.get(`${d.id}:${personneId}`) } : {})
          })),
          moyenne: parEleve.get(personneId)?.valeur ?? null
        };
      });
    const parId = new Map(matieres.map((m) => [m.matiereId, m]));
    for (const [dispensee, r] of lesReprises(dispenses, personneId, reprisesDeDispense, (m) => parId.get(m)?.moyenne)) {
      const m = parId.get(dispensee);
      if (m && m.moyenne === null) Object.assign(m, { moyenne: r.moyenne, reprise: parId.get(r.de)?.matiere ?? r.de });
    }

    suivis.set(personneId, {
      matieres,
      colles: collesLues(personneId),
      absences: comptes.get(personneId) ?? { justifiees: 0, nonJustifiees: 0 }
    });
  }

  return suivis;
}

/** La grille réduite aux épreuves que l'élève peut lire. */
export function lesRendus(g: Grille): Grille {
  const lus = new Set(g.devoirs.filter((d) => d.rendu).map((d) => d.id));
  return {
    ...g,
    devoirs: g.devoirs.filter((d) => lus.has(d.id)),
    eleves: g.eleves.map((e) => ({
      ...e,
      notes: Object.fromEntries(Object.entries(e.notes).filter(([id]) => lus.has(id))),
      absents: e.absents?.filter((id) => lus.has(id)),
      dispenses: e.dispenses?.filter((id) => lus.has(id))
    }))
  };
}

/**
 * **La dernière correction de chaque copie et de chaque épreuve**, par
 * `devoir:personne` (`devoir:` pour l'épreuve entière).
 */
async function correctionsDesDevoirs(base: Base, devoirIds: string[], fuseau: string): Promise<Map<string, { le: string; motif: string }>> {
  const parCle = new Map<string, { le: string; motif: string }>();
  if (devoirIds.length === 0) return parCle;
  const lignes = await base
    .select({ devoirId: notesCorrections.devoirId, personneId: notesCorrections.personneId, motif: notesCorrections.motif, le: notesCorrections.le })
    .from(notesCorrections)
    .where(inArray(notesCorrections.devoirId, devoirIds))
    .orderBy(asc(notesCorrections.le));
  for (const l of lignes) parCle.set(`${l.devoirId}:${l.personneId ?? ''}`, { le: jourDuCentre(l.le, fuseau), motif: l.motif });
  return parCle;
}

/** Un suivi vide — pour qui est inscrit sans qu'aucune grille ne le porte encore. */
export const suiviVide = (): Suivi => ({
  matieres: [],
  colles: [],
  absences: { justifiees: 0, nonJustifiees: 0 }
});
