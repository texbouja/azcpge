/**
 * **L'import des formulaires** (chantier 0.68.3) — le format
 * `azcpge.formulaire`, version 1, et sa traduction en définition SurveyJS ;
 * **l'export** (0.68.4), la traduction inverse : ce qu'on exporte se
 * réimporte à l'identique.
 *
 * Un format à nous, aux clés françaises : un modèle d'IA le suit sans
 * connaître SurveyJS (voir `guide-import.ts`). La règle est stricte — une clé
 * inconnue est une erreur — et chaque erreur dit son chemin, pour qu'on la
 * corrige. Pure : l'aperçu de l'écran et le serveur, qui seul fait foi,
 * l'emploient tous deux.
 */
import { questionsDe, type Definition, type Question } from '@/lib/formulaires/questions';

export const FORMAT = 'azcpge.formulaire';
export const VERSION = 1;
export const FORMULAIRES_MAX = 50;
export const QUESTIONS_MAX = 200;
export const OCTETS_MAX = 2 * 1024 * 1024;

export const TYPES_IMPORT = ['choix_unique', 'choix_multiple', 'vrai_faux', 'nombre', 'texte_court', 'texte_long', 'echelle', 'classement'] as const;
export type TypeImporte = (typeof TYPES_IMPORT)[number];

/** Ce qu'un formulaire importé devient : sa nature, et le corps d'une création (comme l'écrit l'éditeur). */
export interface FormulaireImporte {
  nature: 'quiz' | 'sondage';
  corps: {
    titre: string;
    description: string | null;
    prerequis: string | null;
    anonyme: boolean;
    modifiable: boolean;
    correction: 'aussitot' | 'a_la_fermeture' | 'jamais';
    ouvreLe: string | null;
    fermeLe: string | null;
    definition: Definition;
  };
}
export type Lecture = { ok: true; formulaire: FormulaireImporte } | { ok: false; erreurs: string[] };

const CLES_FORMULAIRE = ['format', 'version', 'nature', 'titre', 'description', 'prerequis', 'correction', 'modifiable', 'anonyme', 'ouvre_le', 'ferme_le', 'questions'];
const CLES_QUESTION = ['type', 'nom', 'enonce', 'choix', 'reponse', 'points', 'tolerance', 'obligatoire', 'min', 'max'];
const MURAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const NOM = /^[a-z][a-z0-9_]{0,40}$/;
const CORRECTIONS = ['aussitot', 'a_la_fermeture', 'jamais'] as const;
/** Ce qui se corrige : une bonne réponse a un sens. */
const AVEC_REPONSE: TypeImporte[] = ['choix_unique', 'choix_multiple', 'vrai_faux', 'nombre', 'texte_court'];
const AVEC_CHOIX: TypeImporte[] = ['choix_unique', 'choix_multiple', 'classement'];

const estObjet = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const texte = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

