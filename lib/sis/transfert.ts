/**
 * **Le transfert d'une classe — ce qu'il faut retirer, et à qui**
 * (chantier 0.04, règle 22).
 *
 * Une classe n'a qu'un professeur par matière et par année, et la base le
 * tient. Donner d'abord la classe au nouveau est donc **refusé** tant que
 * l'ancien l'a encore : l'ordre naturel ne marche pas.
 *
 * Le transfert doit être **un mouvement, pas deux**, sans quoi l'écran oblige
 * à défaire avant de faire, et l'on se retrouve un instant avec une classe
 * sans professeur — ou, pire, on oublie la seconde moitié du geste.
 *
 * Ce module ne touche à rien : il dit ce qu'il y aura à faire, la route
 * l'exécute en une transaction. C'est ce qui permet de l'éprouver sans base.
 */

/** `2026-2027` → le 1er septembre 2026, la rentrée. */
export const rentree = (annee: string) => `${annee.slice(0, 4)}-09-01`;

/** `2026-2027` → le 31 août 2027, le dernier jour qui appartient à l'année. */
export const fermeture = (annee: string) => `${annee.slice(5)}-08-31`;

/**
 * Une prise de charge hors de son année **n'a rien à border** : la frontière
 * qu'ouvre la clause tomberait avant la rentrée ou après la fermeture,
 * c'est-à-dire nulle part.
 */
export function depuisDansLAnnee(depuis: string, annee: string): boolean {
  return depuis >= rentree(annee) && depuis <= fermeture(annee);
}

/** Ce que la direction demande pour une paire. */
export interface Voulue {
  matiereId: string;
  classeId: string;
  /** `null` : la date n'est pas dite, et se déduira. */
  depuis: string | null;
  notesAnterieures: boolean;
}

/** Une affectation qui existe aujourd'hui, quelle que soit la personne. */
export interface Detenue {
  id: string;
  personneId: string;
  matiereId: string;
  classeId: string;
}

/** Une affectation que la personne éditée tient déjà, cette année. */
export interface Sienne {
  matiereId: string;
  classeId: string;
  depuis: string;
}

export interface Mouvement {
  /** Les affectations d'autrui à supprimer — le retrait du sortant. */
  aRetirer: string[];
  /** Ce qu'on prend à quelqu'un : l'effet large, qui devra s'annoncer. */
  reprises: Array<{ matiereId: string; classeId: string; sortantId: string }>;
  /** Ce qu'on pose pour la personne éditée, dates comprises. */
  aPoser: Array<{ matiereId: string; classeId: string; depuis: string; notesAnterieures: boolean }>;
}

const cle = (matiereId: string, classeId: string) => `${matiereId}|${classeId}`;

/**
 * Le mouvement complet, à exécuter d'un bloc.
 *
 * **Trois cas pour la date, et aucune inventée :**
 *
 * 1. la direction l'a dite — on la prend ;
 * 2. la personne tenait déjà cette paire — on garde la sienne, car réécrire
 *    l'année ne doit pas rajeunir une prise de charge et effacer la frontière
 *    d'un remplacement passé ;
 * 3. sinon : **aujourd'hui** si c'est une reprise, la **rentrée** si la paire
 *    était libre. Une paire libre n'a pas de passé à border.
 */
export function preparerLeMouvement(entree: {
  voulues: Voulue[];
  detenues: Detenue[];
  siennes: Sienne[];
  personneId: string;
  annee: string;
  aujourdhui: string;
}): Mouvement {
  const { voulues, detenues, siennes, personneId, annee, aujourdhui } = entree;

  const parPaire = new Map(detenues.map((d) => [cle(d.matiereId, d.classeId), d]));
  const dejaLa = new Map(siennes.map((s) => [cle(s.matiereId, s.classeId), s]));

  const aRetirer: string[] = [];
  const reprises: Mouvement['reprises'] = [];
  const aPoser: Mouvement['aPoser'] = [];

  for (const voulue of voulues) {
    const k = cle(voulue.matiereId, voulue.classeId);
    const detenteur = parPaire.get(k);
    const autrui = detenteur && detenteur.personneId !== personneId ? detenteur : undefined;

    if (autrui) {
      aRetirer.push(autrui.id);
      reprises.push({
        matiereId: voulue.matiereId,
        classeId: voulue.classeId,
        sortantId: autrui.personneId
      });
    }

    aPoser.push({
      matiereId: voulue.matiereId,
      classeId: voulue.classeId,
      depuis: voulue.depuis ?? dejaLa.get(k)?.depuis ?? (autrui ? aujourdhui : rentree(annee)),
      notesAnterieures: voulue.notesAnterieures
    });
  }

  return { aRetirer, reprises, aPoser };
}
