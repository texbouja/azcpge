/**
 * **Le sujet d'une correction, lu sur la plateforme** (0.99) — tout ce que
 * porte une publication du LMS (ses documents liés, leurs images, ses
 * pièces), recopié dans le dossier de la correction, avec un `sujet.json`
 * qui dit d'où vient chaque fichier, et le barème (`bareme.json`), lu dans
 * le titre de chaque solution : « P2 **(3 pts : limites 1 + existence 2)** ».
 *
 *   CORRECTION_SCRIPT=sujet.ts scripts/correction/lancer.sh --publication=<id> --vers=<dossier>
 *   CORRECTION_SCRIPT=sujet.ts scripts/correction/lancer.sh --espace=<espace> --titre="<titre>" --classes="<classe>,<classe>" --vers=<dossier>
 *
 * `--classes` : les élèves du devoir (`eleves.json`), parmi qui se cherche le
 * nom lu sur une copie — les copies sont brassées entre les classes.
 *
 * La publication se lit **au nom de son auteur**, comme la plateforme lit un
 * document publié (`acteurAuNomDe`) : ses Files, et les pièces que le LMS
 * lui partage. Rien ne s'écrit sur la plateforme. Relancé, le dossier est
 * réécrit à l'identique.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { and, asc, eq, ilike, inArray, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, lmsDocumentsPublies, lmsPieces, lmsPublications, personnes } from '@/db/schema';
import { acteurAuNomDe, fichierDuDocument, ouvrirLeDocument, texteDuDocument } from '@/lib/lms/documents-publies';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { downloadFileBlob } from '@/lib/wopi/files';
import { imagesIncluses } from '@/lib/sis/banque';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);

async function main() {
  const vers = arg('vers');
  if (!vers) throw new Error('--vers=<dossier>');
  const base = baseSis();

  const trouvees = await base
    .select()
    .from(lmsPublications)
    .where(
      arg('publication')
        ? eq(lmsPublications.id, arg('publication')!)
        : and(eq(lmsPublications.espace, arg('espace') ?? ''), ilike(lmsPublications.titre, arg('titre') ?? ''), isNull(lmsPublications.retireeLe))
    );
  if (trouvees.length !== 1) throw new Error(`${trouvees.length} publication(s) — préciser --publication=<id>`);
  const pub = trouvees[0];
  if (pub.retireeLe) throw new Error(`« ${pub.titre} » est retirée`);

  const acteur = await acteurAuNomDe(base, pub.auteur);
  mkdirSync(vers, { recursive: true });
  const ecrits: Array<{ fichier: string; origine: string; octets: number }> = [];
  const ecrire = (nom: string, octets: Buffer, origine: string) => {
    const fichier = path.basename(nom);
    writeFileSync(path.join(vers, fichier), octets);
    ecrits.push({ fichier, origine, octets: octets.length });
  };
  const telecharger = async (compte: string, n: { blobId?: string | null; name: string; type?: string | null }) => {
    const r = await downloadFileBlob({ serverUrl: acteur.creds.serverUrl, authHeader: acteur.creds.authHeader, trusted: true }, compte, n.blobId!, n.name, n.type ?? 'application/octet-stream');
    if (!r.ok) throw new Error(`${n.name} : ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  };

  // Les documents liés : le texte tel que l'auteur l'a écrit, et les fichiers de son dossier qu'il appelle — pas les autres.
  const docs = await base.select().from(lmsDocumentsPublies).where(eq(lmsDocumentsPublies.publicationId, pub.id)).orderBy(asc(lmsDocumentsPublies.rang));
  for (const d of docs) {
    const o = await ouvrirLeDocument(acteur, pub.auteur, d.document);
    if (!o) throw new Error(`document lié introuvable : ${d.document}`);
    const { texte, fichiers } = await texteDuDocument(o);
    ecrire(o.nom, Buffer.from(texte, 'utf8'), 'document lié');
    for (const nom of imagesIncluses(texte, new Set(fichiers))) {
      const n = fichierDuDocument(o, nom);
      if (n?.blobId) ecrire(nom, await telecharger(o.f.compte, n), `image de ${o.nom}`);
    }
  }

  // Les pièces, dans le compte où vit le dossier de la publication.
  const pieces = await base.select().from(lmsPieces).where(eq(lmsPieces.publicationId, pub.id)).orderBy(asc(lmsPieces.rang));
  const compte = pub.compte ?? acteur.lmsId;
  if (pieces.length && !compte) throw new Error('compte des pièces inconnu');
  const noeuds = pieces.length ? await lireNoeuds(acteur.creds, compte!, pieces.map((p) => p.noeud)) : [];
  for (const p of pieces) {
    const n = noeuds.find((x) => x.id === p.noeud);
    if (!n?.blobId) throw new Error(`pièce introuvable : ${p.noeud}`);
    ecrire(n.name, await telecharger(compte!, n), p.rattacheeA ? 'pièce rattachée' : 'pièce');
  }

  // Le barème : le titre de chaque solution, « E1 **(3 pts)** » ou « P2 **(3 pts : limites 1 + existence 2)** ».
  const bareme: Array<{ question: string; points: number; detail: string | null }> = [];
  for (const e of ecrits.filter((x) => x.fichier.endsWith('.md'))) {
    const texte = readFileSync(path.join(vers, e.fichier), 'utf8');
    for (const m of texte.matchAll(/^> \[!solution\][-+]?\s*(\S+)\s*\*\*\((\d+(?:[.,]\d+)?)\s*pts?\s*(?::\s*(.*?))?\)\*\*\s*$/gm)) {
      bareme.push({ question: m[1], points: Number(m[2].replace(',', '.')), detail: m[3] ?? null });
    }
  }
  const total = bareme.reduce((t, q) => t + q.points, 0);
  writeFileSync(path.join(vers, 'bareme.json'), JSON.stringify({ total, questions: bareme }, null, 1) + '\n');

  // Les élèves du devoir : les copies sont brassées entre ses classes, un nom lu se cherche parmi tous.
  const nomsDeClasses = (arg('classes') ?? '').split(',').map((c) => c.trim()).filter(Boolean);
  if (nomsDeClasses.length) {
    const eleves = await base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classe: classes.nom })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(and(eq(inscriptions.annee, pub.annee), inArray(classes.nom, nomsDeClasses)))
      .orderBy(asc(personnes.nom), asc(personnes.prenom));
    const vues = new Set(eleves.map((e) => e.classe));
    const manquantes = nomsDeClasses.filter((c) => !vues.has(c));
    if (manquantes.length) throw new Error(`classes sans élève : ${manquantes.join(', ')}`);
    writeFileSync(path.join(vers, 'eleves.json'), JSON.stringify(eleves, null, 1) + '\n');
    console.log(`  élèves : ${eleves.length} (${nomsDeClasses.join(', ')})`);
  }

  const sujet = { publication: pub.id, titre: pub.titre, espace: pub.espace, auteur: pub.auteur, publieeLe: pub.publieeLe, fichiers: ecrits };
  writeFileSync(path.join(vers, 'sujet.json'), JSON.stringify(sujet, null, 1) + '\n');
  console.log(`« ${pub.titre} » → ${vers}`);
  for (const e of ecrits) console.log(`  ${e.fichier}  (${e.origine}, ${e.octets} o)`);
  console.log(`  barème : ${bareme.length} question(s), ${total} points`);
}

main().then(() => process.exit(0), (e) => (console.error(e instanceof Error ? e.message : e), process.exit(1)));
