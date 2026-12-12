import { eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { parametres } from '@/db/schema';

/**
 * **La configuration du centre — ce que le règlement décide, et que le code
 * ne devine pas.**
 *
 * Deux valeurs pour l'instant, et elles ont la même nature : ce sont des
 * règles de *ce* centre, pas des constantes du logiciel.
 *
 * - `fuseau` — où se trouve le centre. La règle du projet est stricte :
 *   aucun code ne porte de fuseau et aucun n'en emprunte. Il vient d'ici, et
 *   les fonctions d'horloge le prennent en argument.
 * - `delaiJustificationHeures` — sous combien de temps une absence peut
 *   encore se justifier. Le règlement dit quarante-huit heures ; il pourrait
 *   dire autre chose l'an prochain.
 *
 * **Rien ne se remplace par une valeur par défaut.** Écrire `?? 48` ou
 * `?? 'Africa/Casablanca'` remettrait dans le code exactement ce qu'on vient
 * d'en sortir, et le manque passerait inaperçu jusqu'au jour où il compterait.
 * Une configuration incomplète se dit.
 */
type Base = PostgresJsDatabase<typeof schema>;

export const CLE_FUSEAU = 'fuseau';
export const CLE_DELAI = 'delai_justification_heures';
export const CLE_SCAN_PAGES = 'scan_pages_max';
/** Le jour du lancement officiel (0107) : rien d'antérieur ne se réclame. */
export const CLE_MISE_EN_SERVICE = 'mise_en_service';
export const PAGES_DE_SCAN_PAR_DEFAUT = 5;
/**
 * **Les matières dont les colles gardent leurs notes brutes** (0.22.20) :
 * identifiants, séparés par des virgules. Les autres s'ajustent du biais de
 * leurs colleurs ; vide, toutes.
 */
export const CLE_COLLES_SANS_AJUSTEMENT = 'colles_sans_ajustement';
/**
 * **L'ajustement des colles, en marche ou non** (0.22.21) : `actif` ou
 * `inactif`. Inactif, aucun biais ne se mesure ni ne s'applique : la moyenne
 * de colles est celle des notes. Absente, la règle de 0.22.20 — actif.
 */
export const CLE_COLLES_AJUSTEMENT = 'colles_ajustement';
/**
 * **Ce qu'une dispense reprend** (0.04.15) : `matière dispensée:matière
 * reprise`, séparées par des virgules. La moyenne de la première est, pour
 * le dispensé, celle de la seconde. Vide : la matière sort de sa moyenne
 * générale (0.04.12).
 */
export const CLE_REPRISES_DE_DISPENSE = 'reprises_de_dispense';
/** Le nom du centre, tel qu'il signe une lettre (0.97) : le champ `[Nom de l’établissement]`. */
export const CLE_NOM_DU_CENTRE = 'nom_du_centre';

export class ConfigurationIncomplete extends Error {
  constructor(
    message: string,
    /** La clé qui manque ou qui ne se lit pas. */
    readonly cle: string
  ) {
    super(message);
    this.name = 'ConfigurationIncomplete';
  }
}

export interface ConfigurationDuCentre {
  fuseau: string;
  delaiJustificationHeures: number;
  /** Le nombre de pages d'un scan (0.27) — Sadik : cinq. */
  scanPagesMax: number;
  /**
   * Le jour mural de la mise en service (`AAAA-MM-JJ`) : *Mes tâches* ne
   * réclame rien d'antérieur. Nul : aucune borne.
   */
  miseEnService: string | null;
  /** Les matières dont les colles ne s'ajustent pas (0.22.20). */
  collesSansAjustement: string[];
  /** L'ajustement des colles par le biais des colleurs est en marche (0.22.21). */
  collesAjustement: boolean;
  /** Matière dispensée → matière dont elle reprend la moyenne (0.04.15). */
  reprisesDeDispense: Record<string, string>;
  /** Le nom du centre (0.97) ; nul : non déclaré. */
  nomDuCentre: string | null;
}

/** `chimie, anglais` → ['chimie', 'anglais']. Pur. */
export const listeDeMatieres = (valeur: unknown): string[] =>
  [...new Set(String(valeur ?? '').split(',').map((x) => x.trim()).filter(Boolean))].sort();

/** `inactif` coupe l'ajustement ; toute autre valeur, ou rien, le laisse en marche (0.22.20). Pur. */
export const ajustementLisible = (valeur: unknown): boolean => String(valeur ?? '').trim() !== 'inactif';

/** `culture_arabe_et_traduction:anglais` → { culture_arabe_et_traduction: 'anglais' }. Une paire illisible ou qui se reprend elle-même s'ignore. Pur. */
export function reprisesLisibles(valeur: unknown): Record<string, string> {
  const reprises: Record<string, string> = {};
  for (const paire of String(valeur ?? '').split(',')) {
    const [de, vers, ...reste] = paire.split(':').map((x) => x.trim());
    if (de && vers && !reste.length && de !== vers) reprises[de] = vers;
  }
  return reprises;
}

/** Un nombre de pages de scan lisible : de 1 à 20, ou rien. */
export function pagesDeScanLisibles(valeur: unknown): number | null {
  const n = typeof valeur === 'number' ? valeur : Number(String(valeur ?? '').trim());
  if (!Number.isInteger(n) || n < 1 || n > 20) return null;
  return n;
}

/**
 * Un délai lisible, ou rien.
 *
 * Bornes : au moins une heure — un délai nul rendrait toute absence
 * injustifiable dès sa saisie —, au plus un an. La borne haute n'est pas une
 * méfiance de saisie, c'est ce qui distingue « on allonge le délai » de « on
 * supprime la règle », qui n'est pas la même décision.
 */
export function delaiLisible(valeur: unknown): number | null {
  const n = typeof valeur === 'number' ? valeur : Number(String(valeur ?? '').trim());

  if (!Number.isInteger(n) || n < 1 || n > 8760) return null;

  return n;
}

/** Un jour mural `AAAA-MM-JJ`, ou rien. */
export function jourLisible(valeur: unknown): string | null {
  const jour = String(valeur ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour : null;
}

/** Un nom de fuseau que l'environnement sait résoudre, ou rien. */
export function fuseauLisible(valeur: unknown): string | null {
  const nom = String(valeur ?? '').trim();

  if (!nom) return null;

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: nom });
    return nom;
  } catch {
    // Un fuseau inventé ferait des instants faux sans jamais lever : mieux
    // vaut refuser la saisie que découvrir le décalage six mois plus tard.
    return null;
  }
}