/** **Un formulaire** du format, lu, vérifié, traduit. `enveloppe` : il vient d'une liste qui porte déjà le format. */
export function lireUnFormulaire(brut: unknown, enveloppe = false): Lecture {
  const erreurs: string[] = [];
  const e = (chemin: string, message: string) => erreurs.push(`${chemin} : ${message}`);
  if (!estObjet(brut)) return { ok: false, erreurs: ['le formulaire doit être un objet JSON'] };
  for (const cle of Object.keys(brut)) if (!CLES_FORMULAIRE.includes(cle)) e(cle, 'clé inconnue');
  if (!enveloppe || brut.format !== undefined) {
    if (brut.format !== FORMAT) e('format', `doit valoir « ${FORMAT} »`);
    if (brut.version !== VERSION) e('version', `doit valoir ${VERSION}`);
  }
  const nature = brut.nature;
  if (nature !== 'quiz' && nature !== 'sondage') e('nature', '« quiz » ou « sondage »');
  const quiz = nature === 'quiz';
  const titre = texte(brut.titre);
  if (!titre) e('titre', 'manquant');
  else if (titre.length > 200) e('titre', '200 caractères au plus');

  const facultatif = (cle: string, max: number) => {
    if (brut[cle] === undefined || brut[cle] === null) return null;
    if (typeof brut[cle] !== 'string') return e(cle, 'doit être un texte'), null;
    if (!quiz) return e(cle, 'réservé à un quiz'), null;
    const t = texte(brut[cle]);
    if (t.length > max) e(cle, `${max} caractères au plus`);
    return t || null;
  };
  const description = facultatif('description', 4000);
  const prerequis = facultatif('prerequis', 4000);

  const booleen = (cle: string, defaut: boolean) => {
    if (brut[cle] === undefined) return defaut;
    if (typeof brut[cle] !== 'boolean') return e(cle, 'true ou false'), defaut;
    return brut[cle] as boolean;
  };
  if (quiz && brut.anonyme !== undefined) e('anonyme', 'réservé à un sondage');
  const anonyme = quiz ? false : booleen('anonyme', false);
  const modifiable = booleen('modifiable', !quiz) && !anonyme;
  let correction: FormulaireImporte['corps']['correction'] = 'a_la_fermeture';
  if (brut.correction !== undefined) {
    if (!quiz) e('correction', 'réservé à un quiz');
    else if (!(CORRECTIONS as readonly unknown[]).includes(brut.correction)) e('correction', '« aussitot », « a_la_fermeture » ou « jamais »');
    else correction = brut.correction as typeof correction;
  }
  const heure = (cle: string) => {
    const v = brut[cle];
    if (v === undefined || v === null || v === '') return null;
    if (typeof v !== 'string' || !MURAL.test(v)) return e(cle, 'au format « AAAA-MM-JJTHH:MM »'), null;
    return v;
  };
  const ouvreLe = heure('ouvre_le');
  const fermeLe = heure('ferme_le');
  if (ouvreLe && fermeLe && fermeLe <= ouvreLe) e('ferme_le', 'doit suivre ouvre_le');

  const questions: Question[] = [];
  if (!Array.isArray(brut.questions) || !brut.questions.length) e('questions', 'une liste d’au moins une question');
  else if (brut.questions.length > QUESTIONS_MAX) e('questions', `${QUESTIONS_MAX} au plus`);
  else {
    const noms = new Set<string>();
    brut.questions.forEach((q, i) => {
      const c = `questions[${i}]`;
      const lue = lireUneQuestion(q, quiz, (sous, m) => e(sous ? `${c}.${sous}` : c, m));
      if (!lue) return;
      if (lue.name && noms.has(lue.name)) e(`${c}.nom`, `« ${lue.name} » déjà pris`);
      if (lue.name) noms.add(lue.name);
      questions.push(lue);
    });
    // Un nom pour chaque question qui n'en porte pas : q1, q2… sans reprendre un nom pris.
    let n = 0;
    for (const q of questions) {
      if (q.name) continue;
      do n++;
      while (noms.has(`q${n}`));
      q.name = `q${n}`;
      noms.add(q.name);
    }
  }

  if (erreurs.length) return { ok: false, erreurs };
  return {
    ok: true,
    formulaire: {
      nature: quiz ? 'quiz' : 'sondage',
      corps: { titre, description, prerequis, anonyme, modifiable, correction, ouvreLe, fermeLe, definition: { elements: questions } },
    },
  };
}

