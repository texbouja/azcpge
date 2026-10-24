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
import { etatDeLaColle, jourDeLaColle, lundiDe, semainesDeColle, type Intervalle } from '@/lib/sis/colles-dates';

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
export function finDUneHeure(debut: string): string {
  const [h, m] = debut.split(':').map(Number);
  return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface ColleDatee extends SeanceVoulue {
  /** Le jour, `YYYY-MM-DD`. */
  jour: string;
  /** Le lundi de sa semaine : avec le créneau, l'identité de la colle. */
  lundi: string;
  /** La colonne du cycle que la semaine joue. */
  colonne: number;
  /**
   * `en_vacances` : un jour de vacances tombe dessus, elle est à rattraper ;
   * `remplacee` : une période de l'Agenda (un DS) prend son créneau, elle
   * est à rattraper aussi (0.03.3, Sadik, 25 oct.) ;
   * `annulee` : pas de colle cette semaine (0.03.3, lot C3).
   */
  etat: 'a_lieu' | 'en_vacances' | 'remplacee' | 'annulee';
  /** Reprogrammée pour sa semaine : le colloscope ne la dit plus seul. */
  reprogrammee: boolean;
}

/**
 * **Une colle reprogrammée pour une semaine** (0.03.3, lot C3) : ce qui
 * remplace, cette semaine-là, le jour, l'heure, la salle et le colleur du
 * créneau — ou rien, si elle est annulée.
 */
export interface Reprogrammation {
  creneauId: string;
  /** Le lundi. */
  semaine: string;
  annulee: boolean;
  jour: number | null;
  debut: string | null;
  salle: string | null;
  colleurId: string | null;
}

/**
 * **Les colles datées d'une classe**, chacune avec son état. Une colle hors
 * de ses périodes n'existe pas ; une colle dont le jour tombe dans des
 * vacances est **à rattraper** (Sadik, 26 sept.). `entre` borne les semaines
 * rendues, sans rien changer à la colonne qu'elles jouent.
 */
/**
 * **Une période qui prend le créneau des colles** — un DS intégré qui
 * remplace : ses jours, ses heures `HH:MM`.
 */
export interface Remplacante {
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
}

export interface Autour {
  /** Les semaines rendues, sans rien changer à la colonne qu'elles jouent. */
  entre?: Intervalle;
  reprogrammations?: Reprogrammation[];
  remplacantes?: Remplacante[];
}

const prise = (jour: string, debut: string, fin: string, remplacantes: Remplacante[]) =>
  remplacantes.some((p) => jour >= p.debutLe && jour <= p.finLe && debut < p.heureFin && p.heureDebut < fin);

export function collesDatees(
  colloscope: ColloscopeAIntegrer,
  fenetres: Intervalle | Intervalle[],
  retraits: Intervalle[],
  { entre, reprogrammations = [], remplacantes = [] }: Autour = {}
): ColleDatee[] {
  const datees: ColleDatee[] = [];
  const autrement = new Map(reprogrammations.map((r) => [`${r.creneauId}|${r.semaine}`, r]));

  for (const semaine of semainesDeColle(fenetres, retraits, colloscope.colonnes)) {
    if (entre && (jourDeLaColle(semaine.lundi, 7) < entre.debut || semaine.lundi > entre.fin)) continue;

    for (const ligne of colloscope.lignes) {
      const groupe = ligne.rotation[semaine.colonne - 1];
      if (!groupe) continue;

      for (const prevu of ligne.creneaux) {
        const r = autrement.get(`${prevu.id}|${semaine.lundi}`);
        const c = r && !r.annulee ? { ...prevu, jour: r.jour, debut: r.debut, salle: r.salle, colleurId: r.colleurId } : prevu;
        if (!c.jour || !c.debut) continue;
        const jour = jourDeLaColle(semaine.lundi, c.jour);
        const etat = etatDeLaColle(jour, fenetres, retraits);
        if (etat === 'hors_fenetre') continue;
        const fin = finDUneHeure(c.debut);

        datees.push({
          jour,
          lundi: semaine.lundi,
          colonne: semaine.colonne,
          etat: r?.annulee ? 'annulee' : etat === 'a_lieu' && prise(jour, c.debut, fin, remplacantes) ? 'remplacee' : etat,
          reprogrammee: !!r,
          debut: `${jour} ${c.debut}:00`,
          fin: `${jour} ${fin}:00`,
          matiereId: c.matiereId,
          groupeColle: groupe,
          colleurId: c.colleurId,
          salle: c.salle,
          creneauId: c.id
        });
      }
    }
  }

  return datees.sort((a, b) => a.debut.localeCompare(b.debut));
}

/** `fenetres` : les périodes de colle de la classe ; `retraits` : vacances et concentrations. */
export function seancesVoulues(
  colloscope: ColloscopeAIntegrer,
  fenetres: Intervalle | Intervalle[],
  retraits: Intervalle[],
  autour: Omit<Autour, 'entre'> = {}
): SeanceVoulue[] {
  return collesDatees(colloscope, fenetres, retraits, autour)
    .filter((c) => c.etat === 'a_lieu')
    .map(({ debut, fin, matiereId, groupeColle, colleurId, salle, creneauId }) => ({
      debut,
      fin,
      matiereId,
      groupeColle,
      colleurId,
      salle,
      creneauId
    }));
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
  /** A servi — appel, absence, cahier, évaluation, planche, dépôt, rapport — ou reprise à la main : elle ne se réécrit pas. */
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

/**
 * **La portée d'un geste sur les colles** (0.03.3, lot C1) : à partir de
 * `depuis` — l'heure murale du geste, jamais avant —, jusqu'au jour `au`
 * compris. Hors d'elle, rien ne se pose, ne se corrige ni ne se retire : le
 * passé ne bouge pas.
 */
export interface PorteeDeColle {
  depuis: string;
  au?: string;
}

const dansLaPortee = (p: PorteeDeColle | undefined, debut: string) => !p || (debut >= p.depuis && (!p.au || debut.slice(0, 10) <= p.au));

/**
 * **Une colle a une identité : son créneau et sa semaine** (lot C2) — ce
 * qui range ses évaluations, ses planches, ses rapports. Déplacer le
 * créneau la corrige en place. Une séance sans créneau (posée avant 0.22)
 * se reconnaît encore à son heure, sa matière et son groupe.
 */
const parCreneau = (creneauId: string, debut: string) => `${creneauId}|${lundiDe(debut.slice(0, 10))}`;
const parHeure = (s: { debut: string; matiereId: string | null; groupeColle: string | null }) => `${s.debut.slice(0, 16)}|${s.matiereId}|${s.groupeColle}`;

const pareilles = (p: SeancePosee, v: SeanceVoulue) =>
  p.debut.slice(0, 16) === v.debut.slice(0, 16) &&
  p.fin.slice(0, 16) === v.fin.slice(0, 16) &&
  p.matiereId === v.matiereId &&
  p.groupeColle === v.groupeColle &&
  p.colleurId === v.colleurId &&
  p.salle === v.salle &&
  p.creneauColleId === v.creneauId;

export function rapprocher(voulues: SeanceVoulue[], posees: SeancePosee[], portee?: PorteeDeColle): Rapprochement {
  const r: Rapprochement = { poser: [], corriger: [], retirer: [], detacher: [], inchangees: 0 };
  const enJeu = posees.filter((p) => dansLaPortee(portee, p.debut));
  const creneaux = new Map(enJeu.filter((p) => p.creneauColleId).map((p) => [parCreneau(p.creneauColleId!, p.debut), p]));
  const heures = new Map(enJeu.map((p) => [parHeure(p), p]));
  const prises = new Set<string>();
  const vues = new Set<string>();

  for (const v of voulues) {
    if (!dansLaPortee(portee, v.debut)) continue;
    const k = parCreneau(v.creneauId, v.debut);
    if (vues.has(k)) continue;
    vues.add(k);

    const trouvee = creneaux.get(k) ?? heures.get(parHeure(v));
    const p = trouvee && !prises.has(trouvee.id) ? trouvee : undefined;
    if (!p) {
      r.poser.push(v);
      continue;
    }
    prises.add(p.id);
    if (p.figee || pareilles(p, v)) r.inchangees++;
    else r.corriger.push({ id: p.id, voulue: v });
  }

  for (const p of enJeu) {
    if (prises.has(p.id)) continue;
    if (p.figee) r.detacher.push(p.id);
    else r.retirer.push(p.id);
  }

  return r;
}
