/**
 * **Ce que les routes des formulaires partagent** (chantier 0.68) : l'entrée
 * (le Mur ou le LMS), la lecture des réglages d'un corps de requête.
 */
import type { NextRequest } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { instantDeLHeureMurale } from '@/lib/sis/horloge';
import { verifierLaDefinition, type Definition } from '@/lib/formulaires/definition';
import type { MomentDeCorrection, Reglages } from '@/lib/formulaires/en-base';

/** L'entrée : quiconque lit le Mur ou le LMS. */
export async function entrer(request: NextRequest) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return mur;
  return { ...mur, personneId: await personneParAdresse(mur.base, mur.garde.adresse) };
}
export type Entree = Extract<Awaited<ReturnType<typeof entrer>>, { ok: true }>;

const MURAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MOMENTS: MomentDeCorrection[] = ['aussitot', 'a_la_fermeture', 'jamais'];

export type LectureDesReglages = { ok: true; reglages: Reglages } | { ok: false; error: string; champs: string[]; detail?: string };

/**
 * **Les réglages, lus et vérifiés.** Les heures se saisissent à l'heure murale
 * du centre (`AAAA-MM-JJTHH:MM`) et se gardent en instants, par son fuseau.
 */
export function lireLesReglages(corps: Record<string, unknown>, fuseau: string): LectureDesReglages {
  const titre = typeof corps.titre === 'string' ? corps.titre.trim().slice(0, 200) : '';
  if (!titre) return { ok: false, error: 'titre_manquant', champs: ['titre'] };
  const definition = (corps.definition && typeof corps.definition === 'object' ? corps.definition : null) as Definition | null;
  if (!definition) return { ok: false, error: 'definition_invalide', champs: ['definition'] };
  const verdict = verifierLaDefinition(definition);
  if (!verdict.ok) return { ok: false, error: `definition_${verdict.erreur}`, champs: ['definition'], detail: verdict.detail };
  const heure = (v: unknown) => (typeof v === 'string' && MURAL.test(v) ? instantDeLHeureMurale(v, fuseau) : null);
  const ouvreLe = heure(corps.ouvreLe);
  const fermeLe = heure(corps.fermeLe);
  if (ouvreLe && fermeLe && fermeLe <= ouvreLe) return { ok: false, error: 'fermeture_avant_ouverture', champs: ['fermeLe'] };
  const anonyme = corps.anonyme === true;
  return {
    ok: true,
    reglages: {
      titre,
      definition,
      anonyme,
      modifiable: !anonyme && corps.modifiable !== false,
      correction: MOMENTS.includes(corps.correction as MomentDeCorrection) ? (corps.correction as MomentDeCorrection) : 'a_la_fermeture',
      ouvreLe,
      fermeLe
    }
  };
}