/** Une question du format, traduite en question SurveyJS ; `null` si elle est fautive (les erreurs sont dites). */
function lireUneQuestion(brut: unknown, quiz: boolean, e: (chemin: string, message: string) => void): Question | null {
  if (!estObjet(brut)) return e('', 'doit être un objet'), null;
  const avant = { n: 0 };
  const err = (c: string, m: string) => {
    avant.n++;
    e(c, m);
  };
  for (const cle of Object.keys(brut)) if (!CLES_QUESTION.includes(cle)) err(cle, 'clé inconnue');
  const type = brut.type as TypeImporte;
  if (!(TYPES_IMPORT as readonly unknown[]).includes(type)) return err('type', `l’un de : ${TYPES_IMPORT.join(', ')}`), null;
  const enonce = texte(brut.enonce);
  if (!enonce) err('enonce', 'manquant');
  else if (enonce.length > 4000) err('enonce', '4000 caractères au plus');
  let name: string | undefined;
  if (brut.nom !== undefined) {
    if (typeof brut.nom !== 'string' || !NOM.test(brut.nom)) err('nom', 'lettres minuscules, chiffres et « _ », une lettre en tête');
    else name = brut.nom;
  }
  const obligatoire = brut.obligatoire === undefined ? quiz : brut.obligatoire;
  if (typeof obligatoire !== 'boolean') err('obligatoire', 'true ou false');

  let choix: string[] = [];
  if (AVEC_CHOIX.includes(type)) {
    if (!Array.isArray(brut.choix) || brut.choix.length < 2 || brut.choix.length > 20) err('choix', 'une liste de 2 à 20 textes');
    else {
      // Gardés tels qu'écrits : les copies déjà rendues portent ces valeurs, espaces comprises (0.68.4).
      choix = brut.choix.map((x) => (typeof x === 'string' ? x : ''));
      choix.forEach((x, j) => {
        if (!x.trim()) err(`choix[${j}]`, 'un texte non vide');
        else if (x.length > 500) err(`choix[${j}]`, '500 caractères au plus');
      });
      if (new Set(choix.map((x) => x.trim())).size !== choix.length) err('choix', 'deux choix identiques');
    }
  } else if (brut.choix !== undefined) err('choix', `sans objet pour « ${type} »`);

  // La bonne réponse : un quiz, un type qui se corrige. Un choix se reconnaît aux espaces près.
  const choixDe = (x: string) => choix.find((c) => c === x) ?? choix.find((c) => c.trim() === x.trim());
  let reponse: unknown;
  if (brut.reponse !== undefined) {
    if (!quiz) err('reponse', 'un sondage n’a pas de bonne réponse');
    else if (!AVEC_REPONSE.includes(type)) err('reponse', `sans objet pour « ${type} »`);
    else if (type === 'choix_unique') {
      const juste = typeof brut.reponse === 'string' ? choixDe(brut.reponse) : undefined;
      if (juste === undefined) err('reponse', `« ${String(brut.reponse)} » n’est pas parmi les choix`);
      else reponse = juste;
    } else if (type === 'choix_multiple') {
      const l = Array.isArray(brut.reponse) ? brut.reponse.map((x) => (typeof x === 'string' ? x : '')) : null;
      if (!l || !l.length) err('reponse', 'une liste non vide de choix');
      else {
        const hors = l.filter((x) => choixDe(x) === undefined);
        if (hors.length) err('reponse', `pas parmi les choix : ${hors.map((x) => `« ${x.trim()} »`).join(', ')}`);
        else {
          const justes = new Set(l.map(choixDe));
          reponse = choix.filter((x) => justes.has(x));
        }
      }
    } else if (type === 'vrai_faux') {
      if (typeof brut.reponse !== 'boolean') err('reponse', 'true ou false');
      else reponse = brut.reponse;
    } else if (type === 'nombre') {
      if (typeof brut.reponse !== 'number' || !Number.isFinite(brut.reponse)) err('reponse', 'un nombre (un point décimal, pas de guillemets)');
      else reponse = brut.reponse;
    } else if (type === 'texte_court') {
      if (typeof brut.reponse !== 'string' || !brut.reponse.trim()) err('reponse', 'un texte non vide');
      else reponse = brut.reponse.trim();
    }
  } else if (quiz && type === 'nombre' && brut.tolerance !== undefined) err('reponse', 'manquante, alors qu’une tolérance est donnée');

  let points: number | undefined;
  if (brut.points !== undefined) {
    if (!quiz) err('points', 'réservé à un quiz');
    else if (reponse === undefined) err('points', 'sans bonne réponse, la question ne compte pas');
    else if (typeof brut.points !== 'number' || !(brut.points > 0) || brut.points > 100) err('points', 'un nombre positif, 100 au plus');
    else points = brut.points;
  }
  let tolerance: number | undefined;
  if (brut.tolerance !== undefined) {
    if (type !== 'nombre') err('tolerance', 'réservée à « nombre »');
    else if (typeof brut.tolerance !== 'number' || brut.tolerance < 0) err('tolerance', 'un nombre positif ou nul');
    else tolerance = brut.tolerance;
  }
  let min = 1;
  let max = 5;
  if (brut.min !== undefined || brut.max !== undefined) {
    if (type !== 'echelle') err(brut.min !== undefined ? 'min' : 'max', 'réservés à « echelle »');
    else {
      min = brut.min === undefined ? 1 : (brut.min as number);
      max = brut.max === undefined ? 5 : (brut.max as number);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min >= max || max - min > 20) err('max', 'deux entiers, min < max, 20 d’écart au plus');
    }
  }
  if (avant.n) return null;

  const base: Question = { type: '', name: name ?? '', title: enonce, ...(obligatoire ? { isRequired: true } : {}) };
  const avec = (x: Partial<Question>): Question => {
    const q = { ...base, ...x } as Question;
    if (reponse !== undefined) q.correctAnswer = reponse;
    if (points !== undefined) q.points = points;
    return q;
  };
  switch (type) {
    case 'choix_unique':
      return avec({ type: 'radiogroup', choices: choix });
    case 'choix_multiple':
      return avec({ type: 'checkbox', choices: choix });
    case 'classement':
      return avec({ type: 'ranking', choices: choix });
    case 'vrai_faux':
      return avec({ type: 'boolean', labelTrue: 'Vrai', labelFalse: 'Faux' });
    case 'nombre':
      return avec({ type: 'text', inputType: 'number', ...(tolerance !== undefined ? { tolerance } : {}) });
    case 'texte_court':
      return avec({ type: 'text' });
    case 'texte_long':
      return avec({ type: 'comment' });
    case 'echelle':
      return avec({ type: 'rating', rateMin: min, rateMax: max });
  }
}

