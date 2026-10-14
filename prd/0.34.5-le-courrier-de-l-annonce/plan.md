# 0.34.5 — Le courrier de l'annonce

Sadik, 14 oct. 2026 : une annonce ne part plus par courrier en texte
intégral — il lui est arrivé de se tromper de copie. Le titre et le lien de
la page de l'annonce suffisent.

## Le geste

- **Le courrier d'une annonce** porte son titre (en sujet et en tête du
  corps) et le lien de sa page, `/lms/annonces/<id>` — rien d'autre.
  Une annonce partie par erreur se corrige ou se retire sur sa page ; un
  texte parti par courrier ne se rattrape pas.
- Trois envois : la nouvelle annonce du *Mur*, le public élargi d'une
  annonce modifiée, l'annonce d'un cours.
- **L'annonce d'un cours** naît avant son courrier, qui pointe vers sa page
  et non plus vers le cours ; un courrier refusé se consigne, l'annonce
  reste.
- Hors du geste : les publications (titre et description, déjà), les
  commentaires (adressés au seul auteur).

## Lot

1. `courrierDAnnonce`, `pageDeLAnnonce` (`lib/lms/annonces.ts`) ; les trois
   routes ; l'épreuve.

## Lot 2 — les avis de commentaire (Sadik, 14 oct. : « le lecteur de mail
n'interprète pas le Markdown »)

Les quatre avis de commentaire (annonce, article, publication, colle)
portaient le texte du commentaire, en Markdown, montré brut par le lecteur
de courrier. Ils ne portent plus que `Commentaire — <ce dont il parle>` et
le lien (`avisDeCommentaire`, `lib/fils/regles.ts`). Relus aussi, sans
Markdown : la description d'une publication (texte simple, saisi dans une
zone de texte), le rapport de colle (texte fixe, PDF joint), l'avis de
note rendue, le programme de colle (déjà mis en texte).
