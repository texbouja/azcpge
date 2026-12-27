/**
 * **Refaire une copie acceptée** (0.99, lot 8) — quand la règle de la
 * correction change après coup (24 déc. 2026 : ce que l'élève a
 * retiré s'ignore). Le scan se reprend de `Originaux/<devoir>` (lot 9) ;
 * pour une copie acceptée avant, ou dont l'original est supprimé, il se
 * rebâtit de la copie corrigée, qui en porte chaque page, image JPEG sous
 * des annotations vectorielles. Puis `copie.sh`, comme à la première fois.
 *
 *   CORRECTION_SCRIPT=refaire.ts scripts/correction/lancer.sh \
 *     --publication=<id> --eleves="NOM,NOM" [--paralleles=2] [--appliquer]
 *
 * La copie corrigée est remplacée dans son nœud, la proposition dans sa
 * ligne. Une copie que le correcteur a déjà rectifiée n'est pas refaite :
 * ses rectifications se perdraient. L'élève reconnu doit être le même.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { copiesCorrigees, lmsPublications, personnes } from '@/db/schema';
import { tousLesCours } from '@/lib/lms/cours';
import { groupeMatiereNiveau } from '@/lib/lms/groupes';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const APPLIQUER = process.argv.includes('--appliquer');
const PARALLELES = Math.max(1, Number(arg('paralleles') ?? 1));
const ICI = path.dirname(new URL(import.meta.url).pathname);
const SUFFIXE = '_corrige.pdf';
const GARDES = new Set(['etat', 'source', 'total', 'origine']);
const dossierDe = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lire = (f: string) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : null);
const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

/** Les pages du scan, prises dans la copie corrigée : une image par page, la fiche en tête n'en a pas. */
function rebatirLeScan(corrigee: string, vers: string) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'refaire-'));
  try {
    const liste = spawnSync('pdfimages', ['-list', corrigee], { encoding: 'utf8' });
    const lignes = liste.stdout.split('\n').slice(2).filter(Boolean).map((l) => l.trim().split(/\s+/));
    const pages = lignes.map((c) => Number(c[0]));
    if (!lignes.length || new Set(pages).size !== pages.length || lignes.some((c) => c[2] !== 'image' || c[8] !== 'jpeg')) throw new Error('les pages du scan ne se retrouvent pas (une image JPEG par page)');
    spawnSync('pdfimages', ['-j', corrigee, path.join(tmp, 'p')]);
    const images = readdirSync(tmp).filter((f) => f.endsWith('.jpg')).sort();
    if (images.length !== lignes.length) throw new Error('extraction incomplète');
    // A4, l'image en pleine page : la page du scan d'origine.
    const typ = ['#set page(width: 595pt, height: 841pt, margin: 0pt)', ...images.map((f, i) => `${i ? '#pagebreak()\n' : ''}#image("${f}", width: 100%, height: 100%, fit: "stretch")`)].join('\n');
    writeFileSync(path.join(tmp, 'scan.typ'), typ + '\n');
    const t = spawnSync('typst', ['compile', path.join(tmp, 'scan.typ'), vers], { encoding: 'utf8' });
    if (t.status !== 0) throw new Error(`typst : ${t.stderr}`);
    return images.length;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  const base = baseSis();
  const [pub] = await base.select().from(lmsPublications).where(eq(lmsPublications.id, arg('publication') ?? ''));
  if (!pub) throw new Error('--publication=<id>');
  const voulus = (arg('eleves') ?? '').split(',').map((n) => sansAccent(n.trim())).filter(Boolean);
  if (!voulus.length) throw new Error('--eleves="NOM,NOM"');
  const lignes = await base
    .select({ c: copiesCorrigees, nom: personnes.nom, prenom: personnes.prenom })
    .from(copiesCorrigees)
    .innerJoin(personnes, eq(personnes.id, copiesCorrigees.personneId))
    .where(eq(copiesCorrigees.publicationId, pub.id));
  // Une note saisie (lot 15) n'a ni scan ni détail : elle ne se refait pas.
  const corrigees = lignes.filter((l): l is typeof l & { c: { noeud: string; scan: string } } => !!l.c.noeud && !!l.c.scan);
  const choisies = corrigees.filter((l) => voulus.includes(sansAccent(l.nom)));
  const manquent = voulus.filter((v) => !choisies.some((l) => sansAccent(l.nom) === v));
  if (manquent.length) throw new Error(`sans copie corrigée : ${manquent.join(', ')}`);
  const correcteurs = new Map(
    (await base.select({ id: personnes.id, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, choisies.map((l) => l.c.correcteurId)))).map((p) => [p.id, p.nom])
  );
  const creds = await droitsDesTaches('correction');
  if (!creds) throw new Error('TACHES_COMPTE requis');
  const ctx = { serverUrl: creds.serverUrl, authHeader: creds.authHeader, trusted: true };
  const devoir = path.join(process.env.CORRECTION_DOSSIER || path.join(os.homedir(), 'corrections'), pub.espace ?? 'hors-espace', dossierDe(pub.titre));

  for (const l of choisies) {
    const r = Object.keys(l.c.rectifications ?? {}).length;
    console.log(`  · ${correcteurs.get(l.c.correcteurId)} — ${l.nom} ${l.prenom} : ${l.c.proposee} / 80${r ? `, ${r} rectification(s) — pas refaite` : ''}`);
  }
  const aFaire = choisies.filter((l) => !Object.keys(l.c.rectifications ?? {}).length);
  if (!APPLIQUER) return console.log('\nAperçu — relancer avec --appliquer.');

  // Le sujet se relit, comme dans la tâche.
  const noms = arg('classes')?.split(',') ?? [...new Set((await tousLesCours(base)).filter((c) => c.annee === pub.annee && groupeMatiereNiveau(c.matiereCle ?? c.matiere, c.niveau) === pub.espace).map((c) => c.classe))];
  const s = spawnSync('npx', ['tsx', path.join(ICI, 'sujet.ts'), `--publication=${pub.id}`, `--classes=${noms.join(',')}`, `--vers=${path.join(devoir, 'sujet')}`], { encoding: 'utf8' });
  if (s.status !== 0) throw new Error(`sujet.ts : ${s.stderr}`);

  const refaire = async (l: (typeof aFaire)[number]) => {
    const [n] = await lireNoeuds(creds, l.c.compte, [l.c.noeud]);
    if (!n?.blobId) throw new Error('copie corrigée absente');
    const nom = n.name.replace(new RegExp(`${SUFFIXE}$`), '');
    const travail = path.join(devoir, dossierDe(correcteurs.get(l.c.correcteurId) ?? 'correcteur'), nom);
    mkdirSync(travail, { recursive: true });
    const d = await downloadFileBlob(ctx, l.c.compte, n.blobId, n.name, 'application/pdf');
    if (!d.ok) throw new Error(`téléchargement ${d.status}`);
    const corrigee = path.join(travail, 'ancienne.pdf');
    writeFileSync(corrigee, Buffer.from(await d.arrayBuffer()));
    const scan = path.join(travail, `${nom}.pdf`);
    const [original] = await lireNoeuds(creds, l.c.compte, [l.c.scan]);
    let pages: number | string = 'original';
    if (original?.blobId) {
      const o = await downloadFileBlob(ctx, l.c.compte, original.blobId, original.name, 'application/pdf');
      if (!o.ok) throw new Error(`original : téléchargement ${o.status}`);
      writeFileSync(scan, Buffer.from(await o.arrayBuffer()));
    } else pages = rebatirLeScan(corrigee, scan);
    rmSync(corrigee);

    const code = await new Promise<number>((ok) => {
      const p = spawn(path.join(ICI, 'copie.sh'), [scan, travail, devoir], { stdio: ['ignore', 'inherit', 'inherit'] });
      p.on('close', (c) => ok(c ?? 1));
    });
    const etat = lire(path.join(travail, 'etat'));
    if (code !== 0 || etat !== 'corrigee') throw new Error(`${etat ?? 'sans état'} — l'ancienne copie reste`);
    const v = JSON.parse(readFileSync(path.join(travail, 'verdict.json'), 'utf8')) as {
      eleve: { id: string };
      notes: Array<{ question: string; points: number; bareme: number }>;
      total: number;
      a_verifier?: string[];
    };
    if (v.eleve.id !== l.c.personneId) throw new Error("l'élève reconnu n'est plus le même — l'ancienne copie reste");

    const octets = readFileSync(path.join(travail, 'scan_corrige.pdf'));
    const blob = await uploadFileBlob(ctx, l.c.compte, octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer, 'application/pdf');
    if (blob.size !== octets.length) throw new Error(`envoi tronqué (${blob.size} sur ${octets.length})`);
    await updateFileNodeBlob(ctx, l.c.compte, l.c.noeud, blob.blobId);
    // Remis dans l'ordre du livret (lot 10), l'original suit la copie.
    if (original?.blobId && existsSync(path.join(travail, 'ordre'))) {
      const o = readFileSync(path.join(travail, 'scan.pdf'));
      const b = await uploadFileBlob(ctx, l.c.compte, o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer, 'application/pdf');
      if (b.size !== o.length) throw new Error('envoi du scan remis en ordre tronqué');
      await updateFileNodeBlob(ctx, l.c.compte, l.c.scan, b.blobId);
    }
    await base
      .update(copiesCorrigees)
      .set({
        points: v.notes.map((q) => ({ question: q.question, points: q.points, bareme: q.bareme })),
        proposee: String(v.total),
        aVerifier: v.a_verifier ?? [],
        proposeeLe: new Date(),
        rectifications: {},
        octets: octets.length
      })
      .where(eq(copiesCorrigees.id, l.c.id));
    for (const f of readdirSync(travail)) if (!GARDES.has(f)) rmSync(path.join(travail, f), { recursive: true, force: true });
    console.log(`  ✓ ${l.nom} : ${l.c.proposee} → ${v.total} / 80 (${typeof pages === 'number' ? `rebâti, ${pages} pages` : pages})`);
  };

  const file = [...aFaire];
  await Promise.all(
    Array.from({ length: Math.min(PARALLELES, file.length) }, async () => {
      for (let l = file.shift(); l; l = file.shift()) await refaire(l).catch((e) => console.log(`  ! ${l!.nom} : ${e instanceof Error ? e.message : e}`));
    })
  );
  console.log('Fin.');
}

main().then(() => process.exit(0), (e) => (console.error(e instanceof Error ? e.message : e), process.exit(1)));