/** Ce qu'un fichier contient : des formulaires bruts, à lire un à un. */
export type Contenu = { ok: true; formulaires: Array<{ brut: unknown; enveloppe: boolean }> } | { ok: false; erreur: string };

/** **Un fichier JSON** : un formulaire, ou `{ format, version, formulaires: [...] }`. */
export function lireLeFichier(texteDuFichier: string): Contenu {
  let objet: unknown;
  try {
    objet = JSON.parse(texteDuFichier);
  } catch (err) {
    return { ok: false, erreur: `JSON illisible : ${err instanceof Error ? err.message : String(err)}` };
  }
  if (estObjet(objet) && Array.isArray(objet.formulaires)) {
    const autres = Object.keys(objet).filter((k) => !['format', 'version', 'formulaires'].includes(k));
    if (autres.length) return { ok: false, erreur: `clés inconnues : ${autres.join(', ')}` };
    if (objet.format !== FORMAT || objet.version !== VERSION) return { ok: false, erreur: `format : doit valoir « ${FORMAT} », version ${VERSION}` };
    if (!objet.formulaires.length || objet.formulaires.length > FORMULAIRES_MAX) return { ok: false, erreur: `formulaires : de 1 à ${FORMULAIRES_MAX}` };
    return { ok: true, formulaires: objet.formulaires.map((brut) => ({ brut, enveloppe: true })) };
  }
  return { ok: true, formulaires: [{ brut: objet, enveloppe: false }] };
}

/** Ce que l'export lit : la nature et le corps, comme l'éditeur les tient (heures murales). */
export type AExporter = FormulaireImporte['corps'] & { nature: 'quiz' | 'sondage' };

