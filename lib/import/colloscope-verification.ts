/**
 * **Vérifier un colloscope lu** (chantier 0.22, lot 3) — ce qui se rapproche
 * de la base, et ce qui reste à choisir.
 *
 * - **La classe** : celle que la feuille choisie désigne, sinon la colonne
 *   `Classe` de ses créneaux, sinon le nom de la feuille (`MPSI 2`).
 * - **Le colleur** : le choix fait sur la carte, sinon la correspondance
 *   retenue d'un import précédent, sinon le compte dont le nom est le même,
 *   sinon un nom proche — à vérifier. **Enregistrer vaut confirmation** : la
 *   correspondance est alors retenue.
 * - **Les groupes** doivent être portés par des élèves de la classe.
 *
 * Pur : le contexte est lu par l'appelant.
 */
import { normaliserClasse } from '@/lib/sis/import-csv';
import { colleurEcrit, horaireLu, jourLu, matiereLue, type FeuilleLue } from '@/lib/import/colloscope';

export interface ClasseConnue {
  id: string;
  nom: string;
  annee: string;
}

export interface PersonneColleur {
  id: string;
  nom: string;
  prenom: string;
}

export interface ContexteColloscope {
  /** Les classes de l'année, par nom normalisé. */
  classes: Map<string, ClasseConnue>;
  /** Les groupes de colle portés par les élèves, par classe. */
  groupes: Map<string, Set<string>>;
  colleurs: PersonneColleur[];
  /** Les correspondances retenues : nom écrit → personne. */
  memoire: Map<string, string>;
}

export interface ChoixDeLImport {
  classes?: Record<string, string>;
  colleurs?: Record<string, string>;
}

export type Comment = 'choix' | 'memoire' | 'exact' | 'proche';

export interface ColleurRapproche {
  ecrit: string;
  personne: { id: string; nom: string } | null;
  comment: Comment | null;
}

export interface Faute {
  source: string;
  champ: 'classe' | 'groupe' | 'matiere' | 'jour' | 'horaire' | 'colleur';
  motif: string;
  valeur: string;
}

export interface FeuilleVerifiee {
  feuille: string;
  classe: ClasseConnue | null;
  colonnes: number;
  lignes: number;
  creneaux: number;
  fautes: Faute[];
  pret: boolean;
}

/** La distance d'édition, pour les coquilles : `HMAIRO` / `HMAIROU`. */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const nomAffiche = (p: PersonneColleur) => `${p.nom} ${p.prenom}`;

/** Le colleur qu'un nom écrit désigne, et comment on le sait. */
export function rapprocherColleur(ecrit: string, ctx: ContexteColloscope, choix: ChoixDeLImport): ColleurRapproche {
  const parId = (id: string | undefined) => ctx.colleurs.find((p) => p.id === id);

  const choisi = parId(choix.colleurs?.[ecrit]);
  if (choisi) return { ecrit, personne: { id: choisi.id, nom: nomAffiche(choisi) }, comment: 'choix' };

  const retenu = parId(ctx.memoire.get(ecrit));
  if (retenu) return { ecrit, personne: { id: retenu.id, nom: nomAffiche(retenu) }, comment: 'memoire' };

  const exacts = ctx.colleurs.filter((p) => colleurEcrit(p.nom) === ecrit);
  if (exacts.length === 1) return { ecrit, personne: { id: exacts[0].id, nom: nomAffiche(exacts[0]) }, comment: 'exact' };
  // Des homonymes : c'est au staff de dire lequel.
  if (exacts.length > 1) return { ecrit, personne: null, comment: null };

  const proches = ctx.colleurs.filter((p) => distance(colleurEcrit(p.nom), ecrit) <= 2);
  if (proches.length === 1) return { ecrit, personne: { id: proches[0].id, nom: nomAffiche(proches[0]) }, comment: 'proche' };

  return { ecrit, personne: null, comment: null };
}

export function verifierColloscope(feuilles: FeuilleLue[], ctx: ContexteColloscope, choix: ChoixDeLImport = {}) {
  const ecrits = [...new Set(feuilles.flatMap((f) => f.lignes.flatMap((l) => l.creneaux.flatMap((c) => (c.colleur ? [colleurEcrit(c.colleur)] : []))))) ].sort();
  const colleurs = ecrits.map((e) => rapprocherColleur(e, ctx, choix));
  const colleurDe = new Map(colleurs.map((c) => [c.ecrit, c]));

  const verifiees: FeuilleVerifiee[] = feuilles.map((f) => {
    const fautes: Faute[] = [];
    const creneaux = f.lignes.flatMap((l) => l.creneaux.map((c) => ({ ...c, source: l.source })));

    // ------------------------------------------------ la classe
    const parChoix = [...ctx.classes.values()].find((c) => c.id === choix.classes?.[f.feuille]);
    const ecrites = [...new Set(creneaux.flatMap((c) => (c.classe ? [normaliserClasse(c.classe)] : [])))];
    let classe: ClasseConnue | null = parChoix ?? null;
    if (!classe && ecrites.length > 1) fautes.push({ source: f.feuille, champ: 'classe', motif: 'classes_melees', valeur: ecrites.join(', ') });
    if (!classe && ecrites.length === 1) classe = ctx.classes.get(ecrites[0]) ?? null;
    if (!classe && ecrites.length === 0) classe = ctx.classes.get(normaliserClasse(f.feuille)) ?? null;
    if (!classe && !fautes.length) fautes.push({ source: f.feuille, champ: 'classe', motif: 'classe_a_choisir', valeur: ecrites[0] ?? f.feuille });

    // ------------------------------------------------ les groupes
    const portes = classe ? ctx.groupes.get(classe.id) ?? new Set<string>() : null;
    if (portes) {
      for (const l of f.lignes)
        for (const g of new Set(l.rotation))
          if (!portes.has(g)) fautes.push({ source: l.source, champ: 'groupe', motif: 'groupe_sans_eleve', valeur: g });
    }

    // ------------------------------------------------ les créneaux
    for (const c of creneaux) {
      if (!matiereLue(c.matiere)) fautes.push({ source: c.source, champ: 'matiere', motif: 'matiere_inconnue', valeur: c.matiere });
      if (jourLu(c.jour) === 0) fautes.push({ source: c.source, champ: 'jour', motif: 'jour_illisible', valeur: c.jour ?? '' });
      if (horaireLu(c.horaire) === '') fautes.push({ source: c.source, champ: 'horaire', motif: 'horaire_illisible', valeur: c.horaire ?? '' });
      if (c.colleur && !colleurDe.get(colleurEcrit(c.colleur))?.personne)
        fautes.push({ source: c.source, champ: 'colleur', motif: 'colleur_a_choisir', valeur: colleurEcrit(c.colleur) });
    }

    return {
      feuille: f.feuille,
      classe,
      colonnes: f.colonnes,
      lignes: f.lignes.length,
      creneaux: creneaux.length,
      fautes: f.erreur ? [{ source: f.feuille, champ: 'classe', motif: f.erreur, valeur: '' }, ...fautes] : fautes,
      pret: !f.erreur && !!classe && fautes.length === 0
    };
  });

  return { feuilles: verifiees, colleurs };
}
