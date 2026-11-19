# Journal — 0.68.3 l'import des formulaires

## 19 nov. 2026

**Chemin écarté** : importer la définition SurveyJS telle quelle. Un
modèle d'IA la produirait, mais il faudrait lui apprendre SurveyJS (ses
propriétés, ses pièges : le séparateur `|` des choix, les bonnes réponses
liées aux valeurs), et le format serait lié à la bibliothèque. Un format à
nous, aux clés françaises, est plus court à décrire et plus stable.

**Chemin écarté** : les formats d'échange de quiz (GIFT de Moodle, Aiken).
Texte à balises, sans réglages ni barème par question, et les formules
`$…$` y entrent en conflit avec leurs caractères réservés.
