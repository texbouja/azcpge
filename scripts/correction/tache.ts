/**
 * **La tâche de la correction** (0.99, lots 3 et 6) — les scans que les
 * correcteurs ont importés dans la publication du devoir (`copies_deposees`,
 * dossier `Copies` de la publication) et qui n'ont pas encore leur copie
 * corrigée : chacun passe par `copie.sh` (une instance de Claude Code,
 * contrôlée), et la copie corrigée acceptée est posée à côté du scan,
 * `<scan>_corrige.pdf`. Qui a déposé le scan en est le correcteur.
 *
 *   scripts/correction/lancer.sh \
 *     --publication=<id> | --espace=<espace> --titre="<titre>" \
 *     [--classes="<classe>,<classe>"] [--devoir=…] [--paralleles=2] [--par-correcteur=10] [--correcteur=<nom>] [--reprendre] [--appliquer]
 *
 * **Rien ne se pose à la main** (lot 8) : elle se lance par `lancer.sh`,
 * sur demande, quand l'avis d'un DS ajouté a prévenu. Les élèves
 * sont ceux des classes de l'espace (une matière à un niveau), sauf
 * `--classes`. Le dossier de travail est `<CORRECTION_DOSSIER>/<espace>/<titre>/`
 * (`~/corrections` par défaut) :
 * `sujet/` (relu à chaque passage), `devoir.json` (posé s'il manque, d'après
 * le barème ; s'y retouche à la main), puis un dossier par copie,
 * `<correcteur>/<NOM Prénom>/`. Ce qui ne passe pas les contrôles reste là,
 * `etat` dit pourquoi, et n'est pas relancé tant que le scan ne change pas
 * (`--reprendre` le relance). Un scan redéposé (autre blob) se corrige à
 * nouveau. Un PDF illisible — tronqué, par exemple — est refusé avant toute
 * correction.
 *
 * **La proposition entre dans la base** (`copies_corrigees`, sur la
 * publication du devoir) : le correcteur la retrouve dans la publication,
 * en Espaces communs, y reporte ses rectifications et en exporte son relevé
 * (lot 5). Un élève déjà corrigé dans un autre scan arrête la copie.
 *
 * **Un fichier par copie dans `Copies`** (lot 7) : la copie acceptée
 * rangée, son scan quitte `Copies` pour `Originaux/<devoir>`, hors de vue
 * (lot 9), et le dossier de travail. Une copie acceptée ne se refait pas
 * ici : `refaire.ts` la reprend de son original.
 *
 * **Un scan qui remplace une copie** (lot 10, `copies_deposees.remplace`) :
 * le correcteur l'a déposé sur la copie corrigée. Il se corrige comme les
 * autres, pour le même élève seulement ; la copie corrigée est réécrite à
 * sa place, et l'ancien original s'en va. **Un scan remis dans l'ordre du
 * livret** (`ordonner.sh`) est rangé tel : l'original suit la copie.
 *
 * Sans `--appliquer`, la tâche dit ce qu'elle ferait. À lancer dans tmux.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { and, asc, eq, ilike, inArray, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, copiesCorrigees, copiesDeposees, lmsPublications, personnes } from '@/db/schema';
import { tousLesCours } from '@/lib/lms/cours';
import { groupeMatiereNiveau } from '@/lib/lms/groupes';
import { creer, sousArbre, supprimer } from '@/lib/lms/fichiers';
import { rangerLOriginal } from '@/lib/lms/originaux';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const APPLIQUER = process.argv.includes('--appliquer');
const REPRENDRE = process.argv.includes('--reprendre');
const PARALLELES = Math.max(1, Number(arg('paralleles') ?? 2));
/** Par passage, les N scans suivants de chaque correcteur, dans l'ordre du dépôt (10 par défaut, un nombre pair : deux à deux). */
const PAR_CORRECTEUR = Math.max(1, Number(arg('par-correcteur') ?? 10));
/** Les scans d'un seul correcteur, désigné par son nom (sans accents ni casse) ; les autres attendent. */
const CORRECTEUR = arg('correcteur');
const ICI = path.dirname(new URL(import.meta.url).pathname);
const SUFFIXE = '_corrige.pdf';
/** Ce qu'une copie acceptée garde de son dossier de travail : de quoi ne pas la refaire. */
const GARDES = new Set(['etat', 'source', 'total', 'origine']);

/** « DS 6 » → `ds-6` : le nom du dossier de travail. */
const dossierDe = (titre: string) => titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

