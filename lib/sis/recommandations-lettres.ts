import { createHash } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, etablissements, fils, filsMessages, inscriptions, lmsDossiers, matieres, personnes, recoDemandes, recoModeles, recoOrganismes } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne, urlDuSocle } from '@/lib/identite/mode';
import { creer, LECTURE, lireNoeuds, nomLibre, tousLesNoeuds, type Droits } from '@/lib/lms/fichiers';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { compteDeSesFichiers, dossierRacine, principaux } from '@/lib/lms/publications';
import { convertirEnPdf, signerLaSource } from '@/lib/lms/conversion-bureautique';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import { estVerrouille } from '@/lib/wopi/verrous';
import type { Garde } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { nomAffiche, normaliserNom, normaliserPrenom } from '@/lib/sis/noms';
import { dateEnLettres, deriverLeModele, type ValeursDesChamps } from '@/lib/sis/recommandations-derive';
import { lireLeModele, modeleQuiConvient, TYPE_DOCX } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN } from '@/lib/sis/recommandations-ecran';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les demandes et les lettres** (chantier 0.97, lots 3 à 5).
 *
 * La lettre vit dans le *Files* de l'enseignant, `Recommandations/<année>/`,
 * dossier partagé en lecture à la direction ; la plateforme y écrit **au nom
 * de l'enseignant** (comme la conversion des publications, 0.42 lot 10.4).
 * L'élève n'y entre pas : son PDF lui est servi par la route.
 */
export type Etat = 'demandee' | 'declinee' | 'a_ecrire' | 'remise' | 'rouverte' | 'close';

/** **En cours** : ce qui attend l'enseignant — une réponse, ou sa lettre. Ce que la direction peut clore. */
export const ETATS_EN_COURS = ['demandee', 'a_ecrire', 'rouverte'] as const;
export type Vue = 'direction' | 'scolarite' | 'enseignant' | 'eleve';

export const DOSSIER_DES_LETTRES = 'Recommandations';
const PDF = 'application/pdf';

export class LettreRefusee extends Error {
  constructor(
    readonly code:
      | 'demande_inconnue'
      | 'etat'
      | 'pas_en_deuxieme_annee'
      | 'organisme_inconnu'
      | 'enseignant_inconnu'
      | 'sans_modele'
      | 'enseignant_sans_fichiers'
      | 'lettre_perdue'
      | 'conversion'
      | 'en_edition'
  ) {
    super(code);
    this.name = 'LettreRefusee';
  }
}

export interface Regard {
  annee: string;
  /** Le jour du centre : la date limite dépassée se lit contre lui. */
  aujourdhui: string;
  vue: Vue | null;
  /** La fiche du compte qui regarde. */
  moi: string | null;
}

/** **Qui regarde** : la direction écrit l'écran ; l'enseignant répond ; l'élève demande ; la scolarité lit. */
export async function regardDuCompte(base: Base, garde: Garde): Promise<Regard> {
  const configuration = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
  const annee = anneeScolaire(aujourdhui);
  const [p] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, garde.adresse)).limit(1);
  const vue: Vue | null = garde.ecrit(ECRAN)
    ? 'direction'
    : garde.peut(ECRAN, 'repondre')
      ? 'enseignant'
      : garde.peut(ECRAN, 'demander')
        ? 'eleve'
        : garde.session.ecrans[ECRAN]
          ? 'scolarite'
          : null;
  return { annee, aujourdhui, vue, moi: p?.id ?? null };
}

const credsDe = async (adresse: string): Promise<StalwartCredentials> => ({
  serverUrl: stalwartInterne(),
  authHeader: `Bearer ${(await jetonAuNomDe(adresse, 'recommandations')).jeton}`,
  username: adresse,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
});
const jmap = (c: StalwartCredentials) => ({ serverUrl: c.serverUrl, authHeader: c.authHeader, trusted: true });

// ─── lire ────────────────────────────────────────────────────────────────

