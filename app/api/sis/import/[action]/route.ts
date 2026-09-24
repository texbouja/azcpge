import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { domaineDe } from '@/lib/sis/adresse';
import { tracer } from '@/lib/sis/trace';
import { IMPORTS } from '@/lib/import/declarations';
import type { LigneImportee } from '@/lib/import/lecture';
import { contexteDesPersonnes, ecrirePersonnes, verifierPersonnes } from '@/lib/import/personnes';
import { logger } from '@/lib/logger';

/**
 * POST /api/sis/import/[action] — **vérifier, puis enregistrer** (chantier 0.13).
 *
 * Le navigateur a lu le fichier ; il envoie les lignes telles qu'elles sont
 * dans les cartes, corrigées ou non. Sans `enregistrer`, rien ne s'écrit :
 * chaque ligne revient avec ses erreurs, champ par champ. Avec, les lignes
 * prêtes s'écrivent et celles en erreur restent à corriger.
 *
 * Chaque action dit l'écran et l'action du RBAC qui l'ouvrent : la rentrée
 * garde son écran d'import, les candidats relèvent des inscriptions.
 */
const ACCES: Record<string, { ecran: string; action: string; sansClasse: 'eleve' | 'candidat'; avecRang: boolean }> = {
  rentree: { ecran: 'import', action: 'ecrire', sansClasse: 'eleve', avecRang: false },
  candidats: { ecran: 'inscriptions', action: 'ecrire', sansClasse: 'candidat', avecRang: true }
};

const MAX_LIGNES = 2000;

export async function POST(request: NextRequest, contexte: { params: Promise<{ action: string }> }) {
  const { action } = await contexte.params;
  const acces = ACCES[action];
  const declaration = IMPORTS[action];
  if (!acces || !declaration) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  const verdict = await exigerEcran(request, acces.ecran, acces.action, 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;

  const corps = (await request.json().catch(() => ({}))) as { lignes?: unknown; enregistrer?: unknown };
  const brutes = Array.isArray(corps.lignes) ? corps.lignes.slice(0, MAX_LIGNES) : [];
  if (brutes.length === 0) return NextResponse.json({ error: 'fichier_vide' }, { status: 400 });

  // Seuls les champs déclarés passent : le reste d'une ligne n'existe pas ici.
  const lignes: LigneImportee[] = brutes.map((b, i) => {
    const l = (b ?? {}) as { id?: unknown; source?: unknown; valeurs?: Record<string, unknown> };
    const valeurs: Record<string, string> = {};
    for (const champ of declaration.champs) {
      const v = l.valeurs?.[champ.cle];
      valeurs[champ.cle] = typeof v === 'string' ? v.slice(0, 300) : '';
    }
    return { id: typeof l.id === 'string' ? l.id : String(i), source: typeof l.source === 'string' ? l.source : '', valeurs };
  });

  const domaine = domaineDe(garde.adresse);
  if (!domaine) return NextResponse.json({ error: 'domaine_inconnu' }, { status: 400 });

  try {
    const base = baseSis();
    const ctx = await contexteDesPersonnes(base, domaine);
    const verdicts = verifierPersonnes(lignes, ctx, acces.avecRang);

    let ecrites: string[] = [];
    if (corps.enregistrer === true) {
      ecrites = await ecrirePersonnes(base, verdicts, ctx, acces.sansClasse);
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'import',
        detail: `${action} : ${ecrites.length}/${lignes.length} lignes enregistrées`
      });
    }

    return NextResponse.json({
      lignes: verdicts.map((v) => ({ id: v.id, erreurs: v.erreurs, propre: v.propre, ecrite: ecrites.includes(v.id) }))
    });
  } catch (error) {
    logger.error('SIS : l’import a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