interface Copie {
  correcteur: string;
  correcteurId: string;
  adresse: string;
  nom: string;
  scan: { id: string; blobId: string; size: number | null };
  corrigee: { id: string } | null;
  /** La copie corrigée que ce scan remplace (lot 10). */
  remplace: string | null;
  dossier: string;
  compte: string;
  creds: NonNullable<Awaited<ReturnType<typeof droitsDesTaches>>>;
  travail: string;
}

const lire = (f: string) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : null);

/** Les classes d'un espace commun : celles où sa matière s'enseigne à son niveau, l'année de la publication. */
async function classesDeLEspace(base: ReturnType<typeof baseSis>, pub: { espace: string | null; annee: string }): Promise<string[]> {
  const cours = (await tousLesCours(base)).filter((c) => c.annee === pub.annee && groupeMatiereNiveau(c.matiereCle ?? c.matiere, c.niveau) === pub.espace);
  return [...new Set(cours.map((c) => c.classe))];
}

/** La fiche d'un devoir, d'après son barème : une partie par préfixe de question (`E1…E3`, `P1…P23`). */
function devoirParDefaut(titre: string, bareme: { questions: Array<{ question: string }> }) {
  const parties: Array<{ titre: null; questions: string }> = [];
  let prefixe = '', premiere = '', derniere = '';
  const clore = () => premiere && parties.push({ titre: null, questions: premiere === derniere ? premiere : `${premiere} à ${derniere}` });
  for (const { question } of bareme.questions) {
    const p = question.replace(/\d.*$/, '');
    if (p !== prefixe) {
      clore();
      prefixe = p;
      premiere = question;
    }
    derniere = question;
  }
  clore();
  return { titre: `${titre} — Fiche de correction`, date: null, parties };
}

