/**
 * **Les acronymes de cpgekit** (`cpgecommon.sty`, paquet `acronym`) — la forme
 * longue, la forme courte, le pluriel ; et les raccourcis (`\vap`…). Pur.
 */
export interface Acronyme {
  long: string;
  court: string;
  pluriel?: string;
}

export const ACRONYMES: Readonly<Record<string, Acronyme>> = {
  vap: { long: "valeur propre", court: "vap", pluriel: "valeurs propres" },
  vep: { long: "vecteur propre", court: "vep", pluriel: "vecteurs propres" },
  sep: { long: "sous-espace propre", court: "sep", pluriel: "sous-espaces propres" },
  sev: { long: "sous-espace vectoriel", court: "sev", pluriel: "sous-espaces vectoriels" },
  ts: { long: "triangulaire supérieure", court: "ts" },
  tss: { long: "triangulaire supérieure stricte", court: "tss" },
  sp: { long: "symétrique positive", court: "sp" },
  sdp: { long: "symétrique définie positive", court: "sdp" },
  evn: { long: "espace vectoriel normé", court: "evn", pluriel: "espaces vectoriels normés" },
  cpa: { long: "connexe par arcs", court: "cpa", pluriel: "connexes par arcs" },
  uc: { long: "uniformément continue", court: "uc", pluriel: "uniformément continues" },
  uce: { long: "uniformément continue", court: "uc" },
  bon: { long: "base orthonormée", court: "bon", pluriel: "bases orthonormées" },
  pgcd: { long: "plus grand diviseur commun", court: "pgcd" },
  ppcm: { long: "plus petit multiple commun", court: "ppcm" },
  de: { long: "division euclidienne", court: "de" },
  cvs: { long: "converge simplement", court: "cvs" },
  cves: { long: "convergence simple", court: "cvs" },
  cva: { long: "converge absolument", court: "cva" },
  cvea: { long: "convergence absolue", court: "cva" },
  cvu: { long: "converge uniformément", court: "cvu" },
  cveu: { long: "convergence uniforme", court: "cvu" },
  cvuc: { long: "converge uniformément sur tout compact", court: "cvuc" },
  cveuc: { long: "convergence uniforme sur tout compact", court: "cvuc" },
  cvn: { long: "converge normalement", court: "cvn" },
  cven: { long: "convergence normale", court: "cvn" },
  dse: { long: "développable en série entière", court: "dse" },
  rc: { long: "rayon de convergence", court: "rc", pluriel: "rayons de convergence" },
  cpm: { long: "continue par morceaux", court: "cpm", pluriel: "continues par morceaux" },
  cepm: { long: "continuité par morceaux", court: "cepm" },
  va: { long: "variable aléatoire", court: "va", pluriel: "variables aléatoires" },
  var: { long: "variable aléatoire réelle", court: "var", pluriel: "variables aléatoires réelles" },
  vad: { long: "variable aléatoire discrète", court: "vad", pluriel: "variables aléatoires discrètes" },
  vadr: { long: "variable aléatoire discrète réelle", court: "vadr", pluriel: "variables aléatoires discrètes réelles" },
  iid: { long: "indépendantes et identiquement distribuées", court: "iid" },
  eaf: { long: "égalité des accroissements finis", court: "eaf" },
  iaf: { long: "inégalité des accroissements finis", court: "iaf" },
  ics: { long: "inégalité de Cauchy-Schwarz", court: "ics" },
  ipp: { long: "intégration par parties", court: "ipp" },
  itt: { long: "intégration terme à terme", court: "itt" },
  dtt: { long: "dérivation terme à terme", court: "dtt" },
  il: { long: "interversion de limites", court: "il" },
  cvd: { long: "convergence dominée", court: "cvd" },
  tdn: { long: "théorème de la décomposition des noyax", court: "tdn" },
  tch: { long: "théorème de Cayley-Hamilton", court: "tch" },
  tsp: { long: "théorème spectral", court: "tsp" },
  tcd: { long: "théorème de la convergence dominée", court: "tcd" },
  til: { long: "théorème d'interversion de limites", court: "til" },
  tdtt: { long: "théorème de dérivation terme à terme", court: "tdtt" },
  titt: { long: "théorème d'intégration terme à terme", court: "titt" },
  tvi: { long: "théorème des valeurs intérmédiaires", court: "tvi" },
  ticc: { long: "théorème de l'image continue d'un compact", court: "ticc" },
  cscsa: { long: "critère spécial de convergence des séries altérnées", court: "cscsa" },
  edl: { long: "équation différentielle linéaire", court: "edl" },
  sfs: { long: "système fondamental de solutions", court: "sfs" },
};

/** `\vap` → `\ac{vap}`. */
export const RACCOURCIS: Readonly<Record<string, string>> = {"vap": "vap", "vep": "vep", "sev": "sev", "sep": "sep", "evn": "evn", "bon": "bon", "cvs": "cvs", "cvu": "cvu", "cvuc": "cvuc", "cvn": "cvn", "rc": "rc", "cpm": "cpm", "dse": "dse", "var": "var", "vad": "vad", "vadr": "vadr", "iid": "iid"};
