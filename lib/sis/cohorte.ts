/**
 * **Poser une cohorte** (chantier 0.14, lot 1) — ce qui se lit de la modale,
 * et ce qui se refuse. La partition, elle, se vérifie en base (la série).
 *
 * Pur : les ensembles connus viennent de l'appelant.
 */
export const DROITS = ['editer', 'lire', 'commenter'] as const;
export type Droit = (typeof DROITS)[number];

export interface CohorteLue {
  nature: string;
  /** Une série existante, ou `null` : une série neuve, `nouvelleSerie`. */
  serieId: string | null;
  nouvelleSerie: string | null;
  nom: string;
  debutLe: string;
  finLe: string;
  classeIds: string[];
  membres: string[];
  animateurs: string[];
  droitMembres: Droit;
  droitAnimateurs: Droit;
}

export interface ConnusDeLaCohorte {
  /** L'année scolaire et ses bornes. */
  annee: { du: string; au: string };
  /** Les natures que cet écran forme (officielles, en Scolarité). */
  natures: ReadonlySet<string>;
  /** Les séries de l'année, par identifiant : leur nature. */
  series: ReadonlyMap<string, string>;
  classes: ReadonlySet<string>;
  /** Les classes où chaque élève est inscrit cette année. */
  classesDe: ReadonlyMap<string, ReadonlySet<string>>;
  enseignants: ReadonlySet<string>;
}

export type LectureDeCohorte = { ok: true; cohorte: CohorteLue } | { ok: false; error: string; champs: string[] };

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const liste = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(texte).filter(Boolean))];
const refus = (error: string, champ: string): LectureDeCohorte => ({ ok: false, error, champs: [champ] });

export function lireLaCohorte(corps: Record<string, unknown>, connus: ConnusDeLaCohorte): LectureDeCohorte {
  const nature = texte(corps.nature);
  if (!connus.natures.has(nature)) return refus('nature_inconnue', 'nature');

  const serieId = texte(corps.serieId) || null;
  const nouvelleSerie = texte(corps.nouvelleSerie).slice(0, 80) || null;
  if (serieId) {
    if (connus.series.get(serieId) !== nature) return refus('serie_inconnue', 'serieId');
  } else if (!nouvelleSerie) {
    return refus('serie_manquante', 'serieId');
  }

  const nom = texte(corps.nom);
  if (!nom || nom.length > 40) return refus('nom_manquant', 'nom');

  const debutLe = texte(corps.debutLe);
  const finLe = texte(corps.finLe);
  if (!JOUR.test(debutLe) || debutLe < connus.annee.du || debutLe > connus.annee.au) return refus('date_invalide', 'debutLe');
  if (!JOUR.test(finLe) || finLe < connus.annee.du || finLe > connus.annee.au) return refus('date_invalide', 'finLe');
  if (finLe < debutLe) return refus('dates_inversees', 'finLe');

  const classeIds = liste(corps.classeIds);
  if (!classeIds.length || classeIds.some((c) => !connus.classes.has(c))) return refus('classe_inconnue', 'classeIds');

  // Un membre est inscrit dans l'une des classes choisies.
  const membres = liste(corps.membres);
  if (membres.some((m) => ![...(connus.classesDe.get(m) ?? [])].some((c) => classeIds.includes(c)))) {
    return refus('eleve_hors_classes', 'membres');
  }

  const animateurs = liste(corps.animateurs);
  if (animateurs.some((a) => !connus.enseignants.has(a))) return refus('animateur_inconnu', 'animateurs');

  const droitMembres = texte(corps.droitMembres) as Droit;
  const droitAnimateurs = texte(corps.droitAnimateurs) as Droit;
  if (!DROITS.includes(droitMembres)) return refus('droit_inconnu', 'droitMembres');
  if (!DROITS.includes(droitAnimateurs)) return refus('droit_inconnu', 'droitAnimateurs');

  return {
    ok: true,
    cohorte: { nature, serieId, nouvelleSerie: serieId ? null : nouvelleSerie, nom, debutLe, finLe, classeIds, membres, animateurs, droitMembres, droitAnimateurs }
  };
}
