/**
 * **Qui exporte des notes** (Sadik, 27 nov. 2026 : « L'export des notes est
 * interdit au prof quel que soit l'écran »).
 *
 * Une règle, posée ici une fois, que chaque route d'export applique et que
 * chaque écran lit pour montrer ou taire son bouton : exporte qui tient le
 * temps du centre — la scolarité, la direction, l'administration applicative
 * (`edt` en écriture, le critère de `tientLeTemps`). Un professeur lit les
 * notes de ses classes ; il ne les emporte pas.
 *
 * Pure, sans base : le navigateur la lit sur la session SIS.
 */
export function peutExporterLesNotes(ecrans: Record<string, Record<string, string> | undefined> | null | undefined): boolean {
  return ecrans?.edt?.ecrire === 'ecriture';
}
