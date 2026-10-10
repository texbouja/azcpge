/**
 * **La source d'un texte en cours de frappe** (0.32.4) — le texte vit ici,
 * hors de l'état React : une frappe ne refait aucun rendu de l'écran. Qui en
 * a besoin s'abonne (la visionneuse, après sa pause) ou la lit au moment
 * voulu (l'enregistrement, le PDF).
 *
 * `differe` : le texte se calcule à la lecture seulement — le texte riche ne
 * se sérialise pas à chaque touche.
 */
export interface SourceDeTexte {
  lire(): string;
  ecrire(texte: string): void;
  /** Le texte change, mais ne se calcule qu'à la prochaine lecture. */
  differer(calcul: () => string): void;
  abonner(suivre: () => void): () => void;
}

export function creerSource(initial = ''): SourceDeTexte {
  let texte = initial;
  let calcul: (() => string) | null = null;
  const abonnes = new Set<() => void>();
  const prevenir = () => abonnes.forEach((f) => f());
  return {
    lire() {
      if (calcul) {
        texte = calcul();
        calcul = null;
      }
      return texte;
    },
    ecrire(t) {
      calcul = null;
      if (t === texte) return;
      texte = t;
      prevenir();
    },
    differer(c) {
      calcul = c;
      prevenir();
    },
    abonner(suivre) {
      abonnes.add(suivre);
      return () => abonnes.delete(suivre);
    }
  };
}
