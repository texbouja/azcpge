# 0.68 — Les formulaires

Sadik, 17 nov. 2026 : « Il est temps de poser l'infrastructure pour les
forms : que ce soit pour sondages ou pour quiz pédagogiques. » Le plan 0.20
avait réservé les quiz à « un objet à lui, chantier à part ».

## Décisions de Sadik (17 nov.)

- **Les sondages** gagnent leur section au **Mur**, sous le titre
  **Formulaires** — plusieurs écrans à venir ; le premier : **Restauration**.
- **Les quiz** (QCM, à valeur pédagogique) vivent au **LMS**.
- **Les formules** : markdown-it et KaTeX, déjà au dépôt, sont essentiels —
  énoncés et réponses se rendent comme le reste de la plateforme.
- **Les notes des quiz** sont recueillies dans le SIS, **hors des
  bulletins**, comme les simulations (0.33) : ni moyennes, ni bulletin.

## Le modèle proposé

Un sondage et un quiz sont un même objet : des questions, un public, une
fenêtre d'ouverture, des réponses. Ce qui diffère : la correction, et ce qui
se montre après.

- `formulaires` : nature (`sondage`, `quiz`), auteur, définition (JSON
  versionné), public (classes, activités, personnes — ceux du LMS et du Mur),
  ouverture et fermeture, anonymat, réponse modifiable, quand la correction
  se montre.
- `formulaires_reponses` : une réponse par répondant, avec la version de la
  définition qu'elle a reçue ; pour un quiz, son score.

## La brique proposée : SurveyJS (`survey-core`, `survey-react-ui`)

MIT, 3.2.6 (17 nov. 2026), ~450 k téléchargements par semaine : rendu,
validation, mode quiz (bonnes réponses, score), minuteur, logique
conditionnelle, ordre aléatoire, langues fr/en/ar. **Son éditeur
(`survey-creator`) est sous licence commerciale : l'éditeur sera le nôtre**,
réduit aux types utiles (choix unique ou multiple, vrai/faux, numérique à
tolérance, texte, échelle, classement), écrivant le JSON de SurveyJS. Les
formules passent par son point de rendu du texte (markdown-it + KaTeX).
**La correction se fait au serveur**, par `survey-core` en Node : le
navigateur de l'élève ne reçoit pas les bonnes réponses avant la fermeture.

À éprouver avant adoption (comme `write-excel-file`, 0.04.11) : le poids
dans le navigateur (76 Mo décompressés, thèmes et langues compris), aucun
appel extérieur, l'habillage aux couleurs de la plateforme, le téléphone.

## Lots (à préciser)

1. L'épreuve de SurveyJS — après l'accord sur la dépendance.
2. Le socle : tables, droits, publics, version de la définition, correction
   au serveur.
3. L'éditeur (types utiles, formules).
4. Les sondages : *Mur › Formulaires › Restauration*.
5. Les quiz : au LMS ; les notes recueillies au SIS, hors bulletins ;
   l'export des résultats (0.04.11), les rappels dans *Mes tâches*.
