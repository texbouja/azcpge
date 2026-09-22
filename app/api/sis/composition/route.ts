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
import { composer, CompositionRefusee, polices, versionDeTypst } from '@/lib/sis/typst';
import { valeurTypst } from '@/lib/sis/typst-valeur';
import { logger } from '@/lib/logger';

/**
 * Le document d'épreuve. Il porte **ce qui casse d'ordinaire** : un guillemet,
 * une barre oblique, un accent, un tiret cadratin, une valeur absente. Une
 * page blanche ne prouverait que l'exécution du binaire.
 *
 * **Et il passe par le style de maison**, `@local/azcpge` : c'est la seule
 * façon de vérifier d'un coup que le paquet local se résout, que la police
 * qu'il nomme existe, et que la chaîne compose.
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

  const source = `#import "@local/azcpge:0.1.0": *

#let d = ${valeurTypst(EPREUVE)}

#show: feuille.with(titre: "Épreuve de chaîne", sous-titre: "recette", pied: "épreuve")

#v(4mm)
#bandeau(
  vedette: (titre: "Moyenne", valeur: nombre(d.moyenne), taille: 17pt, poids: "semibold"),
  (titre: "Élève", valeur: d.eleve, largeur: 1.6fr),
  (titre: "Classe", valeur: "MP2"),
  (titre: "Rang", valeur: rang(d.rang, 89)),
)

#v(4mm)
#cartouche[Chiffres]
#table(
  columns: 3,
  table.header(cartouche[Moyenne], cartouche[Rang], cartouche[Appréciation]),
  note(nombre(d.moyenne)), rang(d.rang, 89), appreciation(d.commentaire),
)

#manque[Ce qui manque se dit en teal, jamais en rouge.]
#voix(d.commentaire)
`;

  try {
    const pdf = await composer(source);

    return NextResponse.json({
      tient: true,
      version,
      /** Les octets produits : une chaîne qui rend zéro ne tient pas. */
      octets: pdf.length,
      /**
       * **Ce que les gabarits peuvent nommer.** Une famille absente ne se
       * signale qu'à la composition, et alors il est trop tard : c'est ce
       * qu'on regarde après avoir déposé un `.ttf` dans `typst/polices/`.
       */
      polices: await polices(),
      /** Où Typst cherche — pour que la pose se vérifie au lieu de se deviner. */
      chemins: {
        polices: process.env.TYPST_FONT_PATHS ?? null,
        paquets: process.env.TYPST_PACKAGE_PATH ?? null,
        systeme: process.env.TYPST_IGNORE_SYSTEM_FONTS ? 'ignorées' : 'cherchées'
      }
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
