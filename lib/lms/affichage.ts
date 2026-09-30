/**
 * **Montrer une date sans en emprunter le fuseau.**
 *
 * Tout arrive **en heure murale**, `AAAA-MM-JJTHH:MM` : un instant (la date
 * de publication) est converti **au serveur**, qui détient le fuseau du centre
 * et une base de fuseaux à jour (`heureMuraleDuCentre`). Le navigateur ne
 * convertit rien : sa base peut être périmée — Chromium 147 ignore encore le
 * retour du Maroc à GMT (0.24). Il ne fait que mettre les chiffres en mots,
 * en UTC, la seule zone qu'aucune base ne peut avoir fausse.
 */
function enUtc(mural: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(mural);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0))) : null;
}

/** `2026-09-30T20:47` → « 30 sept. 2026, 20:47 ». */
export function heureMuraleEnMots(mural: string, locale: string): string {
  const d = enUtc(mural);
  return d ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d) : mural;
}

/** `2026-09-30T20:47` → « 30 sept. 2026 ». */
export function jourMuralEnMots(mural: string, locale: string): string {
  const d = enUtc(mural);
  return d ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(d) : mural;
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