export interface LigneDeDemande {
  id: string;
  eleveId: string;
  eleve: string;
  classe: string | null;
  etablissement: string | null;
  enseignantId: string;
  enseignant: string;
  organismeId: string;
  organisme: string;
  precision: string | null;
  dateLimite: string | null;
  origine: string;
  etat: Etat;
  demandeeLe: string;
  remiseLe: string | null;
  modele: string | null;
  /** Le document Word, pour l'éditeur de l'enseignant. */
  lettre: { compte: string; noeud: string; nom: string } | null;
  aPdf: boolean;
  /**
   * L'adresse externe de l'enseignant, pour l'élève seul et une fois sa
   * demande acceptée : les plateformes des organismes la demandent
   * (Sadik, 12 déc.). Un enseignant qui décline ne la donne pas.
   */
  adresseEnseignant: string | null;
  /** Les messages du fil de la demande, pour l'élève et l'enseignant seuls ; sinon nul. */
  messages: number | null;
}

/** Une demande acceptée : l'enseignant écrit, a remis, ou a rouvert. Pur. */
export const estAcceptee = (etat: string) => etat === 'a_ecrire' || etat === 'remise' || etat === 'rouverte';

/** Les demandes de l'année que ce regard voit. */
export async function demandesDuRegard(base: Base, r: Regard): Promise<LigneDeDemande[]> {
  if (!r.vue || ((r.vue === 'enseignant' || r.vue === 'eleve') && !r.moi)) return [];
  const filtre =
    r.vue === 'enseignant'
      ? and(eq(recoDemandes.annee, r.annee), eq(recoDemandes.enseignantId, r.moi!))
      : r.vue === 'eleve'
        ? and(eq(recoDemandes.annee, r.annee), eq(recoDemandes.eleveId, r.moi!))
        : eq(recoDemandes.annee, r.annee);
  const lignes = await base
    .select({ d: recoDemandes, organisme: recoOrganismes.nom, modele: recoModeles.nom })
    .from(recoDemandes)
    .innerJoin(recoOrganismes, eq(recoOrganismes.id, recoDemandes.organismeId))
    .leftJoin(recoModeles, eq(recoModeles.id, recoDemandes.modeleId))
    .where(filtre)
    .orderBy(desc(recoDemandes.demandeeLe));
  if (!lignes.length) return [];
  const ids = [...new Set(lignes.flatMap((l) => [l.d.eleveId, l.d.enseignantId]))];
  const gens = new Map(
    (await base.select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom, externe: personnes.mailSecondaire, etab: etablissements.nom }).from(personnes).leftJoin(etablissements, eq(etablissements.id, personnes.etablissementId)).where(inArray(personnes.id, ids))).map((p) => [p.id, p])
  );
  const classesDes = new Map(
    (
      await base
        .select({ personneId: inscriptions.personneId, classe: classes.nom })
        .from(inscriptions)
        .innerJoin(classes, eq(classes.id, inscriptions.classeId))
        .where(and(eq(inscriptions.annee, r.annee), inArray(inscriptions.personneId, ids)))
    ).map((i) => [i.personneId, i.classe])
  );
  const nom = (id: string) => {
    const p = gens.get(id);
    return p ? nomAffiche(p.prenom, p.nom) : '—';
  };
  // Le fil de chaque demande se tient entre l'élève et l'enseignant.
  const aDeux = r.vue === 'eleve' || r.vue === 'enseignant';
  const nombres = new Map(
    aDeux
      ? (
          await base
            .select({ objetId: fils.objetId, n: sql<number>`count(${filsMessages.id})::int` })
            .from(fils)
            .innerJoin(filsMessages, and(eq(filsMessages.filId, fils.id), isNull(filsMessages.masqueLe)))
            .where(and(eq(fils.nature, 'recommandation'), inArray(fils.objetId, lignes.map((l) => l.d.id))))
            .groupBy(fils.objetId)
        ).map((x) => [x.objetId, x.n])
      : []
  );
  // L'élève et la scolarité ne voient pas le document Word.
  const montreLaLettre = r.vue === 'direction' || r.vue === 'enseignant';
  return lignes.map(({ d, organisme, modele }) => ({
    id: d.id,
    eleveId: d.eleveId,
    eleve: nom(d.eleveId),
    classe: classesDes.get(d.eleveId) ?? null,
    etablissement: gens.get(d.eleveId)?.etab ?? null,
    enseignantId: d.enseignantId,
    enseignant: nom(d.enseignantId),
    organismeId: d.organismeId,
    organisme,
    precision: d.precision,
    dateLimite: d.dateLimite,
    origine: d.origine,
    etat: d.etat as Etat,
    demandeeLe: d.demandeeLe.toISOString(),
    remiseLe: d.remiseLe?.toISOString() ?? null,
    modele: montreLaLettre ? modele : null,
    lettre: montreLaLettre && d.lettreCompte && d.lettreNoeud ? { compte: d.lettreCompte, noeud: d.lettreNoeud, nom: nomDuFichier(nom(d.eleveId), organisme) } : null,
    aPdf: !!d.pdfNoeud,
    adresseEnseignant: r.vue === 'eleve' && estAcceptee(d.etat) ? (gens.get(d.enseignantId)?.externe ?? null) : null,
    messages: aDeux ? (nombres.get(d.id) ?? 0) : null
  }));
}

