/**
 * **Le rattrapage de colle — ce qui se lit, et ce que publier exige**
 * (chantier 0.22, lot 4).
 *
 * Un rattrapage est un événement `colle` de l'Agenda. Comme un DS, il se
 * programme incomplet et se **publie** quand il est prêt : la publication, et
 * elle seule, exige tout ce qu'il faut pour que la colle ait lieu.
 *
 * Pur : rien ici ne touche la base.
 */
import { groupeDeColle } from '@/lib/sis/groupe-colle';

export interface FaceColle {
  /** Les groupes visés, conformés (`G3`), sans doublon. */
  groupes: string[];
  /** Les élèves nommés (0.22.16), à côté des groupes ou à leur place ; absent : ceux d'avant restent. */
  eleves?: string[];
  colleurId: string | null;
  /** Ce que le staff a écrit, tel quel. */
  salle: string | null;
}

export type LectureFaceColle = { ok: true; face: FaceColle } | { ok: false; error: string; champs: string[] };

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** La face d'un rattrapage, telle qu'envoyée par la fenêtre de l'Agenda. */
export function lireLaFaceColle(corps: Record<string, unknown>): LectureFaceColle {
  const brutes = Array.isArray(corps.groupes) ? corps.groupes : [];
  const groupes: string[] = [];

  for (const brute of brutes) {
    const lu = groupeDeColle(texte(brute));
    if (!lu.ok) return { ok: false, error: 'groupe_colle_invalide', champs: ['groupes'] };
    if (lu.valeur && !groupes.includes(lu.valeur)) groupes.push(lu.valeur);
  }

  return {
    ok: true,
    face: {
      groupes,
      ...(Array.isArray(corps.eleves) ? { eleves: [...new Set(corps.eleves.map(texte).filter(Boolean))] } : {}),
      colleurId: texte(corps.colleurId) || null,
      salle: texte(corps.salle) || null
    }
  };
}

export interface RattrapageAPublier extends FaceColle {
  classeIds: string[];
  matiereId: string | null;
  debutLe: string;
  finLe: string;
}

/**
 * **Ce qui manque pour publier**, champ par champ — vide quand il est prêt.
 *
 * Une classe au moins ; plusieurs quand il réunit des élèves nommés de
 * plusieurs classes au même créneau (0.22.16, lot 4 ; Sadik, 15 nov. 2026).
 * Des groupes de colle, seulement dans une classe : ils n'ont de sens que
 * dans la leur. Un jour, et un seul : une colle dure une heure.
 */
export function manqueAPublier(r: RattrapageAPublier): string[] {
  return [
    (r.classeIds.length === 0 || (r.groupes.length > 0 && r.classeIds.length !== 1)) && 'classeIds',
    r.groupes.length === 0 && !(r.eleves?.length) && 'groupes',
    !r.matiereId && 'matiereId',
    !r.colleurId && 'colleurId',
    r.debutLe !== r.finLe && 'finLe'
  ].filter((c): c is string => !!c);
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** `2026-11-19` → « jeudi 19 novembre 2026 ». Un jour mural : ni instant, ni fuseau. */
export function jourEnLettres(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  const rang = (new Date(Date.UTC(a, m - 1, j)).getUTCDay() + 6) % 7;
  return `${JOURS[rang]} ${j} ${MOIS[m - 1]} ${a}`;
}

export interface AvisDeRattrapage {
  matiere: string;
  classe: string;
  groupes: string[];
  colleur: string;
  jour: string;
  heureDebut: string;
  heureFin: string;
  salle: string | null;
}

/** **L'avis** que reçoivent les élèves des groupes et le colleur. Des données, pas de prose. */
export function avisDeRattrapage(a: AvisDeRattrapage): { sujet: string; corps: string } {
  const jour = jourEnLettres(a.jour);
  return {
    sujet: `Colle de rattrapage — ${a.matiere}, ${jour}, ${a.heureDebut}`,
    corps: [
      `Matière : ${a.matiere}`,
      `Colleur : ${a.colleur}`,
      `Jour : ${jour}`,
      `Heure : ${a.heureDebut}–${a.heureFin}`,
      `Salle : ${a.salle ?? 'à définir'}`,
      `Classe : ${a.classe}`,
      `Groupes : ${a.groupes.join(', ')}`
    ].join('\n')
  };
}
