import { and, asc, eq, gte, lt } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { classes, cohortes, cohortesMembres, collesCreneaux, collesLignes, collesPlanches, colloscopes, matieres, personnes, seances } from '@/db/schema';
import { lundiDe } from '@/lib/sis/colles-dates';
import { anneeScolaire } from '@/lib/sis/horloge';
import { creneauAffiche, type EnteteDePlanche } from '@/lib/sis/planche';
import { jourDecale } from '@/lib/sis/recurrence';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La planche de colle** (chantier 0.22, lot 6) — une par créneau et par
 * semaine, écrite par le colleur du créneau, et lui seul.
 *
 * Trois modes, au choix par planche (plan § 5) : un **fichier** déposé (PDF,
 * image), rangé dans le dossier du colleur ; le **texte riche** (le JSON de
 * l'éditeur, tel qu'écrit) ; le **Markdown** (tel qu'écrit). Rien de
 * présenté n'est stocké : la composition se fait à la demande (lot 6, étape 4).
 */
export const MODES = ['fichier', 'riche', 'markdown'] as const;
export type ModeDePlanche = (typeof MODES)[number];

/** 200 Ko d'énoncés tapés : large pour une planche, borné pour la base. */
const SOURCE_MAX = 200_000;
const PROGRAMME_MAX = 2_000;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export interface PlancheLue {
  creneauId: string;
  semaine: string;
  mode: ModeDePlanche;
  /** Le texte du colleur (riche : JSON ; markdown : texte) ; nul pour un fichier. */
  source: string | null;
  programme: string | null;
  /** Un fichier neuf à ranger (mode fichier) : son blob, déjà téléversé par le colleur. */
  fichier: { blobId: string; nom: string; type: string } | null;
}

export type LectureDePlanche = { ok: true; planche: PlancheLue } | { ok: false; error: string; champ: string };

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Ce qui se lit d'une planche envoyée, et ce qui se refuse. Pur. */
export function lireLaPlanche(corps: Record<string, unknown>): LectureDePlanche {
  const creneauId = texte(corps.creneauId, 100).trim();
  if (!creneauId) return { ok: false, error: 'creneau_manquant', champ: 'creneauId' };
  const semaine = texte(corps.semaine, 10);
  if (!JOUR.test(semaine) || lundiDe(semaine) !== semaine) return { ok: false, error: 'semaine_invalide', champ: 'semaine' };
  const mode = corps.mode as ModeDePlanche;
  if (!MODES.includes(mode)) return { ok: false, error: 'mode_inconnu', champ: 'mode' };
  if (typeof corps.source === 'string' && corps.source.length > SOURCE_MAX) return { ok: false, error: 'planche_trop_longue', champ: 'source' };
  const programme = texte(corps.programme, PROGRAMME_MAX).trim() || null;

  if (mode === 'fichier') {
    const f = (corps.fichier ?? null) as Record<string, unknown> | null;
    const fichier = f
      ? { blobId: texte(f.blobId, 200), nom: texte(f.nom, 200).replace(/[/\\]/g, '-').trim(), type: texte(f.type, 100) || 'application/octet-stream' }
      : null;
    if (fichier && (!fichier.blobId || !fichier.nom)) return { ok: false, error: 'fichier_invalide', champ: 'fichier' };
    if (fichier && !/^(application\/pdf|image\/(png|jpeg|webp|gif))$/.test(fichier.type)) return { ok: false, error: 'fichier_non_pris', champ: 'fichier' };
    return { ok: true, planche: { creneauId, semaine, mode, source: null, programme, fichier } };
  }

  const source = texte(corps.source, SOURCE_MAX);
  if (mode === 'riche' && source) {
    try {
      JSON.parse(source);
    } catch {
      return { ok: false, error: 'planche_illisible', champ: 'source' };
    }
  }
  return { ok: true, planche: { creneauId, semaine, mode, source: source || null, programme, fichier: null } };
}

/** Le créneau, son colleur et sa classe — ou rien. */
export async function leCreneau(base: Base, creneauId: string) {
  const [c] = await base
    .select({ colleurId: collesCreneaux.colleurId, classe: classes.nom, classeId: classes.id })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(eq(collesCreneaux.id, creneauId))
    .limit(1);
  return c ?? null;
}

export async function laPlanche(base: Base, creneauId: string, semaine: string) {
  const [p] = await base
    .select()
    .from(collesPlanches)
    .where(and(eq(collesPlanches.creneauId, creneauId), eq(collesPlanches.semaine, semaine)))
    .limit(1);
  return p ?? null;
}

/** Écrit la planche ; un fichier rangé passe par `fichierRange` (son nœud et son nom). */
export async function ecrireLaPlanche(
  base: Base,
  p: PlancheLue,
  auteur: string,
  fichierRange: { noeud: string; nom: string } | null
): Promise<void> {
  const avant = await laPlanche(base, p.creneauId, p.semaine);
  const garderLeFichier = p.mode === 'fichier' && !fichierRange;
  const valeurs = {
    mode: p.mode,
    source: p.mode === 'fichier' ? null : p.source,
    programme: p.programme,
    fichier: fichierRange?.noeud ?? (garderLeFichier ? avant?.fichier ?? null : null),
    fichierNom: fichierRange?.nom ?? (garderLeFichier ? avant?.fichierNom ?? null : null),
    auteur
  };
  if (avant) {
    await base.update(collesPlanches).set({ ...valeurs, modifieLe: new Date() }).where(eq(collesPlanches.id, avant.id));
  } else {
    await base.insert(collesPlanches).values({ id: crypto.randomUUID(), creneauId: p.creneauId, semaine: p.semaine, ...valeurs });
  }
}

/**
 * **L'en-tête de la planche** : la séance de ce créneau cette semaine-là —
 * matière, colleur, salle, groupe et ses élèves. Rien n'est recopié dans la
 * planche : tout se relit ici, à la composition. Nul sans séance (semaine
 * sautée).
 */
export async function enteteDeLaPlanche(base: Base, creneauId: string, semaine: string, programme: string | null): Promise<EnteteDePlanche | null> {
  const [s] = await base
    .select({
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      classe: classes.nom,
      matiere: matieres.nom,
      groupe: cohortes.nom,
      cohorteId: seances.cohorteId,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom
    })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .where(and(eq(seances.creneauColleId, creneauId), gte(seances.debut, `${semaine}T00:00:00`), lt(seances.debut, `${jourDecale(semaine, 7)}T00:00:00`)))
    .orderBy(asc(seances.debut))
    .limit(1);
  if (!s) return null;
  const eleves = s.cohorteId
    ? await base
        .select({ nom: personnes.nom, prenom: personnes.prenom })
        .from(cohortesMembres)
        .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
        .where(eq(cohortesMembres.cohorteId, s.cohorteId))
        .orderBy(asc(personnes.nom), asc(personnes.prenom))
    : [];
  return {
    matiere: s.matiere ?? '—',
    colleur: [s.colleurPrenom, s.colleurNom].filter(Boolean).join(' ') || '—',
    classe: s.classe,
    creneau: creneauAffiche(s.debut, s.fin),
    salle: s.salle,
    groupe: s.groupe,
    eleves: eleves.map((e) => `${e.prenom} ${e.nom}`),
    programme,
    annee: anneeScolaire(semaine)
  };
}