/** Les élèves de deuxième année de l'année, par classe : ceux pour qui la direction demande. */
export async function elevesDeDeuxiemeAnnee(base: Base, annee: string) {
  const l = await base
    .select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom, classe: classes.nom })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(inscriptions.annee, annee), eq(inscriptions.anneeDeCycle, 2)))
    .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));
  return l.map((x) => ({ id: x.id, nom: nomAffiche(x.prenom, x.nom), classe: x.classe }));
}

/**
 * **Les enseignants qu'un élève peut demander** : tous, les siens de
 * l'année d'abord, puis ceux des années passées, chaque rang dans l'ordre
 * reçu. Pur, une fois lus.
 */
export function enseignantsPourLEleve<E extends { id: string; nom: string }>(tous: E[], siens: Set<string>, passes: Set<string>): Array<E & { rang: 0 | 1 | 2 }> {
  return tous
    .map((e) => ({ ...e, rang: (siens.has(e.id) ? 0 : passes.has(e.id) ? 1 : 2) as 0 | 1 | 2 }))
    // Stable : l'ordre reçu (par nom de famille) se garde dans chaque rang.
    .sort((a, b) => a.rang - b.rang);
}

/** Les enseignants de l'élève, cette année et les précédentes (ses affectations de classe). */
export async function sesEnseignants(base: Base, eleveId: string, annee: string): Promise<{ siens: Set<string>; passes: Set<string> }> {
  const ins = await base.select({ annee: inscriptions.annee, classeId: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, eleveId));
  if (!ins.length) return { siens: new Set(), passes: new Set() };
  const aff = await base
    .select({ personneId: affectations.personneId, classeId: affectations.classeId, annee: affectations.annee })
    .from(affectations)
    .where(inArray(affectations.classeId, ins.map((i) => i.classeId)));
  const dans = (a: { classeId: string; annee: string }) => ins.some((i) => i.classeId === a.classeId && i.annee === a.annee);
  const siens = new Set(aff.filter((a) => dans(a) && a.annee === annee).map((a) => a.personneId));
  const passes = new Set(aff.filter((a) => dans(a) && a.annee !== annee).map((a) => a.personneId));
  return { siens, passes };
}

// ─── demander ───────────────────────────────────────────────────────────

export interface Demande {
  eleveId: string;
  enseignantId: string;
  organismeId: string;
  precision: string | null;
  dateLimite: string | null;
}

async function estEnDeuxiemeAnnee(base: Base, eleveId: string, annee: string) {
  return (
    await base
      .select({ id: inscriptions.id })
      .from(inscriptions)
      .where(and(eq(inscriptions.personneId, eleveId), eq(inscriptions.annee, annee), eq(inscriptions.anneeDeCycle, 2)))
      .limit(1)
  ).length > 0;
}

