/**
 * **L'état de la chaîne de composition** (chantier 0.04, lot 9).
 *
 * Le bulletin est un document paginé, composé par Typst. Cette route répond à
 * une seule question : **la chaîne est-elle en état ?** — et elle y répond en
 * composant vraiment, pas en lisant un numéro de version.
 *
 * **Pourquoi composer pour le savoir.** Un binaire présent n'est pas un
 * binaire qui marche : il peut manquer une police, refuser de s'exécuter sous
 * le compte du conteneur, ou avoir été copié tronqué. Le seul contrôle qui
 * vaille est un document produit de bout en bout.
 *
 * **Réservée à qui tient la configuration du centre.** Elle ne rend aucun
 * bulletin et aucune donnée d'élève — seulement de quoi dire si la chaîne
 * tient.
 */
import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { composer, CompositionRefusee, versionDeTypst } from '@/lib/sis/typst';
import { valeurTypst } from '@/lib/sis/typst-valeur';
import { logger } from '@/lib/logger';

/**
 * Le document d'épreuve. Il porte **ce qui casse d'ordinaire** : un guillemet,
 * une barre oblique, un accent, un tiret cadratin, une valeur absente. Une
 * page blanche ne prouverait que l'exécution du binaire.
 */
const EPREUVE = {
  eleve: 'Épreuve "de" chaîne \\ MP2',
  commentaire: 'Accents àéîôù, typographie « ÿ » — et une ligne\nde plus.',
  moyenne: 13.67,
  rang: null as number | null
};

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'parametres', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const version = await versionDeTypst();

  const source = `#set page(width: 300pt, height: 140pt, margin: 12pt)
#set text(font: "Libertinus Serif", size: 9pt)
#let d = ${valeurTypst(EPREUVE)}

= #d.eleve
#d.commentaire

Moyenne : #d.moyenne — rang : #{if d.rang == none [—] else [#d.rang]}
`;

  try {
    const pdf = await composer(source);

    return NextResponse.json({
      tient: true,
      version,
      /** Les octets produits : une chaîne qui rend zéro ne tient pas. */
      octets: pdf.length,
      /** Ce que le gabarit pourra employer sans rien installer. */
      polices: ['Libertinus Serif', 'New Computer Modern', 'DejaVu Sans Mono']
    });
  } catch (error) {
    if (error instanceof CompositionRefusee) {
      logger.error('SIS : la chaîne de composition ne tient pas', {
        refus: error.refus,
        detail: error.detail.slice(0, 500)
      });

      return NextResponse.json(
        { tient: false, version, refus: error.refus, detail: error.detail.slice(0, 2000) },
        { status: 503 }
      );
    }

    throw error;
  }
}
