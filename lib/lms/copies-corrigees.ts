/**
 * **Les copies corrigées d'une publication** (chantier 0.99, lot 5 ; Sadik,
 * 23 déc. 2026) — le relevé que chaque correcteur tient dans la publication
 * du devoir, en Espaces communs.
 *
 * Le correcteur voit les copies de son paquet, et elles seules — les
 * copies sont brassées entre les classes. Il y reporte ses rectifications,
 * question par question, puis livre lui-même son relevé (xlsx) à
 * l'administration et rend les copies. Rien ne s'écrit dans les notes.
 *
 * Le PDF corrigé vit dans les Files du correcteur : il s'y lit avec sa
 * propre session.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, copiesCorrigees, inscriptions, personnes } from '@/db/schema';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { downloadFileBlob } from '@/lib/wopi/files';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { copieDuReleve, pointsSaisis, type CopieDuReleve } from '@/lib/lms/releve-des-copies';

type Base = ReturnType<typeof baseSis>;

export class CopieRefusee extends Error {
  constructor(readonly code: 'copie_inconnue' | 'question_inconnue' | 'points_invalides' | 'copie_perdue') {
    super(code);
  }
}

/** La personne derrière une adresse : le correcteur, s'il en est un. */
export async function personneDe(base: Base, adresse: string): Promise<{ id: string; nom: string } | null> {
  const [p] = await base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(eq(personnes.email, adresse.toLowerCase())).limit(1);
  return p ?? null;
}

/** Le paquet d'un correcteur sur une publication, rangé par nom. */
export async function sesCopies(base: Base, publicationId: string, correcteurId: string): Promise<CopieDuReleve[]> {
  const lignes = await base
    .select({ c: copiesCorrigees, identifiant: personnes.codeInscription, nom: personnes.nom, prenom: personnes.prenom })
    .from(copiesCorrigees)
    .innerJoin(personnes, eq(personnes.id, copiesCorrigees.personneId))
    .where(and(eq(copiesCorrigees.publicationId, publicationId), eq(copiesCorrigees.correcteurId, correcteurId)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
  if (!lignes.length) return [];
  const lesClasses = await base
    .select({ personneId: inscriptions.personneId, classe: classes.nom })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(inArray(inscriptions.personneId, lignes.map((l) => l.c.personneId)));
  const classeDe = new Map(lesClasses.map((c) => [c.personneId, c.classe]));
  return lignes.map(({ c, identifiant, nom, prenom }) =>
    copieDuReleve({ id: c.id, identifiant, nom, prenom, classe: classeDe.get(c.personneId) ?? null, points: c.points, rectifications: c.rectifications, aVerifier: c.aVerifier })
  );
}

async function saCopie(base: Base, publicationId: string, correcteurId: string, id: string) {
  const [c] = await base
    .select()
    .from(copiesCorrigees)
    .where(and(eq(copiesCorrigees.id, id), eq(copiesCorrigees.publicationId, publicationId), eq(copiesCorrigees.correcteurId, correcteurId)));
  if (!c) throw new CopieRefusee('copie_inconnue');
  return c;
}

/** **Reporter une rectification** sur une question ; vide, la question revient à la proposition. */
export async function rectifier(base: Base, publicationId: string, correcteurId: string, id: string, question: unknown, brute: unknown): Promise<void> {
  const c = await saCopie(base, publicationId, correcteurId, id);
  const q = c.points.find((p) => p.question === question);
  if (!q) throw new CopieRefusee('question_inconnue');
  const points = pointsSaisis(brute, q.bareme);
  if (points === undefined) throw new CopieRefusee('points_invalides');
  const { [q.question]: _, ...autres } = c.rectifications;
  const rectifications = points === null || points === q.points ? autres : { ...autres, [q.question]: points };
  await base.update(copiesCorrigees).set({ rectifications }).where(eq(copiesCorrigees.id, id));
}

/** Le PDF corrigé d'une copie du paquet, lu dans les Files du correcteur, avec sa session. */
export async function lireLaCopie(base: Base, publicationId: string, correcteurId: string, creds: StalwartCredentials, id: string): Promise<{ nom: string; octets: Uint8Array }> {
  const c = await saCopie(base, publicationId, correcteurId, id);
  const [n] = await lireNoeuds(creds, c.compte, [c.noeud]);
  if (!n?.blobId) throw new CopieRefusee('copie_perdue');
  const r = await downloadFileBlob(creds, c.compte, n.blobId, n.name, 'application/pdf');
  if (!r.ok) throw new CopieRefusee('copie_perdue');
  return { nom: n.name, octets: new Uint8Array(await r.arrayBuffer()) };
}