async function verifier(base: Base, annee: string, d: Demande) {
  if (!(await estEnDeuxiemeAnnee(base, d.eleveId, annee))) throw new LettreRefusee('pas_en_deuxieme_annee');
  if (!(await base.select({ id: recoOrganismes.id }).from(recoOrganismes).where(eq(recoOrganismes.id, d.organismeId)).limit(1)).length) throw new LettreRefusee('organisme_inconnu');
  if (!(await base.select({ id: personnes.id }).from(personnes).where(and(eq(personnes.id, d.enseignantId), eq(personnes.statut, 'enseignant'))).limit(1)).length) {
    throw new LettreRefusee('enseignant_inconnu');
  }
}

/** Un jour `AAAA-MM-JJ`, ou rien. Pur. */
export const jourOuRien = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : null);

/** **L'élève demande** : la demande attend l'enseignant. */
export async function demanderParLEleve(base: Base, annee: string, d: Demande, par: string): Promise<string> {
  await verifier(base, annee, d);
  const id = crypto.randomUUID();
  await base.insert(recoDemandes).values({ id, annee, ...d, origine: 'eleve', etat: 'demandee', demandeePar: par });
  return id;
}

/**
 * **La direction demande** : la lettre naît aussitôt. Si elle ne peut pas
 * naître (aucun modèle, l'enseignant sans *Files*), la demande reste et
 * attend l'enseignant, comme une demande d'élève.
 */
export async function demanderParLaDirection(base: Base, domaine: string, annee: string, d: Demande, par: string): Promise<{ id: string; refus: LettreRefusee['code'] | null }> {
  await verifier(base, annee, d);
  const id = crypto.randomUUID();
  await base.insert(recoDemandes).values({ id, annee, ...d, origine: 'direction', etat: 'demandee', demandeePar: par });
  try {
    await faireNaitreLaLettre(base, domaine, id, null);
    return { id, refus: null };
  } catch (error) {
    if (error instanceof LettreRefusee) return { id, refus: error.code };
    throw error;
  }
}

async function laDemande(base: Base, id: string) {
  const [d] = await base.select().from(recoDemandes).where(eq(recoDemandes.id, id)).limit(1);
  if (!d) throw new LettreRefusee('demande_inconnue');
  return d;
}

/** **Répondre** à une demande : accepter (la lettre naît) ou décliner. */
export async function repondre(base: Base, domaine: string, id: string, accepte: boolean, modeleId: string | null): Promise<void> {
  const d = await laDemande(base, id);
  if (d.etat !== 'demandee') throw new LettreRefusee('etat');
  if (!accepte) {
    await base.update(recoDemandes).set({ etat: 'declinee', reponduLe: new Date() }).where(eq(recoDemandes.id, id));
    return;
  }
  await faireNaitreLaLettre(base, domaine, id, modeleId);
}

/** **Réattribuer** une demande qui attend, ou déclinée, à un autre enseignant (la direction). */
export async function reattribuer(base: Base, id: string, enseignantId: string): Promise<void> {
  const d = await laDemande(base, id);
  if (d.etat !== 'demandee' && d.etat !== 'declinee') throw new LettreRefusee('etat');
  if (!(await base.select({ id: personnes.id }).from(personnes).where(and(eq(personnes.id, enseignantId), eq(personnes.statut, 'enseignant'))).limit(1)).length) {
    throw new LettreRefusee('enseignant_inconnu');
  }
  await base.update(recoDemandes).set({ enseignantId, etat: 'demandee', reponduLe: null }).where(eq(recoDemandes.id, id));
}

/** **Retirer** une demande. L'élève : la sienne, tant qu'aucune lettre n'est née. Le document, s'il existe, reste chez l'enseignant. */
export async function retirer(base: Base, id: string, eleveId: string | null): Promise<void> {
  const d = await laDemande(base, id);
  if (eleveId !== null && (d.eleveId !== eleveId || (d.etat !== 'demandee' && d.etat !== 'declinee'))) throw new LettreRefusee('etat');
  await base.delete(recoDemandes).where(eq(recoDemandes.id, id));
}

/**
 * **Clore** des demandes en cours (Sadik, 20 déc. : le délai passé, elles
 * n'ont plus à paraître dans les tâches des enseignants). Rien ne s'efface :
 * la lettre née reste chez l'enseignant, et la demande se rétablit. Rend
 * celles qui l'ont été.
 */
