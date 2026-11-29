import { nomAffiche, normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import type { LigneImportee } from '@/lib/import/lecture';

/**
 * **Les notes d'une épreuve, sur le chemin commun** (chantier 0.13.1).
 *
 * Une carte par élève de l'épreuve. Saisir les remplit à la main ; importer
 * les remplit d'un fichier ; les deux aboutissent aux mêmes cartes, vérifiées
 * de la même façon, et un seul geste les écrit.
 *
 * - **Une cellule vide n'efface rien** : un fichier de dix notes laisse les
 *   vingt autres telles qu'elles sont.
 * - **`abs` dit une copie non rendue**, qui n'est pas un zéro (règle 5).
 * - **Le correcteur se prend dans la liste fermée** de l'épreuve (règle 26).
 * - **La note décidée** (0.13.8) : la direction seule fixe la note sur 20
 *   d'un absent ou d'un dispensé, qui n'ont pas de note brute ; elle vaut,
 *   rang compris. Un autre qui enregistre la feuille la laisse telle quelle.
 */
export interface EleveDeLEpreuve {
  personneId: string;
  code: string;
  nom: string;
  prenom: string;
  classe: string;
  /** Dispensé de la matière (0.04.12) : pas de copie, seulement une note décidée. */
  dispense?: boolean;
}

export interface NoteEnBase {
  valeur: string | null;
  absent: boolean;
  correcteurId: string | null;
  /** La note sur 20 fixée à la main (0.13.7), ou vide : elle se calcule. */
  sur20Fixee?: string | null;
}

export interface Correcteur {
  personneId: string;
  nom: string;
  prenom: string;
  email: string;
}

export interface ContexteNotes {
  eleves: EleveDeLEpreuve[];
  enBase: Map<string, NoteEnBase>;
  correcteurs: Correcteur[];
  /** Qui enregistre décide des notes des absents et des dispensés (la direction, 0.13.8). */
  decide?: boolean;
}

/** Le nom d'un correcteur tel que la carte le porte : « Prénom NOM ». */
export const nomDuCorrecteur = (c: Pick<Correcteur, 'prenom' | 'nom'>) => nomAffiche(c.prenom, c.nom);

const cle = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/** Le correcteur qu'une cellule désigne : son nom dans un ordre ou l'autre, ou son adresse. */
export function correcteurDe(texte: string, correcteurs: Correcteur[]): Correcteur | null {
  const k = cle(texte);
  if (!k) return null;
  return (
    correcteurs.find(
      (c) =>
        cle(`${c.prenom}${c.nom}`) === k ||
        cle(`${c.nom}${c.prenom}`) === k ||
        cle(c.email.split('@')[0]) === k ||
        cle(c.email) === k
    ) ?? null
  );
}

/** Une note telle que la carte l'écrit : `12.5`, `abs`, ou vide. */
export function noteAffichee(n: NoteEnBase | undefined): string {
  if (!n) return '';
  if (n.absent) return 'abs';
  return n.valeur === null ? '' : String(Number(n.valeur));
}

/** Les cartes de l'épreuve, telles que la base les connaît. */
export function cartesDeLaBase(ctx: ContexteNotes): LigneImportee[] {
  return ctx.eleves.map((e) => {
    const n = ctx.enBase.get(e.personneId);
    const correcteur = n?.correcteurId ? ctx.correcteurs.find((c) => c.personneId === n.correcteurId) : undefined;
    return {
      id: e.personneId,
      source: e.classe,
      valeurs: {
        id: e.code,
        nom: e.nom,
        prenom: e.prenom,
        note: noteAffichee(n),
        sur20: n?.sur20Fixee != null ? String(Number(n.sur20Fixee)) : '',
        correcteur: correcteur ? nomDuCorrecteur(correcteur) : ''
      }
    };
  });
}

/**
 * **Porte un fichier sur les cartes.** Chaque ligne retrouve son élève par
 * le code, sinon par le nom et le prénom, parmi les seuls élèves de
 * l'épreuve ; ses cellules non vides remplacent celles de la carte. Une ligne
 * sans élève devient une carte en erreur.
 */
export function porterLeFichier(
  cartes: LigneImportee[],
  fichier: LigneImportee[],
  ctx: ContexteNotes
): { cartes: LigneImportee[]; erreurs: Map<string, Record<string, string>> } {
  const parId = new Map(cartes.map((c) => [c.id, { ...c, valeurs: { ...c.valeurs } }]));
  const erreurs = new Map<string, Record<string, string>>();
  const deja = new Set<string>();
  const orphelines: LigneImportee[] = [];

  for (const ligne of fichier) {
    const code = (ligne.valeurs.id ?? '').trim();
    const nom = normaliserNom(ligne.valeurs.nom ?? '');
    const prenom = normaliserPrenom(ligne.valeurs.prenom ?? '');
    const eleve =
      (code && ctx.eleves.find((e) => e.code === code)) ||
      (nom && prenom && ctx.eleves.find((e) => cle(e.nom) === cle(nom) && cle(e.prenom) === cle(prenom))) ||
      undefined;

    if (!eleve) {
      const id = `fichier:${ligne.id}`;
      orphelines.push({ ...ligne, id });
      erreurs.set(id, { nom: 'hors_epreuve' });
      continue;
    }
    const carte = parId.get(eleve.personneId);
    if (!carte) continue;
    if (deja.has(eleve.personneId)) {
      erreurs.set(eleve.personneId, { ...(erreurs.get(eleve.personneId) ?? {}), nom: 'doublon_dans_le_fichier' });
    }
    deja.add(eleve.personneId);
    for (const k of ['note', 'correcteur']) {
      const v = (ligne.valeurs[k] ?? '').trim();
      if (v) carte.valeurs[k] = v;
    }
  }

  return { cartes: [...orphelines, ...parId.values()], erreurs };
}

export interface VerdictDeNote {
  id: string;
  nature: 'nouvelle' | 'maj' | 'inchangee';
  erreurs: Record<string, string>;
  /** Ce qui s'écrira, si la carte change quelque chose. */
  ecriture: { valeur: string | null; absent: boolean; correcteurId: string | null; sur20Fixee: string | null } | null;
  /** La ligne s'efface : la note décidée d'un dispensé, vidée (0.13.8). */
  efface?: boolean;
}

/** Vérifie les cartes contre le barème, la liste des correcteurs et la base. */
export function verifierLesNotes(
  cartes: LigneImportee[],
  ctx: ContexteNotes,
  bareme: number | null,
  dejaEnErreur: Map<string, Record<string, string>> = new Map()
): VerdictDeNote[] {
  const eleves = new Set(ctx.eleves.map((e) => e.personneId));
  const dispenses = new Set(ctx.eleves.filter((e) => e.dispense).map((e) => e.personneId));

  return cartes.map((carte) => {
    const erreurs: Record<string, string> = { ...(dejaEnErreur.get(carte.id) ?? {}) };
    if (!eleves.has(carte.id)) {
      if (!erreurs.nom) erreurs.nom = 'hors_epreuve';
      return { id: carte.id, nature: 'nouvelle', erreurs, ecriture: null };
    }

    const avant = ctx.enBase.get(carte.id);
    const brute = (carte.valeurs.note ?? '').trim().replace(',', '.');
    // La forme de la base (`14.50`) se ramène à celle de la carte (`14.5`) :
    // sans cela, une note intacte passerait pour changée.
    let valeur: string | null = avant?.valeur != null ? String(Number(avant.valeur)) : null;
    let absent = avant?.absent ?? false;

    // Un dispensé n'a pas de copie : ni note brute, ni absence (0.13.8).
    if (dispenses.has(carte.id) && brute) {
      erreurs.note = 'eleve_dispense';
    } else if (/^abs(ent)?$/i.test(brute)) {
      // Une cellule vide n'efface rien : la note en base demeure.
      absent = true;
      valeur = null;
    } else if (brute) {
      if (!/^\d+(\.\d{1,2})?$/.test(brute)) erreurs.note = 'note_invalide';
      else if (bareme !== null && Number(brute) > bareme) erreurs.note = 'note_hors_bareme';
      else {
        absent = false;
        valeur = String(Number(brute));
      }
    }

    let correcteurId = avant?.correcteurId ?? null;
    const texte = (carte.valeurs.correcteur ?? '').trim();
    if (texte) {
      const c = correcteurDe(texte, ctx.correcteurs);
      if (!c) erreurs.correcteur = 'correcteur_hors_liste';
      else correcteurId = c.personneId;
    }

    // **La note sur 20 fixée** (0.13.7) : la case vide la rend au calcul ; une
    // carte qui ne la porte pas (un fichier) la laisse telle qu'elle est.
    const fixeeAvant = avant?.sur20Fixee != null ? String(Number(avant.sur20Fixee)) : null;
    let sur20Fixee = fixeeAvant;
    if (carte.valeurs.sur20 !== undefined) {
      const s20 = carte.valeurs.sur20.trim().replace(',', '.');
      if (!s20) sur20Fixee = null;
      else if (!/^\d+(\.\d{1,2})?$/.test(s20) || Number(s20) > 20) erreurs.sur20 = 'note_sur20_invalide';
      else sur20Fixee = String(Number(s20));
    }
    // **Sans note brute** — absent, dispensé —, la note sur 20 est une note
    // décidée (0.13.8) : la direction seule la pose ou l'efface. Pour tout
    // autre, celle qui était décidée demeure, et une note brute qui arrive
    // la remplace.
    const sansCopie = absent || valeur === null;
    const decideeAvant = avant && (avant.absent || avant.valeur == null) ? fixeeAvant : null;
    if (!ctx.decide) sur20Fixee = sansCopie ? decideeAvant : decideeAvant !== null ? null : sur20Fixee;

    // Un correcteur sans note ne fait pas naître de ligne (règle 9).
    const rien = valeur === null && !absent && sur20Fixee === null;
    const change =
      !rien &&
      (!avant ||
        (avant.valeur == null ? null : String(Number(avant.valeur))) !== valeur ||
        avant.absent !== absent ||
        avant.correcteurId !== correcteurId ||
        fixeeAvant !== sur20Fixee);

    // Une ligne qui ne tenait que par sa note décidée, vidée, s'efface.
    const efface = rien && !!avant && !avant.absent && avant.valeur == null && fixeeAvant !== null;

    return {
      id: carte.id,
      nature: change || efface ? (avant ? 'maj' : 'nouvelle') : 'inchangee',
      erreurs,
      ecriture: change ? { valeur, absent, correcteurId, sur20Fixee } : null,
      ...(efface ? { efface: true } : {})
    };
  });
}
