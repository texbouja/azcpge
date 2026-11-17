import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { evaluationDansLesPaires, pairesDuLecteur } from '@/lib/sis/rapports-portee';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { compteLms } from '@/lib/lms/fichiers';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { enonceDeLEvaluation, enReponse, fichierRecu } from '@/lib/lms/extraits';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/sis/rapports-de-colle/enonce?rapport=<évaluation>&nom=<fichier>
 * — **un fichier de l'énoncé, tel que l'élève l'a reçu**, pour la direction
 * (0.22.13, lot 4) : la carte du rapport montre ce que l'élève a vu, ses
 * pages recadrées, pas le dépôt entier. Le dépôt, lui, se lit dans *Files*.
 */
const SUJET = 'sis:enonce-recu';
const INTROUVABLE = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'rapports_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const rapport = request.nextUrl.searchParams.get('rapport') ?? '';
  const nom = request.nextUrl.searchParams.get('nom') ?? '';
  if (!rapport || !nom) return INTROUVABLE();
  try {
    const base = baseSis();
    // Le professeur ne lit que les rapports de ses matières dans ses classes (0.04.10).
    const paires = await pairesDuLecteur(base, verdict.garde.adresse, verdict.garde.session.roles, anneeScolaire(jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau)));
    if (paires && !(await evaluationDansLesPaires(base, rapport, paires))) return INTROUVABLE();
    const enonce = await enonceDeLEvaluation(base, rapport);
    if (!enonce?.inclus.some((f) => f.nom === nom)) return INTROUVABLE();
    const creds = await droitsDesTaches(SUJET);
    if (!creds) return INTROUVABLE();
    const lmsId = await compteLms(creds, verdict.garde.adresse.split('@')[1] ?? '');
    if (!lmsId) return INTROUVABLE();
    const recu = await fichierRecu(base, creds, lmsId, enonce, nom).catch((e: unknown) => {
      oublierLesDroits(SUJET);
      throw e;
    });
    return recu ? enReponse(recu, nom) : INTROUVABLE();
  } catch (error) {
    return echec(error);
  }
}
