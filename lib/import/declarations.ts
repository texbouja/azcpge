import type { DeclarationImport } from '@/lib/import/lecture';

/**
 * **Les actions d'import du SIS** — ce que chacune demande au fichier. La
 * vérification et l'écriture vivent au serveur (`lib/import/personnes.ts`).
 */
const MAIL = { cle: 'mail', entete: 'MAIL', alias: ['EMAIL', 'EMAILS', 'E-MAIL', 'COURRIEL', 'MAIL SECONDAIRE'], genre: 'donnee' } as const;
const NOM = { cle: 'nom', entete: 'NOM', genre: 'donnee', obligatoire: true } as const;
const PRENOM = { cle: 'prenom', entete: 'PRÉNOM', genre: 'donnee', obligatoire: true } as const;

/** La rentrée : des élèves, inscrits dans leur classe. */
export const IMPORT_RENTREE: DeclarationImport = {
  id: 'rentree',
  champs: [NOM, PRENOM, { cle: 'classe', entete: 'CLASSE', genre: 'donnee' }, MAIL],
  resume: ['nom', 'prenom', 'classe']
};

/**
 * Les candidats : ceux qui veulent entrer au centre, avec leur rang au
 * concours d'accès. Une classe renseignée en fait un élève.
 */
export const IMPORT_CANDIDATS: DeclarationImport = {
  id: 'candidats',
  champs: [
    NOM,
    PRENOM,
    MAIL,
    { cle: 'rang', entete: 'RANG', alias: ['RANG D’ADMISSION', "RANG D'ADMISSION", 'RANG CONCOURS'], genre: 'donnee' },
    { cle: 'classe', entete: 'CLASSE', genre: 'donnee' }
  ],
  resume: ['nom', 'prenom', 'rang']
};

export const IMPORTS: Record<string, DeclarationImport> = {
  rentree: IMPORT_RENTREE,
  candidats: IMPORT_CANDIDATS
};
