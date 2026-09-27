import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { domaineDe } from '@/lib/sis/adresse';
import { tracer } from '@/lib/sis/trace';
import { IMPORTS } from '@/lib/import/declarations';
import { contexteDesPersonnes, ecrirePersonnes, verifierPersonnes, type LigneDePersonne } from '@/lib/import/personnes';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';

/**
 * POST /api/sis/import/[action] — **vérifier, puis enregistrer** (chantier 0.13).
 *
 * Le navigateur a lu le fichier ; il envoie les lignes telles qu'elles sont
 * dans les cartes, corrigées ou non. Sans `enregistrer`, rien ne s'écrit :
 * chaque ligne revient avec ses erreurs, champ par champ. Avec, les lignes
 * prêtes s'écrivent et celles en erreur restent à corriger.
 *
 * Les deux actions relèvent des inscriptions : écrire dans l'écran, c'est
 * aussi y importer (0.13.2).
 */
const ACCES: Record<string, { ecran: string; action: string; sansClasse: 'eleve' | 'candidat'; avecRang: boolean; classeRequise: boolean }> = {
  eleves: { ecran: 'inscriptions', action: 'ecrire', sansClasse: 'eleve', avecRang: false, classeRequise: true },
  candidats: { ecran: 'inscriptions', action: 'ecrire', sansClasse: 'candidat', avecRang: true, classeRequise: false }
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
  const lignes: LigneDePersonne[] = brutes.map((b, i) => {
    const l = (b ?? {}) as { id?: unknown; source?: unknown; valeurs?: Record<string, unknown>; nouvelle?: unknown };
    const valeurs: Record<string, string> = {};
    for (const champ of declaration.champs) {
      const v = l.valeurs?.[champ.cle];
      valeurs[champ.cle] = typeof v === 'string' ? v.slice(0, 300) : '';
    }
    return {
      id: typeof l.id === 'string' ? l.id : String(i),
      source: typeof l.source === 'string' ? l.source : '',
      valeurs,
      // Le geste de la carte : « ce n'est pas elle, c'est une personne nouvelle ».
      nouvelle: l.nouvelle === true
    };
  });

  const domaine = domaineDe(garde.adresse);
  if (!domaine) return NextResponse.json({ error: 'domaine_inconnu' }, { status: 400 });

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const ctx = await contexteDesPersonnes(base, domaine, anneeScolaire(jourDuCentre(new Date(), fuseau)));
    const verdicts = verifierPersonnes(lignes, ctx, acces.avecRang, acces.classeRequise);

    let ecrites: string[] = [];
    if (corps.enregistrer === true) {
      ecrites = await ecrirePersonnes(base, verdicts, ctx, acces.sansClasse, garde.adresse);
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'import',
        detail: `${action} : ${ecrites.length}/${lignes.length} lignes enregistrées`
      });
    }

    return NextResponse.json({
      lignes: verdicts.map((v) => ({
        id: v.id,
        nature: v.nature,
        erreurs: v.erreurs,
        propre: v.propre,
        trouvee: v.trouvee,
        changements: v.changements,
        ambigue: v.ambigue,
        ecrite: ecrites.includes(v.id)
      }))
    });
  } catch (error) {
    logger.error('SIS : l’import a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