/**
 * **La mise en service d'une personne** (Sadik, 11 nov. 2026) — un professeur
 * venu à la plateforme après le centre : *Mes tâches* ne lui réclame rien
 * d'antérieur à son propre départ. `mise_en_service:<personne>`, un jour
 * mural ; aucun écran ne l'écrit, comme celle du centre.
 */
export const cleDeMiseEnServiceDe = (personneId: string) => `${CLE_MISE_EN_SERVICE}:${personneId}`;

/** La plus tardive de deux mises en service, jours muraux ; `null` s'il n'y en a aucune. Pur. */
export function laPlusTardive(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

/** Ce que *Mes tâches* prend pour cette personne : la mise en service du centre, ou la sienne si elle est plus tardive. */
export async function miseEnServiceDeLaPersonne(base: Pick<Base, 'select'>, personneId: string, duCentre: string | null): Promise<string | null> {
  const [l] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, cleDeMiseEnServiceDe(personneId))).limit(1);
  return laPlusTardive(duCentre, jourLisible(l?.valeur));
}

export async function lireLaConfiguration(base: Pick<Base, 'select'>): Promise<ConfigurationDuCentre> {
  const lignes = await base
    .select({ cle: parametres.cle, valeur: parametres.valeur })
    .from(parametres)
    .where(inArray(parametres.cle, [CLE_FUSEAU, CLE_DELAI, CLE_SCAN_PAGES, CLE_MISE_EN_SERVICE, CLE_COLLES_SANS_AJUSTEMENT, CLE_COLLES_AJUSTEMENT, CLE_REPRISES_DE_DISPENSE, CLE_NOM_DU_CENTRE]));

  const par = new Map(lignes.map((l) => [l.cle, l.valeur]));

  const fuseau = fuseauLisible(par.get(CLE_FUSEAU));
  if (!fuseau) {
    throw new ConfigurationIncomplete('Le fuseau du centre n’est pas déclaré.', CLE_FUSEAU);
  }

  const delai = delaiLisible(par.get(CLE_DELAI));
  if (!delai) {
    throw new ConfigurationIncomplete('Le délai de justification n’est pas déclaré.', CLE_DELAI);
  }

  // Absent avant la migration 0093 : la valeur de Sadik, cinq — non une valeur
  // inventée, la décision même, que la migration pose ensuite en base.
  const scanPagesMax = pagesDeScanLisibles(par.get(CLE_SCAN_PAGES)) ?? PAGES_DE_SCAN_PAR_DEFAUT;

  return {
    fuseau,
    delaiJustificationHeures: delai,
    scanPagesMax,
    miseEnService: jourLisible(par.get(CLE_MISE_EN_SERVICE)),
    collesSansAjustement: listeDeMatieres(par.get(CLE_COLLES_SANS_AJUSTEMENT)),
    collesAjustement: ajustementLisible(par.get(CLE_COLLES_AJUSTEMENT)),
    reprisesDeDispense: reprisesLisibles(par.get(CLE_REPRISES_DE_DISPENSE)),
    nomDuCentre: String(par.get(CLE_NOM_DU_CENTRE) ?? '').trim() || null
  };
}
