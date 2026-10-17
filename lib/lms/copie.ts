import { createHash } from 'node:crypto';

/**
 * **La copie de Files, source des écrans du Mur** (chantier 0.61) — les
 * programmes et les témoignages du dépôt y sont posés, puis s'y corrigent.
 * La tâche de la nuit décide fichier par fichier, sur trois textes : celui
 * du dépôt, celui de Files, et l'empreinte du texte du dépôt qui l'a posé.
 */
export const empreinte = (texte: string) => createHash('sha256').update(texte, 'utf8').digest('hex');

export type Geste =
  /** Absent de Files : le poser. */
  | 'poser'
  /** Identique au dépôt : rien, l'empreinte s'aligne si besoin. */
  | 'aligner'
  /** Personne n'y a touché, le dépôt a changé : le remplacer. */
  | 'remplacer'
  /** Corrigé sur la plateforme : le garder. */
  | 'garder'
  /** Corrigé sur la plateforme, et le dépôt a changé aussi : le garder, et le dire. */
  | 'conflit';

/** **Que faire d'un fichier** — `files` nul : absent. Pur. */
export function geste(depot: string, files: string | null, posee: string | null): Geste {
  if (files === null) return 'poser';
  if (files === depot) return 'aligner';
  // Posé avant 0.61, sans empreinte : personne n'a pu le corriger — l'éditeur
  // l'ouvrait en lecture, et la nuit remettait le dépôt. Une différence est le
  // dépôt qui a avancé depuis la dernière copie.
  if (posee === null) return 'remplacer';
  if (empreinte(files) === posee) return 'remplacer';
  return empreinte(depot) === posee ? 'garder' : 'conflit';
}
