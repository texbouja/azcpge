import type { NextRequest } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran, type Garde } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { peutFormer, type Qui } from '@/lib/lms/cohortes';

/**
 * **Qui demande, pour les routes des cohortes du LMS** (0.20.1, lot 2) : le
 * garde de l'écran `lms`, la personne, l'année du centre. Qui ne publie pas
 * et n'a pas le regard de la direction ne trouve rien ici (404).
 */
export async function demandeur(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict;
  const garde: Garde = verdict.garde;
  const base = baseSis();
  const qui: Qui = {
    adresse: garde.adresse,
    personneId: await personneParAdresse(base, garde.adresse),
    publier: garde.peut('lms', 'publier'),
    tout: !!garde.session.ecrans.lms?.consulter_tout
  };
  if (!peutFormer(qui)) return { ok: false as const, reponse: Response.json({ error: 'Introuvable' }, { status: 404 }) };
  const { fuseau } = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), fuseau);
  return { ok: true as const, garde, base, qui, aujourdhui, annee: anneeScolaire(aujourdhui) };
}
