/**
 * **Montrer une date sans en emprunter le fuseau.**
 *
 * Un instant (la date de publication) se montre dans le fuseau du centre, qui
 * arrive en argument — jamais celui du navigateur, ni celui de la machine.
 * Une heure murale (l'heure programmée) n'a pas de fuseau : elle se montre
 * telle qu'écrite, sans passer par `Date`.
 */
export function instantAffiche(iso: string, fuseau: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: fuseau, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export function jourAffiche(iso: string, fuseau: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: fuseau, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

/** `2026-10-02T08:00` → `02/10/2026 08:00`. */
export function heureMuraleAffichee(mural: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(mural);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : mural;
}

/** Une taille lisible : `1,2 Mo`. */
export function tailleAffichee(octets: number | null, locale: string): string {
  if (octets === null || octets === undefined) return '';
  const unites = locale.startsWith('fr') ? ['o', 'Ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB'];
  let v = octets;
  let i = 0;
  while (v >= 1024 && i < unites.length - 1) {
    v /= 1024;
    i++;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v)} ${unites[i]}`;
}