export async function clore(base: Base, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const r = await base
    .update(recoDemandes)
    .set({ etat: 'close' })
    .where(and(inArray(recoDemandes.id, ids), inArray(recoDemandes.etat, [...ETATS_EN_COURS])))
    .returning({ id: recoDemandes.id });
  return r.map((x) => x.id);
}

/** L'état qu'une demande close retrouve : celui que sa lettre dit. Pur. */
export const etatRetabli = (d: { lettreNoeud: string | null; pdfNoeud: string | null }): Etat => (d.pdfNoeud ? 'rouverte' : d.lettreNoeud ? 'a_ecrire' : 'demandee');

/** **Rétablir** une demande close. */
export async function retablir(base: Base, id: string): Promise<void> {
  const d = await laDemande(base, id);
  if (d.etat !== 'close') throw new LettreRefusee('etat');
  await base.update(recoDemandes).set({ etat: etatRetabli(d) }).where(and(eq(recoDemandes.id, id), eq(recoDemandes.etat, 'close')));
}

// ─── la lettre ──────────────────────────────────────────────────────────

/** `ADIB Sami — ENS Paris-Ulm.docx`. Pur. */
export function nomDuFichier(eleve: string, organisme: string, extension = 'docx'): string {
  const [prenom, ...nom] = eleve.split(' ');
  const ordonne = nom.length ? `${nom.join(' ')} ${prenom}` : eleve;
  return `${ordonne} — ${organisme}.${extension}`;
}

/** Les valeurs des champs pour une demande. */
async function valeursDe(base: Base, d: typeof recoDemandes.$inferSelect, fuseau: string): Promise<ValeursDesChamps> {
  const [e] = await base
    .select({ prenom: personnes.prenom, nom: personnes.nom, etab: etablissements.nom })
    .from(personnes)
    .leftJoin(etablissements, eq(etablissements.id, personnes.etablissementId))
    .where(eq(personnes.id, d.eleveId));
  const [ens] = await base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, d.enseignantId));
  const [ins] = await base
    .select({ classeId: classes.id, classe: classes.nom, niveau: classes.niveau })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(inscriptions.personneId, d.eleveId), eq(inscriptions.annee, d.annee)))
    .limit(1);
  const [org] = await base.select({ nom: recoOrganismes.nom }).from(recoOrganismes).where(eq(recoOrganismes.id, d.organismeId));
  const [mat] = ins
    ? await base
        .select({ nom: matieres.nom })
        .from(affectations)
        .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
        .where(and(eq(affectations.personneId, d.enseignantId), eq(affectations.classeId, ins.classeId), eq(affectations.annee, d.annee)))
        .limit(1)
    : [];
  return {
    eleve: e ? nomAffiche(e.prenom, e.nom) : null,
    prenom: e ? normaliserPrenom(e.prenom) : null,
    nom: e ? normaliserNom(e.nom) : null,
    classe: ins?.classe ?? null,
    niveau: ins?.niveau ?? null,
    annee: d.annee,
    organisme: org?.nom ?? null,
    precision: d.precision,
    enseignant: ens ? nomAffiche(ens.prenom, ens.nom) : null,
    matiere: mat?.nom ?? null,
    date: dateEnLettres(jourDuCentre(new Date(), fuseau)),
    etablissement: e?.etab ?? null
  };
}

async function adresseDe(base: Base, personneId: string): Promise<string> {
  const [p] = await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, personneId));
  if (!p) throw new LettreRefusee('enseignant_inconnu');
  return p.email.toLowerCase();
}

