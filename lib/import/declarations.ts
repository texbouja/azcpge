import type { DeclarationImport } from '@/lib/import/lecture';

/**
 * **Les actions d'import du SIS** — ce que chacune demande au fichier. La
 * vérification et l'écriture vivent au serveur (`lib/import/personnes.ts`).
 */
const MAIL = { cle: 'mail', entete: 'MAIL', alias: ['EMAIL', 'EMAILS', 'E-MAIL', 'COURRIEL', 'MAIL SECONDAIRE'], genre: 'donnee' } as const;
const NOM = { cle: 'nom', entete: 'NOM', genre: 'donnee', obligatoire: true } as const;
const PRENOM = { cle: 'prenom', entete: 'PRÉNOM', genre: 'donnee', obligatoire: true } as const;
/** Le code d'inscription du centre : il reconnaît la personne, même mal orthographiée. */
const CODE = { cle: 'code', entete: 'CODE', alias: ['CODE INSCRIPTION', 'CODE D’INSCRIPTION', "CODE D'INSCRIPTION", 'ID INSCRIPTION', 'ID'], genre: 'identification' } as const;
/**
 * L'adresse du centre, quand le fichier la donne : elle désigne la personne
 * mieux que son nom. « ADRESSE » seule nommerait l'adresse postale, qui est un
 * champ du centre.
 */
const IDENTIFIANT = { cle: 'identifiant', entete: 'ADRESSE DU CENTRE', alias: ['IDENTIFIANT', 'EMAIL DU CENTRE'], genre: 'identification' } as const;

/**
 * Le groupe de colle (chantier 0.22) : un champ de l'inscription, comme le
 * groupe de TP. Le colloscope du centre écrit l'en-tête au pluriel.
 */
const GROUPE_COLLE = { cle: 'groupe_colle', entete: 'GROUPE DE COLLE', alias: ['GROUPE DE COLLES', 'GROUPE COLLE', 'GROUPE COLLES'], genre: 'donnee' } as const;

/**
 * Les élèves, inscrits dans leur classe (0.13.2). Une personne **nouvelle**
 * entre par sa classe, sans passer par les candidats : sans elle, sa ligne est
 * en erreur. La colonne n'est pas exigée à l'en-tête (0.22) : une mise à jour
 * — le groupe de colle d'élèves déjà inscrits — n'a pas à la répéter.
 */
export const IMPORT_ELEVES: DeclarationImport = {
  id: 'eleves',
  champs: [CODE, IDENTIFIANT, NOM, PRENOM, { cle: 'classe', entete: 'CLASSE', genre: 'donnee' }, MAIL, GROUPE_COLLE],
  resume: ['nom', 'prenom', 'classe']
};

/**
 * Les candidats : ceux qui veulent entrer au centre, avec leur rang au
 * concours d'accès. Une classe renseignée en fait un élève.
 */
export const IMPORT_CANDIDATS: DeclarationImport = {
  id: 'candidats',
  champs: [
    CODE,
    IDENTIFIANT,
    NOM,
    PRENOM,
    MAIL,
    { cle: 'rang', entete: 'RANG', alias: ['RANG D’ADMISSION', "RANG D'ADMISSION", 'RANG CONCOURS'], genre: 'donnee' },
    { cle: 'classe', entete: 'CLASSE', genre: 'donnee' }
  ],
  resume: ['nom', 'prenom', 'rang']
};

/**
 * **Les notes d'une épreuve** (chantier 0.13.1) : saisies à la main ou lues
 * d'un fichier préparé hors de la plateforme, elles aboutissent aux mêmes
 * cartes. L'élève se retrouve par son code, sinon par son nom et son prénom,
 * parmi les seuls élèves de l'épreuve.
 */
export const IMPORT_NOTES: DeclarationImport = {
  id: 'notes',
  champs: [
    { ...CODE, cle: 'id' },
    { ...NOM, obligatoire: false, genre: 'identification' },
    { ...PRENOM, obligatoire: false, genre: 'identification' },
    { cle: 'note', entete: 'NOTE', genre: 'donnee', obligatoire: true },
    { cle: 'correcteur', entete: 'CORRECTEUR', genre: 'donnee' }
  ],
  resume: ['nom', 'prenom']
};

/**
 * **Les groupes** (chantier 0.14, lot 8) — de colle, de TP, de simulation de
 * l'oral : `ID | NOM | PRÉNOM | CLASSE | GROUPE`. L'élève se retrouve par son
 * ID (le code d'inscription), sinon par son nom et son prénom.
 */
export const IMPORT_GROUPES: DeclarationImport = {
  id: 'groupes',
  champs: [
    { ...CODE, cle: 'id' },
    { ...NOM, obligatoire: false, genre: 'identification' },
    { ...PRENOM, obligatoire: false, genre: 'identification' },
    { cle: 'classe', entete: 'CLASSE', genre: 'donnee', obligatoire: true },
    {
      cle: 'groupe',
      entete: 'GROUPE',
      alias: ['GROUPES', 'GROUPE DE COLLE', 'GROUPE DE COLLES', 'GROUPE DE TP', 'GROUPE TP', 'GROUPE DE SIMULATION'],
      genre: 'donnee',
      obligatoire: true
    }
  ],
  resume: ['nom', 'prenom', 'classe', 'groupe']
};

export const IMPORTS: Record<string, DeclarationImport> = {
  eleves: IMPORT_ELEVES,
  candidats: IMPORT_CANDIDATS
};
