/**
 * **Du colloscope à l'emploi du temps** (chantier 0.22, lot 3.1) — les
 * séances `colle` qu'*Intégrer* doit laisser dans la classe.
 *
 * Deux calculs, purs :
 * - **les séances voulues** : chaque semaine de colle (l'Agenda fait foi,
 *   `colles-dates.ts`), chaque ligne, chaque créneau placé — jour **et**
 *   heure connus —, le groupe de la colonne de la semaine. Une colle qui
 *   tombe dans des vacances n'a pas lieu : pas de séance, le staff la
 *   rattrape ;
 * - **le rapprochement** avec les séances déjà posées : *Intégrer* met
 *   l'emploi du temps à jour, il n'ajoute pas seulement. Une séance gardée
 *   garde son identifiant, et la poussée au Calendrier n'a rien à refaire.
 *
 * Tout est mural : `YYYY-MM-DD HH:MM:SS`, sans fuseau.
 */
import { etatDeLaColle, jourDeLaColle, semainesDeColle, type Intervalle } from '@/lib/sis/colles-dates';

export interface CreneauAIntegrer {
  id: string;
  matiereId: string;
  colleurId: string | null;
  jour: number | null;
  debut: string | null;
  salle: string | null;
}

export interface ColloscopeAIntegrer {
  colonnes: number;
  lignes: Array<{ rotation: string[]; creneaux: CreneauAIntegrer[] }>;
}

export interface SeanceVoulue {
  debut: string;
  fin: string;
  matiereId: string;
  groupeColle: string;
  colleurId: string | null;
  salle: string | null;
  creneauId: string;
}

/** Une colle dure une heure ; à 23 h, elle s'arrête à minuit moins une. */
function finDUneHeure(debut: string): string {
  const [h, m] = debut.split(':').map(Number);
  return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** `fenetres` : les périodes de colle de la classe ; `retraits` : vacances et concentrations. */
export function seancesVoulues(colloscope: ColloscopeAIntegrer, fenetres: Intervalle | Intervalle[], retraits: Intervalle[]): SeanceVoulue[] {
  const voulues: SeanceVoulue[] = [];

  for (const semaine of semainesDeColle(fenetres, retraits, colloscope.colonnes)) {
    for (const ligne of colloscope.lignes) {
      const groupe = ligne.rotation[semaine.colonne - 1];
      if (!groupe) continue;

      for (const c of ligne.creneaux) {
        if (!c.jour || !c.debut) continue;
        const jour = jourDeLaColle(semaine.lundi, c.jour);
        if (etatDeLaColle(jour, fenetres, retraits) !== 'a_lieu') continue;

        voulues.push({
          debut: `${jour} ${c.debut}:00`,
          fin: `${jour} ${finDUneHeure(c.debut)}:00`,
          matiereId: c.matiereId,
          groupeColle: groupe,
          colleurId: c.colleurId,
          salle: c.salle,
          creneauId: c.id
        });
      }
    }
  }

  return voulues;
}

export interface SeancePosee {
  id: string;
  debut: string;
  fin: string;
  matiereId: string | null;
  groupeColle: string | null;
  colleurId: string | null;
  salle: string | null;
  creneauColleId: string | null;
  /** Appel fait ou reprise à la main : ce qui a eu lieu ne se réécrit pas. */
  figee: boolean;
}

export interface Rapprochement {
  poser: SeanceVoulue[];
  corriger: Array<{ id: string; voulue: SeanceVoulue }>;
  retirer: string[];
  /** Figées et que le colloscope ne demande plus : elles restent, détachées. */
  detacher: string[];
  inchangees: number;
}

/** Une colle se reconnaît à son heure, sa matière et son groupe. */
const cle = (s: { debut: string; matiereId: string | null; groupeColle: string | null }) =>
  `${s.debut.slice(0, 16)}|${s.matiereId}|${s.groupeColle}`;

export function rapprocher(voulues: SeanceVoulue[], posees: SeancePosee[]): Rapprochement {
  const parCle = new Map(posees.map((p) => [cle(p), p]));
  const vues = new Set<string>();
  const r: Rapprochement = { poser: [], corriger: [], retirer: [], detacher: [], inchangees: 0 };

  for (const v of voulues) {
    const k = cle(v);
    if (vues.has(k)) continue;
    vues.add(k);

    const p = parCle.get(k);
    if (!p) r.poser.push(v);
    else if (
      p.figee ||
      (p.fin.slice(0, 16) === v.fin.slice(0, 16) &&
        p.colleurId === v.colleurId &&
        p.salle === v.salle &&
        p.creneauColleId === v.creneauId)
    )
      r.inchangees++;
    else r.corriger.push({ id: p.id, voulue: v });
  }

  for (const p of posees) {
    if (vues.has(cle(p))) continue;
    if (p.figee) r.detacher.push(p.id);
    else r.retirer.push(p.id);
  }

  return r;
}