async function main() {
  const base = baseSis();
  const parId = arg('publication');
  const [pub, ...autres] = await base
    .select()
    .from(lmsPublications)
    .where(
      parId
        ? and(eq(lmsPublications.id, parId), isNull(lmsPublications.retireeLe))
        : and(eq(lmsPublications.espace, arg('espace') ?? ''), ilike(lmsPublications.titre, arg('titre') ?? ''), isNull(lmsPublications.retireeLe))
    );
  if (!pub || autres.length) throw new Error('une publication, et une seule : --publication=<id>, ou --espace=… --titre=…');
  // Les élèves du devoir : ceux des classes de l'espace (lot 8), sauf à les nommer.
  const noms = arg('classes') ? arg('classes')!.split(',').map((c) => c.trim()).filter(Boolean) : await classesDeLEspace(base, pub);
  const lues = await base.select({ id: classes.id }).from(classes).where(inArray(classes.nom, noms));
  if (!noms.length || lues.length !== noms.length) throw new Error(`« ${pub.titre} » : aucune classe pour l'espace ${pub.espace ?? '—'} — --classes="…"`);

  const devoir = path.resolve(arg('devoir') ?? path.join(process.env.CORRECTION_DOSSIER || path.join(os.homedir(), 'corrections'), pub.espace ?? 'hors-espace', dossierDe(pub.titre)));

  // Les scans déposés dans la publication (lot 6), chacun à qui l'a déposé.
  if (!pub.dossier) throw new Error('publication sans dossier');
  const copies: Copie[] = [];
  const deposes = await base
    .select({ d: copiesDeposees, nom: personnes.nom, adresse: personnes.email })
    .from(copiesDeposees)
    .innerJoin(personnes, eq(personnes.id, copiesDeposees.correcteurId))
    .where(and(eq(copiesDeposees.publicationId, pub.id), isNull(copiesDeposees.supprimeLe)))
    .orderBy(asc(copiesDeposees.deposeeLe));
  // Un scan dont la copie est acceptée n'est plus là (lot 7 : un seul fichier par copie).
  const faits = new Set((await base.select({ scan: copiesCorrigees.scan }).from(copiesCorrigees).where(eq(copiesCorrigees.publicationId, pub.id))).map((c) => c.scan));
  // Le compte des tâches, membre de `lms`, y lit et y écrit : un blob envoyé au nom d'une personne irait dans son compte.
  const creds = await droitsDesTaches('correction');
  if (!creds) throw new Error('TACHES_COMPTE requis');
  const arbres = new Map<string, Awaited<ReturnType<typeof sousArbre>>>();
  const plie = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  for (const { d, nom: correcteur, adresse } of deposes.filter((x) => !faits.has(x.d.noeud) && (!CORRECTEUR || plie(x.nom) === plie(CORRECTEUR)))) {
    const a = adresse.toLowerCase();
    if (!arbres.has(d.compte)) arbres.set(d.compte, await sousArbre(creds, d.compte, pub.dossier));
    const noeuds = arbres.get(d.compte)!;
    const f = noeuds.find((n) => n.id === d.noeud && n.blobId);
    if (!f) {
      console.log(`${correcteur} — ${d.nom} : absent du dossier Copies`);
      continue;
    }
    const nom = d.nom.replace(/\.pdf$/i, '');
    const corrigee = noeuds.find((n) => n.parentId === f.parentId && n.name === `${nom}${SUFFIXE}` && n.blobId);
    copies.push({
      correcteur,
      correcteurId: d.correcteurId,
      adresse: a,
      nom,
      scan: { id: f.id, blobId: f.blobId!, size: f.size ?? null },
      corrigee: corrigee ? { id: corrigee.id } : null,
      remplace: d.remplace,
      dossier: f.parentId!,
      compte: d.compte,
      creds,
      travail: path.join(devoir, dossierDe(correcteur), nom)
    });
  }

  // Ce qui reste à faire : pas de copie corrigée pour ce scan-là.
  const rang = new Map<string, number>();
  const aFaire = copies.filter((k) => {
    const source = lire(path.join(k.travail, 'source'));
    const etat = lire(path.join(k.travail, 'etat'));
    if (source === k.scan.blobId && etat === 'corrigee' && k.corrigee) return false;
    if (source === k.scan.blobId && etat?.startsWith('a-reprendre') && !REPRENDRE) return false;
    // Un doublon (lot 16) attend que son correcteur choisisse : remplacer la copie, ou retirer le scan.
    if (source === k.scan.blobId && etat?.startsWith('doublon') && !k.remplace) return false;
    // Les suivants attendent le passage d'après, dans l'ordre du dépôt.
    const n = (rang.get(k.correcteurId) ?? 0) + 1;
    rang.set(k.correcteurId, n);
    return n <= PAR_CORRECTEUR;
  });
  const enAttente = copies.filter((k) => !aFaire.includes(k) && /^(a-reprendre|doublon)/.test(lire(path.join(k.travail, 'etat')) ?? ''));
  console.log(`« ${pub.titre} » : ${copies.length} scan(s), ${aFaire.length} à corriger, ${enAttente.length} à reprendre`);
  for (const k of aFaire) console.log(`  · ${k.correcteur} — ${k.nom}`);
  for (const k of enAttente) console.log(`  ! ${k.correcteur} — ${k.nom} : ${lire(path.join(k.travail, 'etat'))}`);
  const suivants = copies.length - aFaire.length - enAttente.length - copies.filter((k) => lire(path.join(k.travail, 'etat')) === 'corrigee' && k.corrigee && lire(path.join(k.travail, 'source')) === k.scan.blobId).length;
  if (suivants > 0) console.log(`  … ${suivants} scan(s) au passage suivant (--par-correcteur=${PAR_CORRECTEUR})`);
  if (!APPLIQUER) {
    console.log('\nAperçu — relancer avec --appliquer pour corriger.');
    return;
  }
  if (!aFaire.length) return;

  // Le sujet se relit à chaque passage : une publication corrigée entre deux passages compte.
  mkdirSync(devoir, { recursive: true });
  const s = spawnSync('npx', ['tsx', path.join(ICI, 'sujet.ts'), `--publication=${pub.id}`, `--classes=${noms.join(',')}`, `--vers=${path.join(devoir, 'sujet')}`], { encoding: 'utf8' });
  if (s.status !== 0) throw new Error(`sujet.ts : ${s.stderr}`);
  const bareme = JSON.parse(readFileSync(path.join(devoir, 'sujet', 'bareme.json'), 'utf8')) as { total: number; questions: Array<{ question: string }> };
  // Sans barème, la correction n'a rien à suivre : les scans attendent que les solutions le portent.
  if (!bareme.questions.length) {
    console.log(`« ${pub.titre} » : aucun barème dans les solutions — rien ne se corrige`);
    return;
  }
  if (!existsSync(path.join(devoir, 'devoir.json'))) writeFileSync(path.join(devoir, 'devoir.json'), JSON.stringify(devoirParDefaut(pub.titre, bareme), null, 1) + '\n');

  /**
   * Le jeton du compte des tâches ne dure qu'un quart d'heure, et un passage
   * dure des heures (27 déc. : vingt copies tombées en 401) : il se
   * redemande avant chaque échange — `droitsDesTaches` le garde tant qu'il vaut.
   */
  const rafraichir = async (k: Copie) => {
    const frais = await droitsDesTaches('correction');
    if (!frais) throw new Error('TACHES_COMPTE requis');
    k.creds = frais;
  };

  const corriger = async (k: Copie) => {
    mkdirSync(k.travail, { recursive: true });
    await rafraichir(k);
    const scan = path.join(k.travail, `${k.nom}.pdf`);
    // Corrigée et contrôlée, mais pas encore posée : elle se pose sans être refaite — un doublon aussi, que son correcteur a choisi de poser à la place de la copie (lot 16).
    const etatLu = lire(path.join(k.travail, 'etat'));
    const prete = (etatLu === 'corrigee' || (!!etatLu?.startsWith('doublon') && !!k.remplace)) && lire(path.join(k.travail, 'source')) === k.scan.blobId && existsSync(path.join(k.travail, 'scan_corrige.pdf'));
    if (!prete) {
      const r = await downloadFileBlob({ serverUrl: k.creds.serverUrl, authHeader: k.creds.authHeader, trusted: true }, k.compte, k.scan.blobId, `${k.nom}.pdf`, 'application/pdf');
      if (!r.ok) throw new Error(`${k.nom} : téléchargement ${r.status}`);
      writeFileSync(scan, Buffer.from(await r.arrayBuffer()));
      writeFileSync(path.join(k.travail, 'source'), `${k.scan.blobId}\n`);

      // Un PDF qui ne se lit pas ne coûte rien : il est refusé ici.
      const lu = spawnSync('pdfinfo', [scan], { encoding: 'utf8' });
      if (lu.status !== 0 || /Syntax Error/.test(lu.stderr)) {
        writeFileSync(path.join(k.travail, 'etat'), 'a-reprendre : PDF illisible (tronqué ?), à redéposer\n');
        console.log(`  ! ${k.correcteur} — ${k.nom} : PDF illisible`);
        return;
      }

      const code = await new Promise<number>((ok) => {
        const p = spawn(path.join(ICI, 'copie.sh'), [scan, k.travail, devoir], { stdio: ['ignore', 'inherit', 'inherit'] });
        p.on('close', (c) => ok(c ?? 1));
      });
      const etat = lire(path.join(k.travail, 'etat')) ?? 'a-reprendre : copie.sh sans état';
      if (code !== 0 || etat !== 'corrigee') {
        console.log(`  ! ${k.correcteur} — ${k.nom} : ${etat}`);
        return;
      }
    }

    // L'élève ne peut pas être corrigé dans un autre scan.
    const verdict = JSON.parse(readFileSync(path.join(k.travail, 'verdict.json'), 'utf8')) as {
      eleve: { id: string };
      notes: Array<{ question: string; points: number; bareme: number }>;
      total: number;
      a_verifier?: string[];
    };
    const [deja] = await base.select().from(copiesCorrigees).where(and(eq(copiesCorrigees.publicationId, pub.id), eq(copiesCorrigees.personneId, verdict.eleve.id)));
    // Le scan qui remplace une copie ne vaut que pour son élève.
    const [remplacee] = k.remplace ? await base.select().from(copiesCorrigees).where(eq(copiesCorrigees.id, k.remplace)) : [];
    const refus =
      k.remplace && !remplacee
        ? 'la copie remplacée a été retirée'
        : remplacee && remplacee.personneId !== verdict.eleve.id
          ? "l'élève reconnu n'est pas celui de la copie remplacée"
          : null;
    // **Un doublon** (lot 16) : l'élève a déjà sa copie au relevé, et ce scan ne la remplace pas. Rien ne se remplace
    // d'office — des pages manquaient peut-être, peut-être pas : le dépôt note la copie qu'il double et la note qu'il
    // donnerait, et son correcteur choisit depuis la publication.
    if (!refus && deja && deja.scan !== k.scan.id && deja.id !== remplacee?.id) {
      writeFileSync(path.join(k.travail, 'etat'), `doublon : ${deja.id}\n`);
      await base
        .update(copiesDeposees)
        .set({ doublonDe: deja.id, doublonNote: String(verdict.total) })
        .where(and(eq(copiesDeposees.publicationId, pub.id), eq(copiesDeposees.noeud, k.scan.id)));
      console.log(`  ! ${k.correcteur} — ${k.nom} : doublon d'une copie au relevé (${verdict.total}), à son correcteur de choisir`);
      return;
    }
    if (refus) {
      writeFileSync(path.join(k.travail, 'etat'), `a-reprendre : ${refus}\n`);
      console.log(`  ! ${k.correcteur} — ${k.nom} : ${refus}`);
      return;
    }

    // La copie corrigée, à côté du scan, au nom du correcteur ; un scan redéposé remplace l'ancienne.
    await rafraichir(k);
    const octets = readFileSync(path.join(k.travail, 'scan_corrige.pdf'));
    const ctx = { serverUrl: k.creds.serverUrl, authHeader: k.creds.authHeader, trusted: true };
    const blob = await uploadFileBlob(ctx, k.compte, octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer, 'application/pdf');
    if (blob.size !== octets.length) throw new Error(`${k.nom} : envoi tronqué (${blob.size} sur ${octets.length})`);
    let noeud = remplacee?.noeud ?? k.corrigee?.id;
    if (noeud) await updateFileNodeBlob(ctx, k.compte, noeud, blob.blobId);
    else [noeud] = await creer(k.creds, k.compte, [{ name: `${k.nom}${SUFFIXE}`, parentId: k.dossier, blobId: blob.blobId, type: 'application/pdf' }]);

    // Une proposition neuve remplace l'ancienne, et ce que le correcteur en avait rectifié.
    const ligne = {
      correcteurId: k.correcteurId,
      compte: k.compte,
      noeud: noeud!,
      scan: k.scan.id,
      points: verdict.notes.map((n) => ({ question: n.question, points: n.points, bareme: n.bareme })),
      proposee: String(verdict.total),
      aVerifier: verdict.a_verifier ?? [],
      proposeeLe: new Date(),
      rectifications: {},
      octets: octets.length,
      supprimeLe: null,
      // Une note saisie remplacée par une copie corrigée garde le détail, plus sa note globale.
      noteSaisie: null
    };
    await base
      .insert(copiesCorrigees)
      .values({ id: crypto.randomUUID(), publicationId: pub.id, personneId: verdict.eleve.id, ...ligne })
      .onConflictDoUpdate({ target: [copiesCorrigees.publicationId, copiesCorrigees.personneId], set: ligne });
    // Le scan quitte `Copies` pour `Originaux/<devoir>` (lot 9) : une correction à refaire repart de lui.
    // Sa ligne de dépôt reste, sans marque, tant qu'il est là.
    // Remis dans l'ordre du livret, le scan rangé est celui que la copie suit.
    if (existsSync(path.join(k.travail, 'ordre'))) {
      const o = readFileSync(path.join(k.travail, 'scan.pdf'));
      const b = await uploadFileBlob(ctx, k.compte, o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer, 'application/pdf');
      if (b.size !== o.length) throw new Error(`${k.nom} : envoi du scan remis en ordre tronqué`);
      await updateFileNodeBlob(ctx, k.compte, k.scan.id, b.blobId);
      await base.update(copiesDeposees).set({ octets: o.length }).where(and(eq(copiesDeposees.publicationId, pub.id), eq(copiesDeposees.noeud, k.scan.id)));
    }
    await rangerLOriginal(base, k.creds, k.compte, pub.id, k.scan.id);
    // L'original de la copie remplacée s'en va, et son dépôt ne pèse plus.
    if (remplacee?.scan && remplacee.scan !== k.scan.id) {
      await supprimer(k.creds, k.compte, [remplacee.scan]);
      await base
        .update(copiesDeposees)
        .set({ supprimeLe: new Date() })
        .where(and(eq(copiesDeposees.publicationId, pub.id), eq(copiesDeposees.noeud, remplacee.scan), isNull(copiesDeposees.supprimeLe)));
    }
    // Du dossier de travail ne reste que l'état de la copie : le scan, ses pages, le sujet recopié s'en vont.
    for (const f of readdirSync(k.travail)) if (!GARDES.has(f)) rmSync(path.join(k.travail, f), { recursive: true, force: true });
    console.log(`  ✓ ${k.correcteur} — ${k.nom} : ${lire(path.join(k.travail, 'total'))} / ${JSON.parse(readFileSync(path.join(devoir, 'sujet', 'bareme.json'), 'utf8')).total}`);
  };

  // Quelques copies à la fois : chacune est une instance de Claude.
  const file = [...aFaire];
  await Promise.all(
    Array.from({ length: Math.min(PARALLELES, file.length) }, async () => {
      for (let k = file.shift(); k; k = file.shift()) await corriger(k).catch((e) => console.log(`  ! ${k!.correcteur} — ${k!.nom} : ${e instanceof Error ? e.message : e}`));
    })
  );
  console.log('Fin.');
}

main().then(() => process.exit(0), (e) => (console.error(e instanceof Error ? e.message : e), process.exit(1)));
