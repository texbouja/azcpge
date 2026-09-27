import { and, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { attributsValeurs, classes, inscriptions, personnes } from '@/db/schema';
import { adresseProposee } from '@/lib/sis/adresse';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { NON_PERSONNES, normaliserClasse } from '@/lib/sis/import-csv';
import type { LigneImportee } from '@/lib/import/lecture';
import { groupeDeColle } from '@/lib/sis/groupe-colle';
import { groupeDeColleDeLInscription, poserLeGroupeDeColle } from '@/lib/sis/groupes-de-colle';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Importer des personnes : créer, ou mettre à jour** — la rentrée et les
 * candidats (chantier 0.13, lots 2 et 6).
 *
 * Chaque ligne retrouve sa personne par le plus sûr de ce qu'elle porte : le
 * **code d'inscription**, sinon l'**adresse du centre**, sinon le **nom et le
 * prénom** par l'adresse qu'ils forment. Elle dit alors ce qu'elle fera :
 * créer (`nouvelle`), mettre à jour en montrant l'écart (`maj`), ou rien
 * (`inchangee`).
 *
 * - **Une cellule vide n'efface rien** : elle dit « pas d'information ».
 * - **La classe ne se change pas par import** : sans inscription de l'année,
 *   elle inscrit ; inscrite ailleurs, la ligne est en erreur.
 * - **Le code reconnaît, l'adresse connecte** : un code différent derrière
 *   la même adresse, c'est un homonyme — une personne nouvelle, à l'adresse
 *   suffixée. Sans code, la carte montre la personne trouvée, et un geste
 *   (`nouvelle`) en fait une autre.
 * - **Une adresse ne change jamais** : même quand le code corrige le nom.
 * - **Le groupe de colle vit sur l'inscription de l'année** (0.22) : sans
 *   inscription, ni dans la base ni dans la ligne, il n'a pas où se poser.
 */
export interface PersonneConnue {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  mail: string;
  statut: string;
  code: string;
  rang: string;
  /** Sa classe de l'année, si elle est inscrite. */
  classe: { id: string; nom: string } | null;
  /** Son groupe de colle de l'année, vide sans inscription ou sans groupe. */
  groupeColle: string;
}

export interface ContextePersonnes {
  domaine: string;
  anneeCourante: string;
  /** Les classes de l'année, par nom normalisé. */
  classes: Map<string, { id: string; nom: string; annee: string; anneeDeCycle: number }>;
  parEmail: Map<string, PersonneConnue>;
  parCode: Map<string, PersonneConnue>;
}

export type Nature = 'nouvelle' | 'maj' | 'inchangee';

export interface Changement {
  cle: string;
  avant: string;
  apres: string;
}

export interface Propre {
  nom: string;
  prenom: string;
  email: string;
  classe: string;
  mail: string;
  rang: string;
  code: string;
  groupeColle: string;
}

export interface Verdict {
  id: string;
  nature: Nature;
  /** Champ → motif ; vide quand la ligne est prête. */
  erreurs: Record<string, string>;
  /** Ce qui s'écrira, conformé. */
  propre: Propre;
  /** La personne trouvée, pour une mise à jour. */
  trouvee: (Omit<PersonneConnue, 'classe' | 'id' | 'statut' | 'groupeColle'> & { classe: string; groupe_colle: string }) | null;
  changements: Changement[];
  /** Trouvée par son nom seul : le geste « personne nouvelle » est offert. */
  ambigue: boolean;
  personneId: string | null;
}

export type LigneDePersonne = LigneImportee & { nouvelle?: boolean };

const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** La première adresse libre : `elamrani.ali@`, puis `elamrani.ali2@`… */
export function adresseLibre(formee: string, prises: (adresse: string) => boolean): string {
  if (!prises(formee)) return formee;
  const [local, domaine] = formee.split('@');
  for (let n = 2; ; n++) if (!prises(`${local}${n}@${domaine}`)) return `${local}${n}@${domaine}`;
}

/**
 * `classeRequise` : l'import des élèves (0.13.2) — une personne nouvelle y
 * entre par sa classe, faute de quoi elle serait un candidat.
 */
export function verifierPersonnes(
  lignes: LigneDePersonne[],
  ctx: ContextePersonnes,
  avecRang: boolean,
  classeRequise = false
): Verdict[] {
  const attribuees = new Set<string>();
  const vues = new Set<string>();

  return lignes.map((ligne) => {
    const v = ligne.valeurs;
    const nom = normaliserNom(v.nom ?? '');
    const prenom = normaliserPrenom(v.prenom ?? '');
    const classe = (v.classe ?? '').trim();
    const mail = (v.mail ?? '').trim();
    const rang = avecRang ? (v.rang ?? '').trim() : '';
    const code = (v.code ?? '').trim();
    const identifiant = (v.identifiant ?? '').trim().toLowerCase();
    const erreurs: Record<string, string> = {};
    const lu = groupeDeColle(v.groupe_colle ?? '');
    const groupeColle = lu.ok ? (lu.valeur ?? '') : '';
    if (!lu.ok) erreurs.groupe_colle = 'groupe_colle_invalide';
    const formee = nom && prenom ? adresseProposee(prenom, nom, ctx.domaine) : '';

    // ------------------------------------------------ qui est-ce ?
    let cible: PersonneConnue | undefined;
    let parCode = false;
    if (code && ctx.parCode.has(code)) {
      cible = ctx.parCode.get(code);
      parCode = true;
    } else if (identifiant) {
      cible = ctx.parEmail.get(identifiant);
      if (cible?.code && code && cible.code !== code) erreurs.code = 'code_d_une_autre_personne';
    } else if (formee && !ligne.nouvelle) {
      const homonyme = ctx.parEmail.get(formee);
      // Un code différent derrière la même adresse : ce n'est pas elle.
      if (homonyme && !(code && homonyme.code && homonyme.code !== code)) cible = homonyme;
    }

    const cle = cible?.id ?? (identifiant || formee);
    if (cle && vues.has(cle)) erreurs.nom = 'doublon_dans_le_fichier';
    if (cle) vues.add(cle);

    const classeDuCentre = classe ? ctx.classes.get(normaliserClasse(classe)) : undefined;
    if (classe && !classeDuCentre) erreurs.classe = 'classe_inconnue';
    if (mail && !MAIL.test(mail)) erreurs.mail = 'mail_invalide';
    if (rang && !/^\d+$/.test(rang)) erreurs.rang = 'rang_invalide';

    // ------------------------------------------------ une mise à jour
    if (cible) {
      const changements: Changement[] = [];
      const change = (cleChamp: string, avant: string, apres: string) => {
        if (apres && apres !== avant) changements.push({ cle: cleChamp, avant, apres });
      };
      // Le nom ne se corrige que si le code a désigné la personne : par son
      // nom, elle ne pouvait être trouvée que sous ce nom-là.
      if (parCode) {
        change('nom', cible.nom, nom);
        change('prenom', cible.prenom, prenom);
      }
      change('mail', cible.mail, mail);
      if (avecRang) change('rang', cible.rang, rang);
      if (code && !cible.code) change('code', '', code);
      if (classeDuCentre) {
        if (!cible.classe) change('classe', '', classeDuCentre.nom);
        else if (cible.classe.id !== classeDuCentre.id) erreurs.classe = 'deja_inscrit_ailleurs';
      }
      if (groupeColle) {
        if (cible.classe || classeDuCentre) change('groupe_colle', cible.groupeColle, groupeColle);
        else erreurs.groupe_colle = 'sans_inscription';
      }

      return {
        id: ligne.id,
        nature: changements.length ? 'maj' : 'inchangee',
        erreurs,
        propre: { nom: nom || cible.nom, prenom: prenom || cible.prenom, email: cible.email, classe, mail, rang, code, groupeColle },
        trouvee: {
          email: cible.email,
          nom: cible.nom,
          prenom: cible.prenom,
          mail: cible.mail,
          code: cible.code,
          rang: cible.rang,
          classe: cible.classe?.nom ?? '',
          groupe_colle: cible.groupeColle
        },
        changements,
        ambigue: !parCode && !identifiant,
        personneId: cible.id
      };
    }

    // ------------------------------------------------ une personne nouvelle
    if (!nom) erreurs.nom = erreurs.nom ?? 'manquant';
    if (!prenom) erreurs.prenom = 'manquant';
    if (classeRequise && !classe) erreurs.classe = 'manquant';
    if (groupeColle && !classe) erreurs.groupe_colle = 'sans_inscription';

    let email = '';
    if (identifiant) {
      email = identifiant;
      if (!identifiant.endsWith(`@${ctx.domaine}`)) erreurs.identifiant = 'hors_du_centre';
    } else if (formee) {
      email = adresseLibre(formee, (a) => ctx.parEmail.has(a) || attribuees.has(a));
    } else if (nom && prenom) {
      erreurs.nom = 'adresse_impossible';
    }
    if (email) {
      attribuees.add(email);
      if (NON_PERSONNES.has(email.split('@')[0])) erreurs.nom = 'compte_de_service';
    }

    return {
      id: ligne.id,
      nature: 'nouvelle',
      erreurs,
      propre: { nom, prenom, email, classe, mail, rang, code, groupeColle },
      trouvee: null,
      changements: [],
      ambigue: false,
      personneId: null
    };
  });
}

/**
 * **Écrit les lignes prêtes**, en une transaction : les nouvelles se créent,
 * les mises à jour ne touchent que ce qui change. `sansClasse` dit ce que
 * devient une personne nouvelle sans classe : un élève à la rentrée, un
 * candidat sinon.
 */
export async function ecrirePersonnes(
  base: Base,
  verdicts: Verdict[],
  ctx: ContextePersonnes,
  sansClasse: 'eleve' | 'candidat',
  /** Qui écrit : un groupe de colle nouveau naît à son nom (0.14). */
  par: string
): Promise<string[]> {
  const pretes = verdicts.filter((v) => Object.keys(v.erreurs).length === 0 && v.nature !== 'inchangee');
  if (pretes.length === 0) return [];

  await base.transaction(async (tx) => {
    const poserRang = async (personneId: string, rang: string) => {
      await tx
        .insert(attributsValeurs)
        .values({ personneId, definitionId: 'rang_admission', valeur: rang })
        .onConflictDoUpdate({ target: [attributsValeurs.personneId, attributsValeurs.definitionId], set: { valeur: rang } });
    };
    const inscrire = async (personneId: string, nomDeClasse: string, groupeColle: string) => {
      const classe = ctx.classes.get(normaliserClasse(nomDeClasse));
      if (!classe) return;
      await tx.insert(inscriptions).values({
        id: crypto.randomUUID(),
        personneId,
        classeId: classe.id,
        annee: classe.annee,
        anneeDeCycle: classe.anneeDeCycle
      });
      // Dans la cohorte quand la classe a sa série, dans l'inscription sinon.
      if (groupeColle) await poserLeGroupeDeColle(tx, { personneId, classeId: classe.id, annee: classe.annee, groupe: groupeColle, par });
    };

    for (const v of pretes) {
      if (v.nature === 'nouvelle') {
        const id = crypto.randomUUID();
        await tx.insert(personnes).values({
          id,
          email: v.propre.email,
          prenom: v.propre.prenom,
          nom: v.propre.nom,
          mailSecondaire: v.propre.mail || null,
          codeInscription: v.propre.code || null,
          statut: v.propre.classe ? 'eleve' : sansClasse
        });
        if (v.propre.classe) await inscrire(id, v.propre.classe, v.propre.groupeColle);
        if (v.propre.rang) await poserRang(id, v.propre.rang);
        continue;
      }

      const personneId = v.personneId as string;
      const champs: Partial<typeof personnes.$inferInsert> = {};
      for (const c of v.changements) {
        if (c.cle === 'nom') champs.nom = c.apres;
        if (c.cle === 'prenom') champs.prenom = c.apres;
        if (c.cle === 'mail') champs.mailSecondaire = c.apres;
        if (c.cle === 'code') champs.codeInscription = c.apres;
        if (c.cle === 'classe') champs.statut = 'eleve';
      }
      if (Object.keys(champs).length) await tx.update(personnes).set(champs).where(eq(personnes.id, personneId));
      const classe = v.changements.find((c) => c.cle === 'classe');
      const colle = v.changements.find((c) => c.cle === 'groupe_colle');
      if (classe) await inscrire(personneId, classe.apres, colle?.apres ?? '');
      else if (colle) {
        const [ins] = await tx
          .select({ classeId: inscriptions.classeId })
          .from(inscriptions)
          .where(and(eq(inscriptions.personneId, personneId), eq(inscriptions.annee, ctx.anneeCourante)))
          .limit(1);
        if (ins) await poserLeGroupeDeColle(tx, { personneId, classeId: ins.classeId, annee: ctx.anneeCourante, groupe: colle.apres || null, par });
      }
      const rang = v.changements.find((c) => c.cle === 'rang');
      if (rang) await poserRang(personneId, rang.apres);
    }
  });

  return pretes.map((v) => v.id);
}

/** Ce que la vérification doit savoir de la base : les classes de l'année, les personnes. */
export async function contexteDesPersonnes(base: Base, domaine: string, anneeCourante: string): Promise<ContextePersonnes> {
  const [ouvertes, lesPersonnes, rangs, inscrits] = await Promise.all([
    base
      .select({ id: classes.id, nom: classes.nom, annee: classes.annee, anneeDeCycle: classes.anneeDeCycle })
      .from(classes)
      .where(eq(classes.annee, anneeCourante)),
    base
      .select({
        id: personnes.id,
        email: personnes.email,
        nom: personnes.nom,
        prenom: personnes.prenom,
        mail: personnes.mailSecondaire,
        statut: personnes.statut,
        code: personnes.codeInscription
      })
      .from(personnes),
    base
      .select({ personneId: attributsValeurs.personneId, valeur: attributsValeurs.valeur })
      .from(attributsValeurs)
      .where(eq(attributsValeurs.definitionId, 'rang_admission')),
    base
      .select({ personneId: inscriptions.personneId, classeId: classes.id, classe: classes.nom, groupeColle: groupeDeColleDeLInscription() })
      .from(inscriptions)
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(and(eq(inscriptions.annee, anneeCourante)))
  ]);

  const rangDe = new Map(rangs.map((r) => [r.personneId, r.valeur]));
  const classeDe = new Map(inscrits.map((i) => [i.personneId, { id: i.classeId, nom: i.classe }]));
  const groupeDe = new Map(inscrits.map((i) => [i.personneId, i.groupeColle ?? '']));
  const connues: PersonneConnue[] = lesPersonnes.map((p) => ({
    id: p.id,
    email: p.email.toLowerCase(),
    nom: p.nom,
    prenom: p.prenom,
    mail: p.mail ?? '',
    statut: p.statut,
    code: p.code ?? '',
    rang: rangDe.get(p.id) ?? '',
    classe: classeDe.get(p.id) ?? null,
    groupeColle: groupeDe.get(p.id) ?? ''
  }));

  return {
    domaine,
    anneeCourante,
    classes: new Map(ouvertes.map((c) => [normaliserClasse(c.nom), c])),
    parEmail: new Map(connues.map((p) => [p.email, p])),
    parCode: new Map(connues.filter((p) => p.code).map((p) => [p.code, p]))
  };
}
