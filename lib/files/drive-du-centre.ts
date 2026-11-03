/**
 * **Ce que *Files* montre du Drive du centre** (chantier 0.42, lot 2) — une
 * liste fermée, tenue par le socle, et non une règle devinée d'un partage
 * (plan, § 2.3) :
 *
 * | | clé (`lms_dossiers`) |
 * | --- | --- |
 * | la bibliothèque : programmes, témoignages, sujets de concours | `racine:Programmes`, `racine:Temoignages`, `racine:SujetsDeConcours` |
 * | les espaces d'équipe | `espace:<matière>-<niveau>` |
 * | les dossiers TIPE | `tipe:<élève>:<année>` |
 * | son propre dossier de professeur, jusqu'à ce que les publications vivent chez leur auteur (lot 10) | `professeur:<soi>` |
 *
 * Le reste — dossiers de publication lus au LMS, dépôts de colle, pièces du
 * cahier, portes — reste partagé et se tait dans *Files*. Stalwart dit,
 * parmi ces candidats, ce que la personne lit : la liste ne donne aucun
 * droit.
 */
import type { NoeudDuChemin } from '@/lib/files/chemins-partages';

/** Ce que le socle rend à *Files* : le compte du centre, ses racines lues, les dossiers au-dessus. */
export interface RacinesDuCentre {
  compte: string | null;
  racines: string[];
  ancetres: NoeudDuChemin[];
}

export const RACINES_DE_LA_BIBLIOTHEQUE = ['racine:Programmes', 'racine:Temoignages', 'racine:SujetsDeConcours'];

/** Les nœuds candidats pour une personne, parmi les dossiers que la base connaît. */
export function candidatsDuCentre(dossiers: ReadonlyArray<{ cle: string; noeud: string }>, adresse: string): string[] {
  const moi = `professeur:${adresse.toLowerCase()}`;
  return [
    ...new Set(
      dossiers
        .filter(({ cle }) => RACINES_DE_LA_BIBLIOTHEQUE.includes(cle) || cle.startsWith('espace:') || cle.startsWith('tipe:') || cle === moi)
        .map((d) => d.noeud)
    )
  ];
}

/** Une racine montrée sous une autre racine montrée n'en est plus une : on y arrive par l'autre. */
export function racinesHautes(lues: ReadonlyArray<{ id: string; parentId: string | null }>, tous: ReadonlyArray<{ id: string; parentId: string | null }>): string[] {
  const lus = new Set(lues.map((n) => n.id));
  const parId = new Map(tous.map((n) => [n.id, n.parentId]));
  return lues
    .filter((n) => {
      const vus = new Set([n.id]);
      for (let p = n.parentId; p != null && !vus.has(p); p = parId.get(p) ?? null) {
        if (lus.has(p)) return false;
        vus.add(p);
      }
      return true;
    })
    .map((n) => n.id);
}
