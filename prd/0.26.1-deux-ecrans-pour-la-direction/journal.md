# Journal — 0.26.1, deux écrans pour la direction

## 1ᵉʳ oct. 2026 — l'ouverture

**Chemin écarté** : l'écran unique de 0.26, *Publications* et *Cahier* en
onglets sous une même période. Le cahier est journalier, une publication
couvre une semaine ou plus ; une période commune donnait à l'un des deux une
échelle fausse (Sadik). D'où deux écrans, et *Publications* sans *jour*.

## 1ᵉʳ oct. 2026 — la recette

**Contradiction** : l'en-tête d'un cahier comptait sans entrée une séance
finie dans la journée, quand sa ligne attendait le lendemain pour le dire
(règle de 0.26, vue au *Jour*). La route dit désormais, par séance, si elle
est finie à l'heure du centre ; l'en-tête et la ligne lisent la même donnée.

## 1ᵉʳ oct. 2026 — les sections pliées, la connexion

**Question → réponse (Sadik)** : les sections sont pliables, pliées par
défaut — sinon l'écran s'encombre et s'allonge.

**Contradiction** : « le problème de connexion est revenu ». Côté serveur,
tout répond (connexions acceptées, aucune adresse marocaine bloquée par
Stalwart). Les journaux nginx montrent en revanche deux défauts du retour
après connexion : le chemin retenu y arrivait doublé (`/fr/fr/lms/cours`,
page inexistante), et la soumission du formulaire poussait vers la fiche en
même temps que l'effet de connexion poussait vers ce chemin. Corrigés hors
chantier (`fix(connexion)`). Un poste (Linux, 41.248.148.61) revient
pourtant à l'écran de connexion juste après s'être connecté, sans autre
requête vers le socle : sa cause reste à lire dans la console du navigateur.
