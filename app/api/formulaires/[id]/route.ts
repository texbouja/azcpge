/**
 * **Un formulaire** (chantier 0.68).
 *
 * GET — qui le gère : tout, bonnes réponses, réglages et public compris ; qui
 * y répond : ce qu'il remplit, sa réponse, la correction quand elle est due.
 * PATCH — qui le gère : `{ action: 'publier' | 'retirer' }`, ou ses réglages
 * (et, au Mur, son public).
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { formulaires } from '@/db/schema';
import { publicDemande } from '@/lib/lms/mur-route';
import { entrer, lireLesReglages } from '@/lib/formulaires/route';
import { gereLeFormulaire } from '@/lib/formulaires/acces';
import { etatDOuverture, formulaireDuRepondant, modifierLeFormulaire, publicDe, publierLeFormulaire } from '@/lib/formulaires/en-base';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { quizFermeA } from '@/lib/lms/quiz-publie';

const INTROUVABLE = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const { id } = await ctx.params;
  try {
    const [f] = await e.base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
    if (!f) return INTROUVABLE();
    // Le quiz d'une publication fermée à la direction l'est aussi (0.68.4) : on n'y lit que sa copie.
    const ferme = f.espace === 'lms' && (await quizFermeA(e.base, id, e.garde.adresse));
    if (!ferme && gereLeFormulaire(e.garde, f)) {
      const mural = (d: Date | null) => (d ? heureMuraleDuCentre(d, e.fuseau) : null);
      return NextResponse.json({
        gerer: true,
        formulaire: {
          id: f.id,
          nature: f.nature,
          espace: f.espace,
          categorie: f.categorie,
          titre: f.titre,
          description: f.description,
          prerequis: f.prerequis,
          definition: f.definition,
          anonyme: f.anonyme,
          modifiable: f.modifiable,
          correction: f.correction,
          ouvreLe: mural(f.ouvreLe),
          fermeLe: mural(f.fermeLe),
          etat: etatDOuverture(f, new Date()),
          public: await publicDe(e.base, id),
          // L'écrire (0.68.2) : l'auteur d'un quiz seul ; la direction le lit.
          ecrire: gereLeFormulaire(e.garde, f, { ecrire: true })
        }
      });
    }
    if (!e.personneId) return INTROUVABLE();
    const vu = await formulaireDuRepondant(e.base, id, e.personneId, new Date());
    if (!vu) return INTROUVABLE();
    // Les heures à l'heure murale du centre : l'écran les lit telles quelles.
    const m = (iso: string | null) => (iso ? heureMuraleDuCentre(new Date(iso), e.fuseau) : null);
    return NextResponse.json({ gerer: false, formulaire: { ...vu, ouvreLe: m(vu.ouvreLe), fermeLe: m(vu.fermeLe) } });
  } catch (error) {
    logger.error('Formulaires : la lecture a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  const { id } = await ctx.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const [f] = await e.base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
    if (!f || !gereLeFormulaire(e.garde, f, { ecrire: true })) return INTROUVABLE();
    const trace = (detail: string) => tracer({ sujet: e.garde.adresse, role: e.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'formulaire', objetId: id, detail });
    if (corps.action === 'publier' || corps.action === 'retirer') {
      await publierLeFormulaire(e.base, id, corps.action === 'publier');
      await trace(`« ${f.titre} » ${corps.action === 'publier' ? 'publié' : 'retiré'}`);
      return NextResponse.json({ ok: true });
    }
    const lecture = lireLesReglages(corps, e.fuseau);
    if (!lecture.ok) return NextResponse.json(lecture, { status: 400 });
    const lePublic = f.espace === 'mur' && (corps.classeIds || corps.eleves || corps.professeurs) ? await publicDemande(e, corps) : undefined;
    const issue = await e.base.transaction((tx) => modifierLeFormulaire(tx, id, { ...lecture.reglages, public: lePublic }));
    if (issue !== 'ok') return NextResponse.json({ error: issue }, { status: issue === 'introuvable' ? 404 : 409 });
    await trace(`« ${lecture.reglages.titre} » corrigé`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('Formulaires : la correction a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