const VERS_LE_FORMAT: Record<string, TypeImporte> = {
  radiogroup: 'choix_unique',
  checkbox: 'choix_multiple',
  ranking: 'classement',
  boolean: 'vrai_faux',
  comment: 'texte_long',
  rating: 'echelle',
};
/** Ce que la traduction porte déjà, ou que l'import repose de lui-même. */
const PROPRIETES_TRADUITES = new Set(['type', 'name', 'title', 'isRequired', 'choices', 'correctAnswer', 'points', 'tolerance', 'inputType', 'rateMin', 'rateMax', 'labelTrue', 'labelFalse']);

/**
 * **Un formulaire, au format** (0.68.4) — l'inverse de `lireUnFormulaire` :
 * les clés par défaut sont tues, les noms des questions gardés (les copies
 * s'y rattachent). `ecartes` dit, par son chemin, ce que le format ne porte
 * pas : une propriété SurveyJS posée hors de l'éditeur. Pur.
 */
export function ecrireUnFormulaire(f: AExporter): { objet: Record<string, unknown>; ecartes: string[] } {
  const quiz = f.nature === 'quiz';
  const ecartes: string[] = [];
  const objet: Record<string, unknown> = { format: FORMAT, version: VERSION, nature: f.nature, titre: f.titre };
  if (quiz && f.description?.trim()) objet.description = f.description.trim();
  if (quiz && f.prerequis?.trim()) objet.prerequis = f.prerequis.trim();
  if (quiz) objet.correction = f.correction;
  if (!quiz && f.anonyme) objet.anonyme = true;
  if (f.modifiable !== !quiz && !f.anonyme) objet.modifiable = f.modifiable;
  if (f.ouvreLe) objet.ouvre_le = f.ouvreLe.slice(0, 16);
  if (f.fermeLe) objet.ferme_le = f.fermeLe.slice(0, 16);
  objet.questions = questionsDe(f.definition).map((q, i) => {
    const c = `questions[${i}]`;
    const type: TypeImporte = q.type === 'text' ? (q.inputType === 'number' ? 'nombre' : 'texte_court') : VERS_LE_FORMAT[q.type];
    if (!type) {
      ecartes.push(`${c}.type : « ${q.type} »`);
      return { type: 'texte_long', nom: q.name, enonce: String(q.title ?? '') };
    }
    const sortie: Record<string, unknown> = { type, nom: q.name, enonce: String(q.title ?? q.name) };
    if (AVEC_CHOIX.includes(type)) {
      sortie.choix = ((q.choices as unknown[] | undefined) ?? []).map((x, j) => {
        if (typeof x === 'string') return x;
        const o = x as { value?: unknown; text?: unknown };
        if (o?.text !== undefined && o.text !== o.value) ecartes.push(`${c}.choix[${j}] : texte affiché`);
        return String(o?.value ?? '');
      });
    }
    if (quiz && AVEC_REPONSE.includes(type) && q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== '') {
      const n = Number(q.correctAnswer);
      sortie.reponse = type === 'nombre' && Number.isFinite(n) ? n : q.correctAnswer;
      if (q.points !== undefined) sortie.points = Number(q.points);
    }
    if (type === 'nombre' && typeof q.tolerance === 'number') sortie.tolerance = q.tolerance;
    if (type === 'echelle') {
      if (q.rateMin !== undefined && q.rateMin !== 1) sortie.min = q.rateMin;
      if (q.rateMax !== undefined && q.rateMax !== 5) sortie.max = q.rateMax;
    }
    if (!!q.isRequired !== quiz) sortie.obligatoire = !!q.isRequired;
    for (const cle of Object.keys(q)) if (!PROPRIETES_TRADUITES.has(cle)) ecartes.push(`${c}.${cle}`);
    return sortie;
  });
  return { objet, ecartes };
}

/** Le nom du fichier exporté : le titre, sans ce qu'un système de fichiers refuse ; `.quiz.json` ou `.sondage.json`. Pur. */
export function nomDuFichierExporte(titre: string, nature: 'quiz' | 'sondage'): string {
  const propre = [...titre].map((c) => (c.charCodeAt(0) < 32 ? ' ' : c)).join('').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'formulaire';
  return `${propre}.${nature}.json`;
}
