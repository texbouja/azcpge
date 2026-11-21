import { and, desc, eq, inArray } from 'drizzle-orm';
import { lmsSujetsProposes } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { auNomDe } from '@/lib/lms/documents-publies';
import { documentsDe, lesFiles, lireLeTexte, type Files } from '@/lib/lms/contenu';
import { reel } from '@/lib/files/montres';
import { downloadFileBlob } from '@/lib/wopi/files';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { dossierRacine } from '@/lib/lms/publications';
import { modifier as renommerUnNoeud, nomPourLeDrive, supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';
import { CLE_RACINE } from '@/lib/lms/sujets';
import { poserUnFichier } from '@/lib/taches/poser-dans-files';
import { oublierLesSujets } from '@/lib/mur/copie-de-files';
import { dossierDuSujet, sujetMd, type EtatDeProposition, type PropositionLue } from '@/lib/lms/sujets-proposes';

/**
 * **Les sujets proposés, en base et dans Files** (0.64.1). Les fichiers
 * d'une proposition restent dans les Files de son auteur : on les y lit **en
 * son nom** (`auNomDe`), pour l'aperçu de qui valide comme pour la
 * publication ; on les pose sous la racine avec les droits de qui publie.
 */
export class PropositionRefusee extends Error {
  constructor(readonly code: 'introuvable' | 'fichier_hors_portee' | 'deja_decidee' | 'racine_absente' | 'dossier_pris') {
    super(code);
    this.name = 'PropositionRefusee';
  }
}

export type Proposition = typeof lmsSujetsProposes.$inferSelect;

/** Les fichiers désignés sont-ils à l'auteur ? Le `.md` parmi ses documents, chaque PDF parmi ses fichiers. */
function aSesFichiers(f: Files, p: Pick<PropositionLue, 'document' | 'pdfs'>): boolean {
  if (p.document && !documentsDe(f).some((d) => d.id === p.document)) return false;
  return p.pdfs.every((x) => f.noeuds.some((n) => n.id === x.noeud && n.blobId && /\.pdf$/i.test(n.name)));
}

export async function proposer(acteur: Acteur, p: PropositionLue): Promise<string> {
  if (!aSesFichiers(await lesFiles(acteur), p)) throw new PropositionRefusee('fichier_hors_portee');
  const id = crypto.randomUUID();
  await acteur.base.insert(lmsSujetsProposes).values({ id, auteur: acteur.adresse, ...p });
  return id;
}

export async function laProposition(acteur: Acteur, id: string): Promise<Proposition> {
  const [p] = await acteur.base.select().from(lmsSujetsProposes).where(eq(lmsSujetsProposes.id, id)).limit(1);
  if (!p) throw new PropositionRefusee('introuvable');
  return p;
}

/** Celles de l'auteur, les plus récentes d'abord ; et, pour qui valide, celles qui attendent. */
export async function lesPropositions(acteur: Acteur, valider: boolean) {
  const b = acteur.base;
  const [miennes, aValider] = await Promise.all([
    b.select().from(lmsSujetsProposes).where(eq(lmsSujetsProposes.auteur, acteur.adresse)).orderBy(desc(lmsSujetsProposes.proposeLe)),
    valider ? b.select().from(lmsSujetsProposes).where(eq(lmsSujetsProposes.etat, 'en_attente')).orderBy(lmsSujetsProposes.proposeLe) : Promise.resolve([])
  ]);
  return { miennes: miennes.filter((p) => p.etat !== 'retiree'), aValider };
}

/**
 * **Modifier la sienne** (0.64.2) — sa fiche et ses fichiers, tant qu'elle
 * attend ; une proposition renvoyée, corrigée, retourne à la validation :
 * elle reprend sa place en fin de file, son motif levé. Une proposition
 * décidée entre-temps (publiée) ne se modifie plus.
 */
export async function modifier(acteur: Acteur, id: string, p: PropositionLue): Promise<{ resoumise: boolean; corrigee: boolean }> {
  const avant = await laProposition(acteur, id);
  if (avant.auteur !== acteur.adresse) throw new PropositionRefusee('introuvable');
  if (!aSesFichiers(await lesFiles(acteur), p)) throw new PropositionRefusee('fichier_hors_portee');
  if (avant.etat === 'publiee') {
    await corrigerLaPubliee(acteur, avant, p);
    return { resoumise: false, corrigee: true };
  }
  if (avant.etat !== 'en_attente' && avant.etat !== 'renvoyee') throw new PropositionRefusee('deja_decidee');
  const resoumise = avant.etat === 'renvoyee';
  const faits = await acteur.base
    .update(lmsSujetsProposes)
    .set({ ...p, matiere: avant.matiere, etat: 'en_attente', motif: null, decideLe: null, decidePar: null, ...(resoumise ? { proposeLe: new Date() } : {}) })
    .where(and(eq(lmsSujetsProposes.id, id), eq(lmsSujetsProposes.auteur, acteur.adresse), inArray(lmsSujetsProposes.etat, ['en_attente', 'renvoyee'])))
    .returning({ id: lmsSujetsProposes.id });
  // Publiée entre la lecture et l'écriture : la décision l'emporte.
  if (!faits.length) throw new PropositionRefusee('deja_decidee');
  return { resoumise, corrigee: false };
}

/**
 * **Corriger un sujet publié** (0.64.4) — l'auteur, sans nouvelle
 * validation (Sadik, 21 nov. 2026) : sa correction va aussitôt au sujet en
 * ligne. On écrit sous la racine au nom de qui l'a publié, dont les droits
 * y ont déjà servi. Changer concours, session ou épreuve renomme le dossier ;
 * un PDF que l'auteur ne joint plus quitte le dossier. Le texte mis en
 * conformité à la publication cède au sien.
 */
async function corrigerLaPubliee(acteur: Acteur, avant: Proposition, p: PropositionLue): Promise<void> {
  if (!avant.decidePar) throw new PropositionRefusee('racine_absente');
  const fiche: Proposition = { ...avant, ...p, matiere: avant.matiere };
  // Tout se lit avant la première écriture.
  const texte = fiche.document ? ((await leFichier(acteur, fiche, null)) as { texte: string }).texte : '';
  const pdfs = await Promise.all(fiche.pdfs.map(async (x) => ({ nom: x.nom, octets: ((await leFichier(acteur, fiche, x.noeud)) as { octets: ArrayBuffer }).octets })));

  const ecrivain = await auNomDe(acteur, avant.decidePar);
  const lmsId = await trouverLeCompteLms(ecrivain.creds, acteur.domaine);
  const racine = await dossierRacine(acteur.base, CLE_RACINE);
  if (!lmsId || !racine) throw new PropositionRefusee('racine_absente');
  const noeuds = await tousLesNoeuds(ecrivain.creds, lmsId);
  const matiere = noeuds.find((n) => n.parentId === racine && n.name === nomPourLeDrive(avant.matiere) && !n.blobId);
  const ancien = matiere && noeuds.find((n) => n.parentId === matiere.id && n.name === nomPourLeDrive(dossierDuSujet(avant)) && !n.blobId);
  const dossier = dossierDuSujet(fiche);
  if (ancien && dossier !== dossierDuSujet(avant)) {
    if (noeuds.some((n) => n.parentId === matiere.id && n.name === nomPourLeDrive(dossier))) throw new PropositionRefusee('dossier_pris');
    await renommerUnNoeud(ecrivain.creds, lmsId, { [ancien.id]: { name: dossier } });
    ancien.name = nomPourLeDrive(dossier);
  }
  const poser = (nom: string, type: string, corps: ArrayBuffer) =>
    poserUnFichier({ creds: ecrivain.creds, lmsId, racine, noeuds, dossiers: [avant.matiere, dossier], nom, type, corps, pourDeVrai: true });
  const md = Buffer.from(sujetMd({ ...fiche, chapitres: fiche.chapitres ?? [] }, avant.auteur, texte), 'utf8');
  await poser('Sujet.md', 'text/markdown', md.buffer.slice(md.byteOffset, md.byteOffset + md.byteLength) as ArrayBuffer);
  for (const x of pdfs) await poser(x.nom, 'application/pdf', x.octets);
  if (ancien) {
    const gardes = new Set(fiche.pdfs.map((x) => nomPourLeDrive(x.nom)));
    const laches = avant.pdfs.map((x) => nomPourLeDrive(x.nom)).filter((nom) => !gardes.has(nom));
    await supprimer(ecrivain.creds, lmsId, noeuds.filter((n) => n.parentId === ancien.id && n.blobId && laches.includes(n.name)).map((n) => n.id));
  }

  const { matiere: _m, ...champs } = p;
  await acteur.base.update(lmsSujetsProposes).set(champs).where(and(eq(lmsSujetsProposes.id, avant.id), eq(lmsSujetsProposes.etat, 'publiee')));
  oublierLesSujets();
}

/** Retirer la sienne, tant qu'elle attend. */
export async function retirer(acteur: Acteur, id: string): Promise<void> {
  const p = await laProposition(acteur, id);
  if (p.auteur !== acteur.adresse) throw new PropositionRefusee('introuvable');
  await decider(acteur, p, 'retiree', null);
}

async function decider(acteur: Acteur, p: Proposition, etat: EtatDeProposition, motif: string | null): Promise<void> {
  if (p.etat !== 'en_attente') throw new PropositionRefusee('deja_decidee');
  const faits = await acteur.base
    .update(lmsSujetsProposes)
    .set({ etat, motif, decideLe: new Date(), decidePar: acteur.adresse })
    .where(and(eq(lmsSujetsProposes.id, p.id), eq(lmsSujetsProposes.etat, 'en_attente')))
    .returning({ id: lmsSujetsProposes.id });
  // Deux décisions croisées : la seconde ne passe pas.
  if (!faits.length) throw new PropositionRefusee('deja_decidee');
}

export const renvoyer = async (acteur: Acteur, id: string, motif: string) => decider(acteur, await laProposition(acteur, id), 'renvoyee', motif);

/**
 * **Un fichier d'une proposition**, lu dans les Files de son auteur : le
 * texte du `.md`, ou les octets d'un PDF. À l'auteur, et à qui valide.
 */
export async function leFichier(acteur: Acteur, p: Proposition, noeud: string | null): Promise<{ texte: string } | { octets: ArrayBuffer; nom: string }> {
  const auteur = await auNomDe(acteur, p.auteur);
  const f = await lesFiles(auteur);
  if (!noeud) {
    if (!p.document) throw new PropositionRefusee('introuvable');
    return { texte: await lireLeTexte(auteur, f, p.document) };
  }
  const pdf = p.pdfs.find((x) => x.noeud === noeud);
  const n = pdf && f.noeuds.find((x) => x.id === noeud);
  if (!n?.blobId) throw new PropositionRefusee('introuvable');
  const r = await downloadFileBlob(auteur.creds, reel(f, noeud).compte, n.blobId, n.name, 'application/pdf');
  if (!r.ok) throw new Error(`Le PDF ne se lit pas (${r.status}).`);
  return { octets: await r.arrayBuffer(), nom: n.name };
}

/**
 * **Publier** : le `Sujet.md` — la fiche en tête, puis le texte de l'auteur —
 * et les PDF, posés sous `<Matière>/<Concours> <Session> — <Épreuve>/` avec
 * les droits de qui publie. Un sujet du même dossier se remplace, fichier
 * par fichier. Les fichiers se lisent tous avant la première écriture.
 *
 * **Mis en conformité** (0.36.2) : qui valide corrige la fiche, le texte, ou
 * écarte un PDF, avant de publier. La correction va au sujet publié et à la
 * proposition ; les fichiers de l'auteur, dans ses Files, ne bougent pas.
 */
export async function publier(acteur: Acteur, id: string, conforme?: { fiche: PropositionLue; texte: string | null }): Promise<{ dossier: string }> {
  const lue = await laProposition(acteur, id);
  if (lue.etat !== 'en_attente') throw new PropositionRefusee('deja_decidee');
  // Un PDF que l'auteur n'a pas joint ne se publie pas : qui valide écarte, il n'ajoute pas.
  const pdfsGardes = conforme ? lue.pdfs.filter((x) => conforme.fiche.pdfs.some((y) => y.noeud === x.noeud)) : lue.pdfs;
  const p: Proposition = conforme ? { ...lue, ...conforme.fiche, matiere: lue.matiere, document: lue.document, pdfs: pdfsGardes } : lue;
  const texte = conforme?.texte ?? (p.document ? ((await leFichier(acteur, p, null)) as { texte: string }).texte : '');
  const pdfs = await Promise.all(p.pdfs.map(async (x) => ({ nom: x.nom, octets: ((await leFichier(acteur, p, x.noeud)) as { octets: ArrayBuffer }).octets })));

  const lmsId = await trouverLeCompteLms(acteur.creds, acteur.domaine);
  const racine = await dossierRacine(acteur.base, CLE_RACINE);
  if (!lmsId || !racine) throw new PropositionRefusee('racine_absente');
  const noeuds = await tousLesNoeuds(acteur.creds, lmsId);
  const dossier = dossierDuSujet(p);
  const poser = (nom: string, type: string, corps: ArrayBuffer) =>
    poserUnFichier({ creds: acteur.creds, lmsId, racine, noeuds, dossiers: [p.matiere, dossier], nom, type, corps, pourDeVrai: true });

  const md = Buffer.from(sujetMd({ ...p, chapitres: p.chapitres ?? [] }, p.auteur, texte), 'utf8');
  await poser('Sujet.md', 'text/markdown', md.buffer.slice(md.byteOffset, md.byteOffset + md.byteLength) as ArrayBuffer);
  for (const x of pdfs) await poser(x.nom, 'application/pdf', x.octets);

  if (conforme) {
    const { matiere: _m, document: _d, ...fiche } = conforme.fiche;
    await acteur.base.update(lmsSujetsProposes).set({ ...fiche, pdfs: pdfsGardes }).where(and(eq(lmsSujetsProposes.id, id), eq(lmsSujetsProposes.etat, 'en_attente')));
  }
  await decider(acteur, p, 'publiee', null);
  oublierLesSujets();
  return { dossier: `${p.matiere}/${dossier}` };
}
