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
 * **Aucun paquet, aucun réseau.** Le gabarit n'importe rien de `@preview` :
 * Typst n'a alors besoin ni de cache ni de `HOME` inscriptible — vérifié.
 * C'est ce qui permet de le faire tourner sous un compte sans écriture.
 *
 * **Les polices sont celles qu'il embarque.** Alpine n'en installe aucune, et
 * c'est très bien : `Libertinus Serif`, `New Computer Modern` et
 * `DejaVu Sans Mono` suffisent à un bulletin, et **elles ne changent pas
 * d'une machine à l'autre**. Le rendu est donc reproductible — condition d'un
 * document officiel. On coupe explicitement les polices système pour qu'une
 * police installée un jour sur l'hôte ne déplace pas silencieusement la mise
 * en page.
 */
import { spawn } from 'node:child_process';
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
 * **Compose une source Typst en PDF.**
 *
 * Rend les octets du document. Lève `CompositionRefusee` — jamais un PDF
 * vide : un document de zéro octet se glisserait dans un envoi sans que
 * personne le remarque avant l'impression.
 */
export async function composer(source: string): Promise<Buffer> {
  return new Promise((resoudre, rejeter) => {
    const typst = spawn(
      BINAIRE,
      [
        'compile',
        '--format',
        'pdf',
        // Les polices embarquées, et elles seules : le rendu doit être le même
        // partout, et une police installée sur l'hôte ne doit pas déplacer une
        // mise en page qui fait foi.
        '--ignore-system-fonts',
        '-',
        '-'
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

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
      if (pdf.length === 0 || pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
        rejeter(new CompositionRefusee('typst_refuse', `sortie non-PDF (${pdf.length} octets)`));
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
