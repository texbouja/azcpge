/**
 * **Les couleurs du centre — une source, des dérivés.**
 *
 * `marque/couleurs.json` est la **source**. Deux consommateurs en dérivent, et
 * aucun ne peut la lire directement :
 *
 * | | pourquoi une copie |
 * | --- | --- |
 * | `app/marque.css` | une feuille CSS ne lit pas de JSON |
 * | `typst/…/azcpge/0.1.0/couleurs.json` | un paquet Typst **ne sort pas de sa racine** — vérifié sur la version posée : « path would escape the package root » |
 *
 * Les deux fichiers sont donc **écrits, versionnés et gardés par une
 * épreuve** : `lib/__tests__/marque.test.ts` refait la génération en mémoire
 * et échoue si le dépôt a dérivé. La suite étant la porte de `bascule.sh`,
 * une couleur changée sans régénération ne part jamais en ligne.
 *
 * **La logique vit ici et non dans le script** : `scripts/` est hors du
 * contexte de construction (`.dockerignore`), et une épreuve qui l'importerait
 * ferait échouer le build — constaté.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Couleur {
  valeur: string;
  role: string;
  sur: string;
}

export type Marque = Record<string, string>;

const AVERTISSEMENT = 'Écrit par scripts/poser-la-marque.mjs — ne pas modifier à la main.';

/**
 * La racine du dépôt, trouvée en remontant jusqu'au `package.json`.
 *
 * **Pas par `import.meta.url`** : sous le harnais d'épreuve, le résoudre en
 * chemin lève — vitest ne sert pas ce module par une URL `file:`.
 */
export function racineDuDepot(depuis: string = process.cwd()): string {
  let d = depuis;

  while (!existsSync(join(d, 'package.json'))) {
    const parent = dirname(d);
    if (parent === d) throw new Error(`package.json introuvable en remontant depuis ${depuis}`);
    d = parent;
  }

  return d;
}

export const cheminSource = (racine = racineDuDepot()) => join(racine, 'marque/couleurs.json');
export const cheminCss = (racine = racineDuDepot()) => join(racine, 'app/marque.css');
export const cheminTypst = (racine = racineDuDepot()) =>
  join(racine, 'typst/paquets/local/azcpge/0.1.0/couleurs.json');

/** Lit la source et rend `{ nom: valeur }`. */
export function lireLaMarque(chemin = cheminSource()): Marque {
  const { couleurs } = JSON.parse(readFileSync(chemin, 'utf8')) as {
    couleurs: Record<string, Couleur>;
  };

  return Object.fromEntries(Object.entries(couleurs).map(([nom, c]) => [nom, c.valeur]));
}

/**
 * **La feuille du socle.** Des variables, pas des règles : elle déclare les
 * couleurs du centre **sans repeindre l'application**. Les employer est une
 * décision d'écran, et elle se prend écran par écran.
 */
export function composerCss(marque: Marque): string {
  const lignes = Object.entries(marque).map(([nom, v]) => `  --marque-${nom}: ${v};`);

  return `/* ${AVERTISSEMENT}\n * Source : marque/couleurs.json */\n:root {\n${lignes.join('\n')}\n}\n`;
}

/** Le JSON que le paquet Typst lit à côté de lui. */
export function composerTypst(marque: Marque): string {
  return `${JSON.stringify({ _: AVERTISSEMENT, ...marque }, null, 2)}\n`;
}
