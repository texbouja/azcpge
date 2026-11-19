/**
 * **Ce que la porte *Depuis Fichiers* lit** (0.13.3, 0.13.4) — ce qu'un écran
 * sait recevoir, et rien d'autre : la porte n'est pas un téléchargeur. Les
 * imports ; les pièces d'une publication — un PDF, une image, un document de
 * bureau.
 *
 * Pur, sans dépendance : l'écran et le serveur le lisent tous deux.
 */
export const FORMATS_DE_PIECE = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'] as const;
/** Le Markdown d'une publication : il ne se joint pas, il se lie *Sur site* (0.32.13). */
export const FORMAT_SUR_SITE = 'md';
/** **Un quiz** (0.68.4) : un `.quiz.json`, ou tout `.json` au format `azcpge.formulaire`, que la fenêtre *Publier* charge. */
export const FORMAT_DE_QUIZ = 'json';
/** Ce que les écrans de contenu reçoivent en plus : l'image vectorielle, le code des élèves (Mur, TIPE). */
export const FORMATS_DE_CONTENU = ['svg', 'py', 'ipynb'] as const;
export const FORMATS_D_IMPORT: readonly string[] = [...new Set(['xlsx', 'csv', 'vcf', 'ics', ...FORMATS_DE_PIECE, ...FORMATS_DE_CONTENU, FORMAT_SUR_SITE, FORMAT_DE_QUIZ])];
