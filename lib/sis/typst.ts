/**
 * **La chaîne de composition — Typst** (chantier 0.04, lot 9).
 *
 * Un bulletin est un **document paginé**, et un trimestre en fait quelques
 * centaines. Typst 0.15.1 est posé sur la machine et **entre dans l'image** :
 * binaire autonome, statique, sans dépendance glibc — vérifié sur Alpine.
 *
 * **Tout passe par des tubes, rien par le disque.** La source arrive sur
 * l'entrée standard, le PDF sort sur la sortie standard. Pas de fichier
 * temporaire, donc pas de nettoyage à oublier, pas de collision entre deux
 * requêtes simultanées, et rien à effacer si le processus meurt.
 *
 * **Aucun réseau.** Tout paquet est dans l'image : Typst n'a alors besoin ni
 * de cache ni de `HOME` inscriptible — vérifié. C'est ce qui permet de le
 * faire tourner sous un compte sans écriture.
 *
 * **Les polices et les paquets se déclarent par l'environnement**, qui est le
 * mécanisme de Typst lui-même — `typst info` le rend, ce qui permet de
 * vérifier la pose sans deviner. L'image pose :
 *
 * | | |
 * | --- | --- |
 * | `TYPST_FONT_PATHS` | `/app/typst/polices` et les Liberation d'Alpine |
 * | `TYPST_IGNORE_SYSTEM_FONTS` | seuls les chemins déclarés comptent |
 * | `TYPST_PACKAGE_PATH` | `/app/typst/paquets` — `@local`, et les `@preview` recopiés |
 * | `TYPST_PACKAGE_CACHE_PATH` | un chemin qui n'existe pas, pour que `@preview` échoue |
 *
 * **Rien n'est passé en argument ici**, et c'est délibéré : une seconde façon
 * de dire la même chose finirait par contredire la première, et l'image
 * serait alors configurée à deux endroits. Voir `typst/LISEZMOI.md`.
 *
 * **Un paquet se recopie, il ne se télécharge pas.** Résolu par le réseau à
 * la composition, un bulletin ne s'imprimerait plus quand un serveur distant
 * est en panne, et la version obtenue ne serait épinglée par rien. Le style
 * de maison est `@local/azcpge` ; un paquet du catalogue entre par
 * `scripts/paquets-typst.mjs`, qui le range sous `paquets/preview/` et
 * l'inscrit au verrou (chantier 0.22).
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { logger } from '@/lib/logger';

/** Là où la bascule le dépose. Surchargeable pour l'éprouver hors conteneur. */
const BINAIRE = process.env.TYPST_BIN ?? '/usr/local/bin/typst';

/**
 * **Le temps qu'on lui laisse.** Une composition qui ne rend pas la main est
 * un incident, pas une lenteur : sans borne, une source fautive immobiliserait
 * un processus du serveur jusqu'au redémarrage.
 */
const DELAI_MS = Number(process.env.TYPST_DELAI_MS ?? 30_000);

export type RefusDeComposition = 'typst_absent' | 'typst_refuse' | 'typst_trop_long';

export class CompositionRefusee extends Error {
  constructor(
    readonly refus: RefusDeComposition,
    /** Ce que Typst a dit, tel quel — c'est ce qui permet de corriger le gabarit. */
    readonly detail: string
  ) {
    super(`Composition refusée (${refus})`);
    this.name = 'CompositionRefusee';
  }
}

/**
 * **Compose une source Typst en PDF** — ou en SVG, pour une source d'une
 * seule page (Typst n'écrit pas plusieurs images sur la sortie standard).
 *
 * Rend les octets du document. Lève `CompositionRefusee` — jamais un PDF
 * vide : un document de zéro octet se glisserait dans un envoi sans que
 * personne le remarque avant l'impression.
 *
 * **`fichiers` : la seule entorse aux tubes.** Typst ne lit une image (un PDF
 * déposé, une photo d'énoncé) que sur disque. Ceux-là vont dans un dossier
 * propre à cet appel, qui devient la racine du document (`image("/depot.pdf")`)
 * et s'efface quoi qu'il arrive. La source, elle, passe toujours par le tube.
 */
