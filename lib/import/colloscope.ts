/**
 * **Lire un colloscope** (chantier 0.22, lot 3) — une feuille par classe.
 *
 * La forme de 2026-2027 : chaque ligne porte une suite de groupes (une colonne
 * par semaine du cycle), puis **deux ou trois créneaux** qui la partagent,
 * chacun en `Matière | Nom Colleur | Jour | [Classe |] Horaire | Salle`.
 *
 * - **L'en-tête se reconnaît à `Matière`**, pas à sa place : un classeur réel
 *   commence par des titres.
 * - **Les colonnes de rotation sont tout ce qui précède le premier
 *   `Matière`** — le colloscope du staff les coiffe de dates, pas de `Sem 1`.
 * - **Une ligne de données commence par un groupe** (`G1`…) ; le reste est
 *   décor (titres, cellules fusionnées).
 * - **`A DEF` est une donnée** : pas encore fixé. Il se lit nul.
 *
 * Pur : ni base, ni navigateur. Le serveur relit la feuille brute avec lui.
 */
import { normaliserEntete, cellule, type ColonneDecrite } from '@/lib/import/lecture';
import { groupeDeColle } from '@/lib/sis/groupe-colle';

export interface CreneauLu {
  position: number;
  matiere: string;
  colleur: string | null;
  jour: string | null;
  classe: string | null;
  horaire: string | null;
  salle: string | null;
}

export interface LigneLue {
  rang: number;
  /** D'où elle vient : `MP 1 · ligne 7`. */
  source: string;
  rotation: string[];
  creneaux: CreneauLu[];
}

export interface FeuilleLue {
  feuille: string;
  colonnes: number;
  lignes: LigneLue[];
  /** Ce qui empêche de lire la feuille entière. */
  erreur: string | null;
}

const CHAMPS: Record<string, keyof Omit<CreneauLu, 'position'>> = {
  matiere: 'matiere',
  'nom colleur': 'colleur',
  colleur: 'colleur',
  jour: 'jour',
  classe: 'classe',
  horaire: 'horaire',
  heure: 'horaire',
  salle: 'salle',
  'salle/local': 'salle',
  local: 'salle'
};

/**
 * **Le fichier, dit avant de le demander** (0.22.3) — ce que `lireColloscope`
 * lit, et rien d'autre. Les semaines du cycle n'ont pas d'en-tête fixe :
 * c'est tout ce qui précède le premier `Matière`.
 */
export const COLONNES_DU_COLLOSCOPE: ColonneDecrite[] = [
  { entete: 'S1 … Sn', obligatoire: true, valeurs: 'G1, G2, …' },
  { entete: 'Matière', obligatoire: true, valeurs: 'Mathématiques, Physique, Chimie, Français, Anglais, Culture arabe et traduction' },
  { entete: 'Nom Colleur', alias: ['Colleur'], valeurs: 'M. NOM, MME NOM' },
  { entete: 'Jour', valeurs: 'Lundi … Dimanche' },
  { entete: 'Horaire', alias: ['Heure'], valeurs: '12h00, 12:00, 12h-13h' },
  { entete: 'Salle', alias: ['Salle/Local', 'Local'] },
  { entete: 'Classe', valeurs: 'MP1, MPSI2…' }
];

/** Deux lignes d'un colloscope à trois semaines, deux créneaux par ligne. */
export const EXEMPLE_DU_COLLOSCOPE: string[][] = [
  ['S1', 'S2', 'S3', 'Matière', 'Nom Colleur', 'Jour', 'Horaire', 'Salle', 'Matière', 'Nom Colleur', 'Jour', 'Horaire', 'Salle'],
  ['G1', 'G2', 'G3', 'Maths', 'M. ALAMI', 'Lundi', '12h00', 'B12', 'Physique', 'MME BENNANI', 'Mardi', '17h00', 'A DEF'],
  ['G2', 'G3', 'G1', 'Anglais', 'A DEF', 'Jeudi', '13h00', 'C3', 'Chimie', 'M. IDRISSI', 'Mercredi', '16h00', 'B4']
];

/** `A DEF`, vide : pas encore fixé. */
function valeur(v: unknown): string | null {
  const t = cellule(v).trim();
  return !t || /^a\s*d[ée]f/i.test(t) ? null : t;
}

