/**
 * **Importer un colloscope — vérifier, puis enregistrer** (chantier 0.22,
 * lot 3), par le chemin commun des imports (0.13).
 *
 * Le navigateur lit le classeur et envoie les feuilles actives **brutes** ;
 * le serveur les relit (`lireColloscope`) — une seule lecture fait foi.
 * Sans `enregistrer`, rien ne s'écrit : chaque feuille revient avec sa classe,
 * ses fautes, et la liste des colleurs rapprochés. Avec, les feuilles prêtes
 * remplacent le colloscope de leur classe, et **les colleurs employés sont
 * retenus** : enregistrer vaut confirmation.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireColloscope } from '@/lib/import/colloscope';
import { verifierColloscope, type ChoixDeLImport } from '@/lib/import/colloscope-verification';
import { contexteColloscope, ecrireColloscope, retenirLesColleurs } from '@/lib/sis/colloscope-en-base';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

const MAX_FEUILLES = 20;
const MAX_LIGNES = 200;

const texteDe = (v: unknown) => (typeof v === 'string' ? v.slice(0, 300) : typeof v === 'number' ? String(v) : null);

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;

  const corps = (await request.json().catch(() => ({}))) as { feuilles?: unknown; choix?: ChoixDeLImport; enregistrer?: unknown; nature?: unknown };
  // Colle ou simulation de l'oral (0.14, lot 6) : chacune son colloscope.
  const nature = natureDeColloscope(corps.nature);
  const brutes = Array.isArray(corps.feuilles) ? corps.feuilles.slice(0, MAX_FEUILLES) : [];
  if (!brutes.length) return NextResponse.json({ error: 'fichier_vide' }, { status: 400 });

  // Seul du texte passe : une cellule est une chaîne, ou rien.
  const lues = brutes.map((b) => {
    const f = (b ?? {}) as { nom?: unknown; lignes?: unknown };
    const lignes = (Array.isArray(f.lignes) ? f.lignes.slice(0, MAX_LIGNES) : []).map((l) =>
      Array.isArray(l) ? l.slice(0, 80).map(texteDe) : []
    );
    return lireColloscope(typeof f.nom === 'string' ? f.nom.slice(0, 60) : '', lignes);
  });

  const choix: ChoixDeLImport = {
    classes: typeof corps.choix?.classes === 'object' ? corps.choix.classes : undefined,
    colleurs: typeof corps.choix?.colleurs === 'object' ? corps.choix.colleurs : undefined
  };

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const ctx = await contexteColloscope(base, anneeScolaire(jourDuCentre(new Date(), fuseau)), nature, estDeDemonstration(garde.adresse));
    const { feuilles, colleurs } = verifierColloscope(lues, ctx, choix);

    const ecrites: string[] = [];
    if (corps.enregistrer === true && feuilles.some((f) => f.pret)) {
      await base.transaction(async (tx) => {
        for (const [i, f] of feuilles.entries()) {
          if (!f.pret) continue;
          await ecrireColloscope(tx, lues[i], f, colleurs, garde.adresse, nature);
          ecrites.push(f.feuille);
        }
        await retenirLesColleurs(tx, colleurs, garde.adresse);
      });

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'colloscope',
        detail: `${ecrites.length}/${feuilles.length} feuille(s) : ${feuilles
          .filter((f) => ecrites.includes(f.feuille))
          .map((f) => f.classe?.nom)
          .join(', ')}`
      });
    }

    return NextResponse.json({
      feuilles: feuilles.map((f) => ({ ...f, ecrite: ecrites.includes(f.feuille) })),
      colleurs,
      // Pour choisir un colleur ou une classe à la main.
      personnes: ctx.colleurs.map((p) => ({ id: p.id, nom: `${p.nom} ${p.prenom}` })),
      classes: [...ctx.classes.values()].map((c) => ({ id: c.id, nom: c.nom }))
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : l’import du colloscope a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
