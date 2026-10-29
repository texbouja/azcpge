# Journal — 0.03.8, le calendrier de chacun

## 29 oct. 2026 — l'ouverture

**Question → réponse (Sadik)** : le porteur de l'emploi du temps de
chacun : « Rétablir diffuseur@ ». Le contenu : « j'aimerais continuer à
voir mon emploi du temps (il est correct et apparemment il prend en compte
les changements ponctuels introduits récemment) ; il s'y ajoute mes colles
selon le même principe ; la nouvelle méthode centralisée de calcul du
temps doit rester et c'est l'ancien système de diffuseur@ qui doit s'y
adapter. » Et : « Il suffit d'adopter un point de vue externe : que doit
voir un membre dans son calendrier. »

**Contradiction — « il prend en compte les changements ponctuels ».**
Relevé du 29 oct. : les 126 événements de « Emploi du temps — Sadik
BOUJAIDA » portent tous `updated` au 15 sept. 2026, 20:46 ; aucun n'a été
réécrit depuis, et aucun compte ne peut plus y écrire. S'il paraît juste,
c'est que l'emploi du temps de septembre et le calcul d'aujourd'hui
coïncident pour lui : un changement ponctuel n'y arriverait pas. À
vérifier avec Sadik sur un changement précis.

**Contradiction — 0.03.7 a cru `diffuseur@` un vestige.** Le plan de 0.03
l'écartait (« chacun publie en son nom ») ; son emploi du temps des
professeurs n'a jamais été repris, et reste le seul que voient les
professeurs.

**Question → réponse (Sadik)** : « Je retire. Effectivement le calendrier
ne montre pas les changements de programmation du 26 oct. » La
contradiction relevée plus haut est confirmée. Et : « la clause des
FOUNDATIONS n'a apparemment pas empêché diffuseur@ de continuer de
vivre » — le besoin métier l'emporte sur la règle posée d'avance (0.02.6,
0.04) ; le plan ne fait plus de FOUNDATIONS un préalable (§ 3.4).

**Question → réponse (Sadik)** : « 1. Les élèves aussi profitent du
système. Leurs colles bougent et c'est contre-intuitif de leur montrer des
séances de colles figées qui ne les concernent pas. 2. La direction et la
scolarité n'ont pas d'emploi du temps dynamique, ils travaillent aux
heures de bureau. Le calendrier ne doit pas montrer leurs charges (qui
sont prévisibles), il doit leur permettre de contrôler le déroulement des
cours dans l'établissement. Ils doivent voir tous les calendriers. Pour
les colles ils voient les créneaux (horaires et profs). S'ils peuvent
sélectionner une classe en particulier depuis la sidebar, ce sera
parfait. 3. Les calendriers de classe seraient le moyen de permettre aux
staff de sélectionner une classe. 4. Idée intéressante mais non
prioritaire. L'information étant disponible ailleurs. » Conséquence
tirée au plan (§ 4) : les calendriers de classe passent chez `diffuseur@`.

**Question → réponse (Sadik)** : « 1. Les élèves aussi profitent du
système. Leurs colles bougent et c'est contre-intuitif de leur montrer des
séances de colles figées qui ne les concernent pas. 2. La direction et la
scolarité n'ont pas d'emploi du temps dynamique, ils travaillent aux
heures de bureau. Le calendrier ne doit pas montrer leurs charges (qui
sont prévisibles), il doit leur permettre de contrôler le déroulement des
cours dans l'établissement. Ils doivent voir tous les calendriers. Pour
les colles ils voient les créneaux (horaires et profs). S'ils peuvent
sélectionner une classe en particulier depuis la sidebar, ce sera
parfait. 3. Les calendriers de classe seraient le moyen de permettre aux
staff de sélectionner une classe. 4. Idée intéressante mais non
prioritaire. L'information étant disponible ailleurs. »

**Chemin écarté — un emploi du temps par élève.** L'agent allait en tirer
un calendrier par personne, et déplacer les calendriers de classe chez
`diffuseur@`. Sadik l'arrête : « On maintient ce qui est récurrent dans les
calendriers des classes, et on traite à part les événements dynamiques.
Leurs données sont agrégées ensuite dans le calendrier. Maintenir un
emploi du temps par élève impliquera un travail conséquent à chaque
changement de programme. Appelle ça un patch ou un diff si tu veux. »
Modèle au plan, § 5.
