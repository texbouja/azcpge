import type { Acteur } from '@/lib/lms/acces';
import { enoncesEnregistres } from '@/lib/lms/enonces';
import { lesPlanches, type Colle } from '@/lib/lms/planche';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';
import { expedierCourrier } from '@/lib/sis/courrier';
import type { FormatDesPlanches } from '@/lib/sis/format-des-planches';
import { imposer } from '@/lib/sis/imposition';
import { sourceDesPlanchesDuGroupe } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { logger } from '@/lib/logger';

/**
 * **Envoyer à chaque élève sa planche** (Sadik, 13 nov. 2026) — dans *Mes
 * colles* et *Mes simulations*, vue *Planche*, au geste du colleur : chaque
 * élève reçoit la sienne, en PDF, de l'adresse du colleur. C'est le PDF du
 * bouton *PDF*, réglé sur une planche par page, en A5 portrait.
 */
export const FORMAT_DE_L_ENVOI: FormatDesPlanches = { papier: 'A5', paysage: false, par: 1 };

export interface EnvoiDesPlanches {
  envoyes: string[];
  /** Les élèves sans planche enregistrée : rien ne part pour eux. */
  sansPlanche: string[];
  echecs: Array<{ eleveId: string; raison: string }>;
}

const nomDuFichier = (colle: Colle) => {
  const matiere = colle.matiere.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `planche-${matiere || 'colle'}-${colle.debut.slice(0, 10)}.pdf`;
};

/** La planche d'un élève, seule, au format de l'envoi ; `null` s'il n'en a pas. */
export async function laPlancheDe(acteur: Acteur, colle: Colle, creneauId: string, semaine: string, eleveId: string): Promise<Buffer | null> {
  const eleve = colle.eleves.find((e) => e.id === eleveId);
  if (!eleve) return null;
  const fichiers: Record<string, Buffer> = {};
  const enonces = (await enoncesEnregistres(acteur, creneauId, semaine, eleveId, fichiers))?.enonces ?? null;
  if (!enonces) return null;
  const { programme } = await lesPlanches(acteur.base, creneauId, semaine);
  const { eleves: _e, debut: _d, fin: _f, matiereId: _m, seanceId: _s, appelFait: _a, colleurId: _c, ...commun } = colle;
  const cases = await composer(
    sourceDesPlanchesDuGroupe({ ...commun, programme }, [{ eleve: eleve.nom, enonces }], await lePreambuleDuCentre(acteur.base), FORMAT_DE_L_ENVOI),
    'pdf',
    Object.keys(fichiers).length ? fichiers : undefined
  );
  return imposer(cases, FORMAT_DE_L_ENVOI);
}

/** Chaque élève, sa planche : un envoi chacun ; l'échec de l'un n'arrête pas les autres. */
export async function envoyerLesPlanches(acteur: Acteur, colle: Colle, creneauId: string, semaine: string): Promise<EnvoiDesPlanches> {
  const resultat: EnvoiDesPlanches = { envoyes: [], sansPlanche: [], echecs: [] };
  for (const eleve of colle.eleves) {
    try {
      if (!eleve.email) throw new Error('élève sans adresse');
      const pdf = await laPlancheDe(acteur, colle, creneauId, semaine, eleve.id);
      if (!pdf) {
        resultat.sansPlanche.push(eleve.id);
        continue;
      }
      await expedierCourrier(acteur.creds, {
        destinataire: eleve.email,
        sujet: `Planche de colle de ${colle.matiere} — ${colle.creneau}`,
        corps: `${eleve.nom},\n\nLa planche de ta colle de ${colle.matiere} (${colle.creneau}) est en pièce jointe.\n\n${colle.colleur}\n`,
        pieces: [{ nom: nomDuFichier(colle), type: 'application/pdf', octets: pdf }],
        lien: '/lms/colles'
      });
      resultat.envoyes.push(eleve.id);
    } catch (e) {
      const raison = e instanceof CompositionRefusee ? e.refus : e instanceof Error ? e.message : String(e);
      logger.warn('LMS : planche non envoyée', { eleveId: eleve.id, raison });
      resultat.echecs.push({ eleveId: eleve.id, raison });
    }
  }
  return resultat;
}
