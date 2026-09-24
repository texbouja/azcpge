/**
 * **L'horloge du centre — et elle ne sait pas où elle est tant qu'on ne le lui
 * dit pas.**
 *
 * Le SIS stocke deux choses qui se ressemblent et qui n'ont rien à voir :
 *
 * - une **heure murale** — « mardi 8 h », ce que dit l'horloge du couloir.
 *   Elle n'appartient à aucun fuseau, et elle ne bouge pas quand le pays
 *   change d'heure ;
 * - un **instant** — le moment où quelque chose a eu lieu.
 *
 * Passer de l'une à l'autre demande de savoir **où**. Le centre le dit dans sa
 * configuration (`parametres.fuseau`), et ce module le prend **en argument** :
 * aucune de ces fonctions ne peut se rabattre en silence sur le fuseau de la
 * machine. C'est ce qui a coûté un décalage de deux heures sur trois mille
 * cinq cents séances au chantier 0.03 — une bibliothèque avait emprunté le
 * fuseau à notre place.
 *
 * Ici l'erreur serait plus discrète, donc pire : elle rendrait une poignée
 * d'absences injustifiables une heure trop tôt, deux fois par an, et
 * seulement autour des changements d'heure.
 */

/**
 * Le décalage d'un fuseau **à un instant donné**, en minutes.
 *
 * Il dépend de l'instant : le Maroc est à +1 jusqu'au 20 septembre 2026 à
 * 01 h UTC, et à 0 après. Demander « le décalage de Casablanca » sans dire
 * quand n'a pas de réponse.
 */
function decalage(instant: Date, fuseau: string): number {
  const morceaux = new Intl.DateTimeFormat('en-US', {
    timeZone: fuseau,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(instant);

  const valeur = (type: string) => Number(morceaux.find((m) => m.type === type)?.value ?? '0');

  // `% 24` : selon la version d'ICU, minuit se rend « 24 » plutôt que « 00 ».
  const mural = Date.UTC(
    valeur('year'),
    valeur('month') - 1,
    valeur('day'),
    valeur('hour') % 24,
    valeur('minute'),
    valeur('second')
  );

  return (mural - Math.floor(instant.getTime() / 1000) * 1000) / 60000;
}

const MORCEAUX = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

export class HeureIllisible extends Error {
  constructor(valeur: string) {
    super(`« ${valeur} » n'est pas une heure murale.`);
    this.name = 'HeureIllisible';
  }
}

/**
 * L'instant où une heure murale a lieu, dans le fuseau du centre.
 *
 * **Deux passes**, et ce n'est pas une précaution de style : le décalage
 * dépend de l'instant, et l'instant est ce qu'on cherche. La première passe
 * donne une approximation à une heure près, la seconde la corrige — ce qui ne
 * change quelque chose que les jours de bascule, c'est-à-dire exactement les
 * jours où l'on se tromperait.
 */
export function instantDeLHeureMurale(mural: string, fuseau: string): Date {
  const m = MORCEAUX.exec(mural);

  if (!m) throw new HeureIllisible(mural);

  const naif = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? '0'));

  const approche = new Date(naif - decalage(new Date(naif), fuseau) * 60000);

  return new Date(naif - decalage(approche, fuseau) * 60000);
}

/**
 * Le délai est-il écoulé depuis cette heure murale ?
 *
 * `maintenant` se passe aussi, pour la même raison que le fuseau : une
 * fonction qui lit l'horloge de la machine ne s'éprouve pas.
 */
export function delaiEcoule(
  mural: string,
  fuseau: string,
  heures: number,
  maintenant: Date
): boolean {
  return maintenant.getTime() > instantDeLHeureMurale(mural, fuseau).getTime() + heures * 3600000;
}

/** Ce qu'il reste avant l'échéance, en minutes. Négatif : elle est passée. */
export function minutesAvantEcheance(
  mural: string,
  fuseau: string,
  heures: number,
  maintenant: Date
): number {
  const echeance = instantDeLHeureMurale(mural, fuseau).getTime() + heures * 3600000;

  return Math.round((echeance - maintenant.getTime()) / 60000);
}

/**
 * Le jour du centre, en `AAAA-MM-JJ`.
 *
 * « Aujourd'hui » n'est pas le même partout : à minuit trente à Rabat, il est
 * déjà demain à Berlin. Une liste des « absences du jour » calculée sur
 * l'horloge de la machine sauterait un jour, ou le doublerait.
 */
export function jourDuCentre(maintenant: Date, fuseau: string): string {
  const morceaux = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuseau,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(maintenant);

  const valeur = (type: string) => morceaux.find((m) => m.type === type)?.value ?? '';

  return `${valeur('year')}-${valeur('month')}-${valeur('day')}`;
}

/**
 * L'heure murale du centre, en `AAAA-MM-JJTHH:MM` — ce que lit l'horloge du
 * couloir à cet instant. Une publication programmée se compare à elle.
 */
export function heureMuraleDuCentre(maintenant: Date, fuseau: string): string {
  const morceaux = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuseau,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).formatToParts(maintenant);

  const valeur = (type: string) => morceaux.find((m) => m.type === type)?.value ?? '';

  // `% 24` : selon la version d'ICU, minuit se rend « 24 ».
  const heure = String(Number(valeur('hour')) % 24).padStart(2, '0');
  return `${valeur('year')}-${valeur('month')}-${valeur('day')}T${heure}:${valeur('minute')}`;
}

/**
 * **L'année scolaire d'un jour mural** — « 2026-2027 » de septembre à août.
 *
 * Elle ne prend pas de fuseau, et c'est voulu : elle travaille sur un jour
 * déjà arrêté, que `jourDuCentre` a rendu. Lui passer un instant la ferait
 * dépendre d'une zone, et septembre commencerait une heure trop tôt.
 */
export function anneeScolaire(jour: string): string {
  const a = Number(jour.slice(0, 4));
  const m = Number(jour.slice(5, 7));

  return m >= 9 ? `${a}-${a + 1}` : `${a - 1}-${a}`;
}
