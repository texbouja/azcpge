/**
 * **Le planning de la semaine en classeur** (chantier 0.22.22) — les colles
 * de toutes les classes, au modèle que la direction distribue chaque semaine
 * aux enseignants : une ligne par colle, rangée par enseignant, puis par jour
 * et par heure. Pur : il compose la feuille, la route l'écrit
 * (`write-excel-file/node`).
 *
 * Les deux colonnes de candidats restent vides : la direction y ajoute les
 * simulations. Ce qu'elle ajoute garde la présentation — « Simulation » en
 * rouge et les lignes alternées sont des mises en forme conditionnelles,
 * qui tiennent après un tri ou une insertion.
 */
import { rangDuJour } from '@/lib/sis/recurrence';
import type { Cellule } from '@/lib/sis/export-releves';

/** Une colle de la semaine, déjà nommée. */
export interface ColleDuPlanning {
  /** `YYYY-MM-DD`. */
  jour: string;
  /** `HH:MM`, heure murale. */
  debut: string;
  fin: string;
  matiere: string;
  /** Le nom de l'enseignant, tel que la feuille l'écrit ; `null` : pas encore désigné. */
  enseignant: string | null;
  classe: string;
  groupe: string;
  salle: string | null;
}

export const ENTETES_DU_PLANNING = [
  'Semaine',
  'Matière',
  'Enseignant',
  'Classe',
  'Groupe',
  'Type',
  'Date',
  'Jour',
  'Début',
  'Fin',
  'Salle',
  'Candidat principal (Oral)',
  'Candidat associé (écrit)'
] as const;

const LARGEURS = [8, 30, 22, 9, 8, 12, 12, 10, 7, 7, 16, 26, 26];
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const A_DEFINIR = 'À définir';
/** Les lignes que la mise en forme couvre : celles de l'export, et la place d'en ajouter. */
const LIGNES_MISES_EN_FORME = 400;

const ENCRE = '#1F2A44';
const ALTERNEE = '#E8EEF7';
const FILET = '#C7D0DD';
const ROUGE = '#C00000';

const jjmm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;
const jjmmaaaa = (jour: string) => `${jjmm(jour)}/${jour.slice(0, 4)}`;
const heure = (hhmm: string) => hhmm.replace(':', 'h');
const filet = { borderColor: FILET, borderStyle: 'thin' as const };

/** Le nom d'un enseignant dans la feuille : en capitales ; deux noms égaux prennent leur prénom. */
export function nomsDesEnseignants(personnes: Array<{ id: string; nom: string; prenom: string }>): Map<string, string> {
  const capitales = (p: { nom: string }) => p.nom.trim().toLocaleUpperCase('fr');
  const compte = new Map<string, number>();
  for (const p of personnes) compte.set(capitales(p), (compte.get(capitales(p)) ?? 0) + 1);
  return new Map(personnes.map((p) => [p.id, (compte.get(capitales(p)) ?? 0) > 1 ? `${capitales(p)} ${p.prenom.trim()}` : capitales(p)]));
}

/** L'ordre de la direction : l'enseignant, puis le jour et l'heure ; une colle sans enseignant en dernier. */
export function rangerLePlanning(colles: ColleDuPlanning[]): ColleDuPlanning[] {
  const cle = (c: ColleDuPlanning) => c.enseignant ?? '￿';
  return [...colles].sort(
    (a, b) =>
      cle(a).localeCompare(cle(b), 'fr') ||
      a.jour.localeCompare(b.jour) ||
      a.debut.localeCompare(b.debut) ||
      a.classe.localeCompare(b.classe, 'fr', { numeric: true }) ||
      a.groupe.localeCompare(b.groupe, 'fr', { numeric: true })
  );
}

/** La feuille, ses colonnes et sa mise en forme, pour `write-excel-file`. */
export function feuilleDuPlanning(lundi: string, colles: ColleDuPlanning[]) {
  const texte = (value: string | null, plus: Partial<Cellule> & Record<string, unknown> = {}) =>
    ({ value: value ?? '', type: String, ...filet, ...plus }) as Cellule;
  const entete = ENTETES_DU_PLANNING.map((x) =>
    texte(x, { fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: ENCRE, align: 'center', alignVertical: 'center', wrap: true, height: 30 })
  );
  const lignes = rangerLePlanning(colles).map((c) => [
    texte(jjmm(lundi)),
    texte(c.matiere),
    texte(c.enseignant ?? A_DEFINIR, { fontWeight: 'bold' }),
    texte(c.classe),
    texte(c.groupe),
    texte('Colle'),
    texte(jjmmaaaa(c.jour)),
    texte(JOURS[rangDuJour(c.jour)]),
    texte(heure(c.debut), { align: 'right' }),
    texte(heure(c.fin), { align: 'right' }),
    texte(c.salle),
    texte(null),
    texte(null)
  ]);
  const derniere = Math.max(LIGNES_MISES_EN_FORME, lignes.length + 1);
  const colonnes = ENTETES_DU_PLANNING.length;
  return {
    sheet: `Semaine ${jjmm(lundi).replace('/', '-')}`,
    data: [entete, ...lignes],
    columns: LARGEURS.map((width) => ({ width })),
    stickyRowsCount: 1,
    orientation: 'landscape' as const,
    // La première règle qui s'applique l'emporte dans certains tableurs : le rouge d'abord.
    conditionalFormatting: [
      {
        cellRange: { from: { row: 2, column: 6 }, to: { row: derniere, column: 6 } },
        condition: { formula: '=$F2="Simulation"' },
        style: { textColor: ROUGE }
      },
      {
        cellRange: { from: { row: 2, column: 1 }, to: { row: derniere, column: colonnes } },
        condition: { formula: '=AND($A2<>"",MOD(ROW(),2)=0)' },
        style: { backgroundColor: ALTERNEE }
      }
    ]
  };
}

/** `planning_colles_semaine_14122026.xlsx` : le nom que la direction donne au sien. */
export const nomDuPlanning = (lundi: string) => `planning_colles_semaine_${lundi.slice(8, 10)}${lundi.slice(5, 7)}${lundi.slice(0, 4)}.xlsx`;