export function lireColloscope(feuille: string, lignes: unknown[][]): FeuilleLue {
  const vide = (erreur: string): FeuilleLue => ({ feuille, colonnes: 0, lignes: [], erreur });

  const iEntete = lignes.findIndex((l) => l.some((c) => normaliserEntete(cellule(c)) === 'matiere'));
  if (iEntete < 0) return vide('sans_entete');

  const entete = lignes[iEntete].map((c) => normaliserEntete(cellule(c)));
  const debuts = entete.flatMap((e, i) => (e === 'matiere' ? [i] : []));
  const colonnes = debuts[0];
  if (colonnes < 1) return vide('sans_rotation');

  // Chaque paquet va de son `Matière` au suivant.
  const paquets = debuts.map((debut, k) => {
    const fin = debuts[k + 1] ?? entete.length;
    const champs: Array<[number, keyof Omit<CreneauLu, 'position'>]> = [];
    for (let i = debut; i < fin; i++) if (CHAMPS[entete[i]]) champs.push([i, CHAMPS[entete[i]]]);
    return champs;
  });

  const lues: LigneLue[] = [];
  for (let i = iEntete + 1; i < lignes.length; i++) {
    const brute = lignes[i] ?? [];
    const rotation = brute.slice(0, colonnes).map((c) => groupeDeColle(cellule(c)));
    // Une ligne de données a un groupe dans chaque colonne de rotation.
    if (rotation.length < colonnes || rotation.some((g) => !g.ok || !g.valeur || !/^G\d+$/.test(g.valeur))) continue;

    const creneaux: CreneauLu[] = [];
    paquets.forEach((champs, position) => {
      const lu: Partial<CreneauLu> = { position: position + 1 };
      for (const [j, champ] of champs) lu[champ] = valeur(brute[j]) as never;
      if (lu.matiere) creneaux.push({ colleur: null, jour: null, classe: null, horaire: null, salle: null, ...lu } as CreneauLu);
    });

    lues.push({
      rang: lues.length + 1,
      source: `${feuille} · ligne ${i + 1}`,
      rotation: rotation.map((g) => (g.ok ? (g.valeur as string) : '')),
      creneaux
    });
  }

  return lues.length ? { feuille, colonnes, lignes: lues, erreur: null } : vide('sans_ligne');
}

// ------------------------------------------------------------ les cellules

/**
 * **Le nom d'un colleur, sans civilité** — la clé retenue d'un import à
 * l'autre. `M. TAIBI`, `M.HRITINE`, `MME KHADIRI`, `M, KANTARA` : la civilité
 * ne se garde nulle part (Sadik, 26 sept.).
 */
export function colleurEcrit(ecrit: string): string {
  return ecrit
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    // La civilité est suivie d'un point, d'une virgule ou d'une espace :
    // sans quoi « MARTIN » perdrait son M.
    .replace(/^\s*(MME|MLLE|MR|M)(\s*[.,]\s*|\s+)/, '')
    .replace(/[^A-Z]+/g, ' ')
    .trim();
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** `Mardi` → 2. `null` pour une valeur non fixée, `0` pour une valeur illisible. */
export function jourLu(v: string | null): number | null {
  if (!v) return null;
  const i = JOURS.indexOf(normaliserEntete(v));
  return i < 0 ? 0 : i + 1;
}

/** `12h00`, `12h`, `12:00`, `12h-13h` → `12:00`. `null` si non fixé, `''` si illisible. */
export function horaireLu(v: string | null): string | null {
  if (!v) return null;
  const m = /^(\d{1,2})\s*[h:]\s*(\d{2})?/i.exec(v.trim());
  if (!m || Number(m[1]) > 23) return '';
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
}

const MATIERES: Record<string, string> = {
  mathematiques: 'mathematiques',
  maths: 'mathematiques',
  physique: 'physique',
  chimie: 'chimie',
  francais: 'francais',
  anglais: 'anglais',
  'traduction et culture arabe': 'culture_arabe_et_traduction',
  'culture arabe et traduction': 'culture_arabe_et_traduction',
  'trad& culture': 'culture_arabe_et_traduction',
  'trad & culture': 'culture_arabe_et_traduction',
  // Les intitulés des colloscopes d'ECS (27 oct.) ; une matière ne dit pas sa filière.
  arabe: 'culture_arabe_et_traduction',
  'histoire geographie geopolitique': 'histoire_geographie_et_geopolitique',
  'histoire geographie et geopolitique': 'histoire_geographie_et_geopolitique',
  'histoire-geographie geopolitique': 'histoire_geographie_et_geopolitique',
  'histoire-geographie et geopolitique': 'histoire_geographie_et_geopolitique',
  'culture generale': 'culture_generale',
  'gestion et management': 'gestion_et_management',
  'economie et droit': 'economie_et_droit',
  informatique: 'informatique'
};

/** La matière du centre qu'un intitulé désigne, ou `null`. */
export function matiereLue(v: string): string | null {
  return MATIERES[normaliserEntete(v)] ?? null;
}
