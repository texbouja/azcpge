/**
 * **Le relevé des colles d'une classe** (chantier 0.22, lot 9 ; 0.22.1) :
 * chaque colle notée, semaine après semaine, avec son colleur.
 *
 * Son droit à lui (`colles`, consulter — 0081 ; l'élève ne l'a pas), la même
 * limite que *Relevés de l'écrit* : la portée des relevés (0.04.10). Qui
 * tient le temps voit toutes les classes ; un professeur, toutes celles où il
 * intervient — cours, colles, simulations —, toutes matières (règle 29) ; un
 * colleur sans classe, ses matières seulement. La moyenne ne se sert pas : elle se calcule dans la
 * page, avec le même calcul que la fiche (`colles-moyenne.ts`).
 *
 * Les semaines sont celles de la classe (`semainesDeColle`) : une colonne par
 * semaine de colle, qu'un élève y soit passé ou non.
 *
 * **Les matières sont celles que la classe colle** (0.22.6) : celles de son
 * colloscope, et celles déjà notées. Tirées des seules notes, une classe sans
 * colle évaluée n'avait aucune grille — l'écran restait vide jusqu'à la
 * première note.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { relevesDeColles } from '@/lib/sis/releve-de-colles';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    return NextResponse.json(await relevesDeColles(baseSis(), verdict.garde));
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colles ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
