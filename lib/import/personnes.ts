import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { attributsValeurs, classes, inscriptions, personnes } from '@/db/schema';
import { adresseProposee } from '@/lib/sis/adresse';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { NON_PERSONNES, normaliserClasse } from '@/lib/sis/import-csv';
import type { LigneImportee } from '@/lib/import/lecture';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Vérifier puis écrire des personnes** — la rentrée et les candidats.
 *
 * Toutes les lignes se rendent, bonnes comme mauvaises : celui qui corrige
 * un fichier de deux cents lignes veut voir toutes les erreurs d'un coup. Une
 * erreur se rattache **au champ** qui la porte, pour que la carte la montre là
 * où elle se corrige. Rien ne se détruit jamais : une personne absente du
 * fichier reste où elle est.
 */
export interface ContextePersonnes {
  domaine: string;
  /** Les classes ouvertes, par nom normalisé. */
  classes: Map<string, { id: string; annee: string; anneeDeCycle: number }>;
  /** Les adresses du centre déjà prises. */
  adressesPrises: Set<string>;
}

export interface Verdict {
  id: string;
  /** Champ → motif ; vide quand la ligne est prête. */
  erreurs: Record<string, string>;
  /** Ce qui s'écrira, conformé : la carte montre ce qui sera écrit. */
  propre: { nom: string; prenom: string; email: string; classe: string; mail: string; rang: string };
}

const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function verifierPersonnes(lignes: LigneImportee[], ctx: ContextePersonnes, avecRang: boolean): Verdict[] {
  const vues = new Set<string>();

  return lignes.map((ligne) => {
    const v = ligne.valeurs;
    // La casse d'un tableur est celle que quelqu'un a tapée : on conforme à
    // la lecture, pour montrer ce qui sera écrit.
    const nom = normaliserNom(v.nom ?? '');
    const prenom = normaliserPrenom(v.prenom ?? '');
    const classe = (v.classe ?? '').trim();
    const mail = (v.mail ?? '').trim();
    const rang = (v.rang ?? '').trim();
    const erreurs: Record<string, string> = {};

    if (!nom) erreurs.nom = 'manquant';
    if (!prenom) erreurs.prenom = 'manquant';

    const email = nom && prenom ? adresseProposee(prenom, nom, ctx.domaine) ?? '' : '';
    if (nom && prenom) {
      const local = email.split('@')[0];
      if (!email) erreurs.nom = 'adresse_impossible';
      else if (NON_PERSONNES.has(local)) erreurs.nom = 'compte_de_service';
      else if (vues.has(email)) erreurs.nom = 'doublon_dans_le_fichier';
      else if (ctx.adressesPrises.has(email)) erreurs.nom = 'adresse_deja_prise';
      if (email) vues.add(email);
    }

    if (classe && !ctx.classes.has(normaliserClasse(classe))) erreurs.classe = 'classe_inconnue';
    if (mail && !MAIL.test(mail)) erreurs.mail = 'mail_invalide';
    if (avecRang && rang && !/^\d+$/.test(rang)) erreurs.rang = 'rang_invalide';

    return { id: ligne.id, erreurs, propre: { nom, prenom, email, classe, mail, rang } };
  });
}

/**
 * Écrit les lignes prêtes, en une transaction. `statut` dit ce que devient
 * une personne **sans classe** : un élève à la rentrée, un candidat sinon ;
 * une classe renseignée fait toujours un élève inscrit.
 */
export async function ecrirePersonnes(
  base: Base,
  verdicts: Verdict[],
  ctx: ContextePersonnes,
  sansClasse: 'eleve' | 'candidat'
): Promise<string[]> {
  const pretes = verdicts.filter((v) => Object.keys(v.erreurs).length === 0);
  if (pretes.length === 0) return [];

  await base.transaction(async (tx) => {
    for (const v of pretes) {
      const id = crypto.randomUUID();
      const classe = v.propre.classe ? ctx.classes.get(normaliserClasse(v.propre.classe)) : undefined;

      await tx.insert(personnes).values({
        id,
        email: v.propre.email,
        prenom: v.propre.prenom,
        nom: v.propre.nom,
        mailSecondaire: v.propre.mail || null,
        statut: classe ? 'eleve' : sansClasse
      });

      if (classe) {
        await tx.insert(inscriptions).values({
          id: crypto.randomUUID(),
          personneId: id,
          classeId: classe.id,
          annee: classe.annee,
          anneeDeCycle: classe.anneeDeCycle
        });
      }

      if (v.propre.rang) {
        await tx.insert(attributsValeurs).values({ personneId: id, definitionId: 'rang_admission', valeur: v.propre.rang });
      }
    }
  });

  return pretes.map((v) => v.id);
}

/** Ce que la vérification doit savoir de la base. */
export async function contexteDesPersonnes(base: Base, domaine: string): Promise<ContextePersonnes> {
  const [ouvertes, prises] = await Promise.all([
    base.select({ id: classes.id, nom: classes.nom, annee: classes.annee, anneeDeCycle: classes.anneeDeCycle }).from(classes),
    base.select({ email: personnes.email }).from(personnes)
  ]);
  return {
    domaine,
    classes: new Map(ouvertes.map((c) => [normaliserClasse(c.nom), { id: c.id, annee: c.annee, anneeDeCycle: c.anneeDeCycle }])),
    adressesPrises: new Set(prises.map((p) => p.email.toLowerCase()))
  };
}
