/**
 * **Importer des groupes** (chantier 0.14, lot 8) — colle, TP, simulation de
 * l'oral —, par le chemin commun des imports (0.13).
 *
 * Chaque ligne retrouve son élève par l'ID (le code d'inscription), sinon par
 * le nom et le prénom, parmi les inscrits de l'année ; sa classe doit être
 * celle de son inscription ; son groupe se conforme (`g 3` → `G3`). Écrire
 * pose le groupe par le chemin des cohortes (`poserLeGroupe`) : la série de
 * la classe pour cette nature, créée au besoin sous l'intitulé choisi.
 *
 * La vérification est pure ; `contexteDesGroupes` et `ecrireGroupes` touchent
 * la base.
 */
import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, groupesDeSerie, inscriptions, personnes } from '@/db/schema';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { normaliserClasse } from '@/lib/sis/import-csv';
import { groupeDeColle } from '@/lib/sis/groupe-colle';
import { poserLeGroupe, type NatureDeSerie } from '@/lib/sis/groupes-de-serie';

type Base = ReturnType<typeof baseSis>;

export interface LigneDeGroupe {
  id: string;
  source: string;
  valeurs: Record<string, string>;
}

export interface EleveConnu {
  personneId: string;
  code: string;
  nom: string;
  prenom: string;
  classeId: string;
  classe: string;
}

export interface ContexteGroupes {
  annee: string;
  eleves: EleveConnu[];
  /** Nom de classe conformé → classe de l'année. */
  classes: Map<string, { id: string; nom: string }>;
  /** Le groupe actuel de chaque élève, pour cette nature. */
  groupeDe: Map<string, string>;
}

export interface VerdictDeGroupe {
  id: string;
  nature: 'maj' | 'inchangee';
  erreurs: Record<string, string>;
  propre: Record<string, string>;
  trouvee: Record<string, string> | null;
  changements: Array<{ cle: string; avant: string; apres: string }>;
  ambigue: boolean;
  /** Ce qui s'écrira. */
  ecriture: { personneId: string; classeId: string; groupe: string } | null;
}

/** Nom et prénom comparés sans casse ni accents. */
const cle = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function verifierGroupes(lignes: LigneDeGroupe[], ctx: ContexteGroupes): VerdictDeGroupe[] {
  const vus = new Set<string>();

  return lignes.map((l) => {
    const erreurs: Record<string, string> = {};
    const code = (l.valeurs.id ?? '').trim();
    const nom = normaliserNom(l.valeurs.nom ?? '');
    const prenom = normaliserPrenom(l.valeurs.prenom ?? '');
    const classeEcrite = (l.valeurs.classe ?? '').trim();
    const lu = groupeDeColle(l.valeurs.groupe ?? '');

    const parNom = nom && prenom ? ctx.eleves.filter((e) => cle(e.nom) === cle(nom) && cle(e.prenom) === cle(prenom)) : [];
    const eleve = (code && ctx.eleves.find((e) => e.code === code)) || (parNom.length === 1 ? parNom[0] : undefined);

    const classe = ctx.classes.get(normaliserClasse(classeEcrite));
    if (!classeEcrite) erreurs.classe = 'manquant';
    else if (!classe) erreurs.classe = 'classe_inconnue';

    if (!lu.ok) erreurs.groupe = 'groupe_invalide';
    else if (!lu.valeur) erreurs.groupe = 'manquant';

    if (!eleve) erreurs.nom = parNom.length > 1 ? 'homonymes' : 'eleve_introuvable';
    else {
      if (classe && eleve.classeId !== classe.id) erreurs.classe = 'deja_inscrit_ailleurs';
      if (vus.has(eleve.personneId)) erreurs.nom = 'doublon_dans_le_fichier';
      vus.add(eleve.personneId);
    }

    const groupe = lu.ok ? (lu.valeur ?? '') : '';
    const avant = eleve ? (ctx.groupeDe.get(eleve.personneId) ?? '') : '';
    const pret = Object.keys(erreurs).length === 0 && !!eleve;

    return {
      id: l.id,
      nature: avant === groupe ? 'inchangee' : 'maj',
      erreurs,
      propre: { id: eleve?.code ?? code, nom: eleve?.nom ?? nom, prenom: eleve?.prenom ?? prenom, classe: eleve?.classe ?? classeEcrite, groupe },
      trouvee: eleve ? { id: eleve.code, nom: eleve.nom, prenom: eleve.prenom, classe: eleve.classe, groupe: avant } : null,
      changements: avant === groupe ? [] : [{ cle: 'groupe', avant, apres: groupe }],
      ambigue: false,
      ecriture: pret ? { personneId: eleve.personneId, classeId: eleve.classeId, groupe } : null
    };
  });
}

export async function contexteDesGroupes(base: Base, annee: string, nature: NatureDeSerie): Promise<ContexteGroupes> {
  const [inscrits, lesClasses, actuels] = await Promise.all([
    base
      .select({
        personneId: personnes.id,
        code: personnes.codeInscription,
        nom: personnes.nom,
        prenom: personnes.prenom,
        classeId: classes.id,
        classe: classes.nom
      })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(inscriptions.annee, annee)),
    base.select({ id: classes.id, nom: classes.nom }).from(classes).where(eq(classes.annee, annee)),
    base
      .select({ personneId: groupesDeSerie.personneId, groupe: groupesDeSerie.groupe })
      .from(groupesDeSerie)
      .where(and(eq(groupesDeSerie.annee, annee), eq(groupesDeSerie.nature, nature)))
  ]);

  return {
    annee,
    eleves: inscrits.map((e) => ({ ...e, code: e.code ?? '' })),
    classes: new Map(lesClasses.map((c) => [normaliserClasse(c.nom), c])),
    groupeDe: new Map(actuels.map((g) => [g.personneId, g.groupe]))
  };
}

/**
 * **Écrit les lignes prêtes**, en une transaction. Une classe sans série de
 * cette nature en reçoit une, sous l'intitulé choisi — suivi du nom de la
 * classe quand le fichier en porte plusieurs.
 */
export async function ecrireGroupes(
  base: Base,
  verdicts: VerdictDeGroupe[],
  ctx: ContexteGroupes,
  nature: NatureDeSerie,
  intitule: string,
  par: string
): Promise<string[]> {
  const prets = verdicts.filter((v) => v.ecriture && v.nature === 'maj');
  const plusieurs = new Set(verdicts.flatMap((v) => (v.ecriture ? [v.ecriture.classeId] : []))).size > 1;
  const nomDe = new Map([...ctx.classes.values()].map((c) => [c.id, c.nom]));

  await base.transaction(async (tx) => {
    for (const v of prets) {
      const e = v.ecriture!;
      const libelle = intitule ? (plusieurs ? `${intitule} — ${nomDe.get(e.classeId)}` : intitule) : undefined;
      await poserLeGroupe(tx, nature, { personneId: e.personneId, classeId: e.classeId, annee: ctx.annee, groupe: e.groupe, par, libelle });
    }
  });

  return prets.map((v) => v.id);
}