export async function composer(source: string, format: 'pdf' | 'svg' = 'pdf', fichiers?: Record<string, Buffer>): Promise<Buffer> {
  if (!fichiers) return lancer(source, format, []);
  const dossier = await mkdtemp(join(tmpdir(), 'azcpge-typst-'));
  try {
    for (const [nom, octets] of Object.entries(fichiers)) {
      if (!/^[a-z0-9][a-z0-9.-]*$/.test(nom)) throw new Error(`nom de fichier refusé : ${nom}`);
      await writeFile(join(dossier, nom), octets, { mode: 0o600 });
    }
    return await lancer(source, format, ['--root', dossier]);
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}

function lancer(source: string, format: 'pdf' | 'svg', options: string[]): Promise<Buffer> {
  return new Promise((resoudre, rejeter) => {
    const typst = spawn(BINAIRE, ['compile', '--format', format, ...options, '-', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });

    const morceaux: Buffer[] = [];
    let erreur = '';
    let fini = false;

    const minuteur = setTimeout(() => {
      if (fini) return;
      fini = true;
      typst.kill('SIGKILL');
      rejeter(new CompositionRefusee('typst_trop_long', `plus de ${DELAI_MS} ms`));
    }, DELAI_MS);

    typst.stdout.on('data', (m: Buffer) => morceaux.push(m));
    typst.stderr.on('data', (m: Buffer) => {
      // Borné : une source fautive peut produire des milliers de lignes, et
      // le journal n'a pas à les porter toutes.
      if (erreur.length < 4000) erreur += m.toString('utf8');
    });

    typst.on('error', (e) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuteur);
      // `ENOENT` : le binaire n'est pas dans l'image. C'est une panne de
      // déploiement, pas une faute du gabarit, et elle se nomme à part.
      const absent = (e as NodeJS.ErrnoException).code === 'ENOENT';
      rejeter(new CompositionRefusee(absent ? 'typst_absent' : 'typst_refuse', e.message));
    });

    typst.on('close', (code) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuteur);

      const pdf = Buffer.concat(morceaux);

      if (code !== 0) {
        logger.error('SIS : Typst a refusé la source', { code, erreur: erreur.slice(0, 500) });
        rejeter(new CompositionRefusee('typst_refuse', erreur.trim() || `code ${code}`));
        return;
      }

      // **Un PDF commence par `%PDF-`.** Sans ce contrôle, un document vide
      // ou tronqué partirait à l'impression sans que rien ne l'arrête.
      // Une SVG (l'aperçu, une seule page) commence par `<svg`.
      const signature = format === 'pdf' ? '%PDF-' : '<svg ';
      if (pdf.length === 0 || pdf.subarray(0, 5).toString('latin1') !== signature) {
        rejeter(new CompositionRefusee('typst_refuse', `sortie non-${format.toUpperCase()} (${pdf.length} octets)`));
        return;
      }

      resoudre(pdf);
    });

    typst.stdin.on('error', () => {
      // Typst peut fermer son entrée avant qu'on ait fini d'écrire — sur une
      // source fautive, il abandonne tôt. L'`EPIPE` qui s'ensuit n'est pas
      // l'incident : l'incident est le code de sortie, qu'on lit plus bas.
    });

    typst.stdin.end(source, 'utf8');
  });
}

/**
 * **La version posée dans l'image.** Elle se lit pour que la chaîne se
 * vérifie sans composer : une brique extérieure dont on ne sait pas dire la
 * version n'est pas épinglée.
 */
export async function versionDeTypst(): Promise<string | null> {
  return new Promise((resoudre) => {
    const typst = spawn(BINAIRE, ['--version'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let sortie = '';

    typst.stdout.on('data', (m: Buffer) => (sortie += m.toString('utf8')));
    typst.on('error', () => resoudre(null));
    typst.on('close', (code) => resoudre(code === 0 ? sortie.trim() : null));
  });
}

/**
 * **Les familles de polices que Typst voit.**
 *
 * Elle se lit pour vérifier la pose : un gabarit qui nomme une famille absente
 * ne le dit qu'à la composition, et alors il est trop tard. C'est aussi ce
 * qu'on regarde après avoir déposé un `.ttf` dans `typst/polices/`.
 */
export async function polices(): Promise<string[]> {
  return new Promise((resoudre) => {
    const typst = spawn(BINAIRE, ['fonts'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let sortie = '';

    typst.stdout.on('data', (m: Buffer) => (sortie += m.toString('utf8')));
    typst.on('error', () => resoudre([]));
    typst.on('close', (code) =>
      resoudre(
        code === 0
          ? sortie
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .sort()
          : []
      )
    );
  });
}