/** Le dossier de l'année chez l'enseignant, partagé en lecture à la direction ; posé s'il manque. */
async function dossierChezLui(base: Base, creds: StalwartCredentials, compte: string, adresse: string, annee: string, domaine: string): Promise<string> {
  const cle = `reco:${adresse}:${annee}`;
  const connu = await dossierRacine(base, cle);
  if (connu && (await lireNoeuds(creds, compte, [connu])).length) return connu;
  const noeuds = await tousLesNoeuds(creds, compte);
  let racine = noeuds.find((n) => n.parentId === null && n.name === DOSSIER_DES_LETTRES && !n.blobId)?.id;
  if (!racine) [racine] = await creer(creds, compte, [{ name: DOSSIER_DES_LETTRES, parentId: null }]);
  let id = noeuds.find((n) => n.parentId === racine && n.name === annee && !n.blobId)?.id;
  if (!id) {
    const direction = `${GROUPE_DIRECTION}@${domaine}`;
    const dir = (await principaux(creds, [direction])).get(direction);
    const partage: Record<string, Droits> = dir ? { [dir]: LECTURE } : {};
    [id] = await creer(creds, compte, [{ name: annee, parentId: racine, shareWith: partage }]);
  }
  await base.insert(lmsDossiers).values({ cle, noeud: id }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud: id } });
  return id;
}

/** **La lettre naît** : le modèle qui convient, rempli au nom de l'élève, déposé chez l'enseignant. */
export async function faireNaitreLaLettre(base: Base, domaine: string, id: string, modeleVoulu: string | null): Promise<void> {
  const d = await laDemande(base, id);
  if (d.etat !== 'demandee') throw new LettreRefusee('etat');
  const modeles = await base.select({ id: recoModeles.id, nom: recoModeles.nom, organismeId: recoModeles.organismeId, enseignantId: recoModeles.enseignantId }).from(recoModeles);
  const voulu = modeleVoulu ? modeles.find((m) => m.id === modeleVoulu && (m.enseignantId === null || m.enseignantId === d.enseignantId)) : null;
  const modele = voulu ?? modeleQuiConvient(modeles, d.enseignantId, d.organismeId);
  if (!modele) throw new LettreRefusee('sans_modele');

  const configuration = await lireLaConfiguration(base);
  const source = await lireLeModele(base, domaine, modele.id);
  const { docx } = await deriverLeModele(source.octets, await valeursDe(base, d, configuration.fuseau));

  const adresse = await adresseDe(base, d.enseignantId);
  const creds = await credsDe(adresse);
  const compte = await compteDeSesFichiers(creds).catch(() => {
    throw new LettreRefusee('enseignant_sans_fichiers');
  });
  const dossier = await dossierChezLui(base, creds, compte, adresse, d.annee, domaine);
  const [org] = await base.select({ nom: recoOrganismes.nom }).from(recoOrganismes).where(eq(recoOrganismes.id, d.organismeId));
  const [eleve] = await base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, d.eleveId));
  const blob = await uploadFileBlob(jmap(creds), compte, docx.buffer.slice(docx.byteOffset, docx.byteOffset + docx.byteLength) as ArrayBuffer, TYPE_DOCX);
  const noeuds = await tousLesNoeuds(creds, compte);
  const nom = nomLibre(noeuds, dossier, nomDuFichier(nomAffiche(eleve.prenom, eleve.nom), org.nom));
  const [noeud] = await creer(creds, compte, [{ name: nom, parentId: dossier, blobId: blob.blobId, type: TYPE_DOCX }]);
  // L'état ne bouge que s'il attend encore : deux réponses croisées ne font pas deux lettres.
  const r = await base
    .update(recoDemandes)
    .set({ etat: 'a_ecrire', reponduLe: new Date(), modeleId: modele.id, lettreCompte: compte, lettreNoeud: noeud })
    .where(and(eq(recoDemandes.id, id), eq(recoDemandes.etat, 'demandee')))
    .returning({ id: recoDemandes.id });
  if (!r.length) throw new LettreRefusee('etat');
}

/** Le contenu d'un fichier de la lettre (document ou PDF), lu au nom de l'enseignant. */
export async function lireUnFichier(base: Base, id: string, quoi: 'docx' | 'pdf'): Promise<{ nom: string; type: string; octets: Uint8Array }> {
  const d = await laDemande(base, id);
  const noeudId = quoi === 'pdf' ? d.pdfNoeud : d.lettreNoeud;
  if (!d.lettreCompte || !noeudId) throw new LettreRefusee('lettre_perdue');
  const creds = await credsDe(await adresseDe(base, d.enseignantId));
  const [n] = await lireNoeuds(creds, d.lettreCompte, [noeudId]);
  if (!n?.blobId) throw new LettreRefusee('lettre_perdue');
  const type = quoi === 'pdf' ? PDF : TYPE_DOCX;
  const r = await downloadFileBlob(jmap(creds), d.lettreCompte, n.blobId, n.name, type);
  if (!r.ok) throw new LettreRefusee('lettre_perdue');
  return { nom: n.name, type, octets: new Uint8Array(await r.arrayBuffer()) };
}

/** Combien attendre qu'OnlyOffice ait écrit la lettre après la fermeture de l'éditeur. */
export const ATTENTE_DE_L_EDITEUR_MS = 20_000;

/**
 * **Attendre que l'éditeur ait rendu la lettre.** OnlyOffice l'écrit
 * quelques secondes *après* la fermeture de l'éditeur, puis lève son
 * verrou : un PDF tiré entre-temps montre la version d'avant (Sadik,
 * 13 déc. : « je dois la télécharger plusieurs fois »). Au-delà de
 * l'attente, l'éditeur est encore ouvert : refus.
 */
export async function attendreLEditeur(
  verrouille: () => Promise<boolean>,
  { attente = ATTENTE_DE_L_EDITEUR_MS, pas = 1000, dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {}
): Promise<void> {
  for (let ecoule = 0; await verrouille(); ecoule += pas) {
    if (ecoule >= attente) throw new LettreRefusee('en_edition');
    await dormir(pas);
  }
}

/** La lettre telle qu'elle est à cet instant, figée en PDF par OnlyOffice. */
async function convertirLaLettre(base: Base, d: typeof recoDemandes.$inferSelect) {
  if (!d.lettreCompte || !d.lettreNoeud) throw new LettreRefusee('lettre_perdue');
  const { lettreCompte, lettreNoeud } = d;
  await attendreLEditeur(() => estVerrouille(lettreCompte, lettreNoeud));
  const adresse = await adresseDe(base, d.enseignantId);
  const creds = await credsDe(adresse);
  const [doc] = await lireNoeuds(creds, d.lettreCompte, [d.lettreNoeud]);
  if (!doc?.blobId) throw new LettreRefusee('lettre_perdue');
  const url = `${urlDuSocle()}/api/lms/conversion/source/${signerLaSource({ compte: d.lettreCompte, au: adresse, blob: doc.blobId, nom: doc.name, type: TYPE_DOCX })}`;
  const cle = createHash('sha256').update(`reco:${d.id}:${doc.blobId}`).digest('hex').slice(0, 64);
  try {
    return { pdf: await convertirEnPdf(url, doc.name, cle), doc, creds };
  } catch {
    throw new LettreRefusee('conversion');
  }
}

/**
 * **L'aperçu PDF** : la lettre courante, convertie sans être remise — pour
 * l'enseignant qui la dépose lui-même sur la plateforme d'un organisme.
 */
export async function apercuEnPdf(base: Base, id: string): Promise<{ nom: string; type: string; octets: Uint8Array }> {
  const d = await laDemande(base, id);
  const { pdf, doc } = await convertirLaLettre(base, d);
  return { nom: doc.name.replace(/\.docx$/i, '.pdf'), type: PDF, octets: new Uint8Array(pdf) };
}

/**
 * **Remettre** : la lettre figée en PDF par OnlyOffice — le moteur de
 * l'éditeur, donc fidèle au document —, déposée à côté du document. Une
 * lettre rouverte remet un PDF qui remplace le précédent.
 */
export async function remettre(base: Base, id: string): Promise<void> {
  const d = await laDemande(base, id);
  if (d.etat !== 'a_ecrire' && d.etat !== 'rouverte') throw new LettreRefusee('etat');
  const { pdf, doc, creds } = await convertirLaLettre(base, d);
  if (!d.lettreCompte) throw new LettreRefusee('lettre_perdue');
  const corps = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
  const blob = await uploadFileBlob(jmap(creds), d.lettreCompte, corps, PDF);
  let pdfNoeud = d.pdfNoeud;
  const present = pdfNoeud ? (await lireNoeuds(creds, d.lettreCompte, [pdfNoeud]))[0] : null;
  if (present) {
    await updateFileNodeBlob(jmap(creds), d.lettreCompte, present.id, blob.blobId);
  } else {
    const noeuds = await tousLesNoeuds(creds, d.lettreCompte);
    const nom = nomLibre(noeuds, doc.parentId ?? '', doc.name.replace(/\.docx$/i, '.pdf'));
    [pdfNoeud] = await creer(creds, d.lettreCompte, [{ name: nom, parentId: doc.parentId, blobId: blob.blobId, type: PDF }]);
  }
  await base.update(recoDemandes).set({ etat: 'remise', pdfNoeud, remiseLe: new Date() }).where(eq(recoDemandes.id, id));
}

/** **Rouvrir** une lettre remise : l'enseignant la reprend ; l'élève garde le PDF précédent. */
export async function rouvrir(base: Base, id: string): Promise<void> {
  const r = await base.update(recoDemandes).set({ etat: 'rouverte' }).where(and(eq(recoDemandes.id, id), eq(recoDemandes.etat, 'remise'))).returning({ id: recoDemandes.id });
  if (!r.length) throw new LettreRefusee('etat');
}

/** **Ce regard peut-il agir sur cette demande ?** L'enseignant : la sienne ; l'élève : la sienne ; la direction : toutes. */
export async function porteeSur(base: Base, r: Regard, id: string): Promise<typeof recoDemandes.$inferSelect | null> {
  const [d] = await base.select().from(recoDemandes).where(eq(recoDemandes.id, id)).limit(1);
  if (!d || d.annee !== r.annee) return null;
  if (r.vue === 'direction' || r.vue === 'scolarite') return d;
  if (r.vue === 'enseignant') return d.enseignantId === r.moi ? d : null;
  if (r.vue === 'eleve') return d.eleveId === r.moi ? d : null;
  return null;
}

/** Les modèles qu'un enseignant peut choisir en acceptant : les siens et les communs. */
export async function modelesPourLEnseignant(base: Base, enseignantId: string) {
  return base
    .select({ id: recoModeles.id, nom: recoModeles.nom, organismeId: recoModeles.organismeId, enseignantId: recoModeles.enseignantId })
    .from(recoModeles)
    .orderBy(asc(recoModeles.nom))
    .then((l) => l.filter((m) => m.enseignantId === null || m.enseignantId === enseignantId));
}

// ─── les avis ────────────────────────────────────────────────────────────

/** **Ce qu'un enseignant a sur le métier** : ses demandes à répondre et ses lettres à écrire. */
export async function lettresEnCours(base: Base, enseignantId: string) {
  return base
    .select({
      id: recoDemandes.id,
      prenom: personnes.prenom,
      nom: personnes.nom,
      classe: classes.nom,
      organisme: recoOrganismes.nom,
      dateLimite: recoDemandes.dateLimite,
      demandeeLe: recoDemandes.demandeeLe
    })
    .from(recoDemandes)
    .innerJoin(personnes, eq(personnes.id, recoDemandes.eleveId))
    .innerJoin(recoOrganismes, eq(recoOrganismes.id, recoDemandes.organismeId))
    .leftJoin(inscriptions, and(eq(inscriptions.personneId, recoDemandes.eleveId), eq(inscriptions.annee, recoDemandes.annee)))
    .leftJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(recoDemandes.enseignantId, enseignantId), inArray(recoDemandes.etat, [...ETATS_EN_COURS])))
    .then((l) => l.map((x) => ({ ...x, eleve: nomAffiche(x.prenom, x.nom) })));
}

/** **À qui, et de quoi, avertir l'élève** d'une demande. */
export async function deQuoiAvertir(base: Base, id: string) {
  const d = await laDemande(base, id);
  const [e] = await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, d.eleveId));
  const [ens] = await base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, d.enseignantId));
  const [o] = await base.select({ nom: recoOrganismes.nom }).from(recoOrganismes).where(eq(recoOrganismes.id, d.organismeId));
  return { origine: d.origine, etat: d.etat as Etat, eleve: e?.email ?? null, enseignant: ens ? nomAffiche(ens.prenom, ens.nom) : '', organisme: o?.nom ?? '', precision: d.precision };
}
