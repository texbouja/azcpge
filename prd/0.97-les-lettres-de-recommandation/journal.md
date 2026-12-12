# Journal — 0.97 Les lettres de recommandation

## 12 déc. 2026

- **Question** (Sadik) : une lettre remise peut-elle être rouverte par
  l'enseignant (nouveau PDF, élève averti), ou reste-t-elle figée sauf
  réouverture par la direction ? Plan § 6.1.
- **Question** (Sadik) : champs à remplir dans le modèle (`{{eleve}}`,
  `{{classe}}`, `{{enseignant}}`, `{{matiere}}`, `{{date}}`) à la copie ?
  Plan § 6.2.
- **Question** (Sadik) : rôle `staff` (scolarité) — lecture, demande, ou
  rien ? Plan § 6.3.
- **Question** (Sadik) : avis — tâche *Mes tâches* à l'enseignant
  (échéance = date limite), avis à l'élève à la remise ? Plan § 6.4.
- **Contradiction** : le Drive du centre n'a pas de racine `direction/`
  (racines : `professeurs/`, `communs/`, `eleves/`) ; les modèles en
  ouvrent une, ou vont sous `communs/`. À trancher au lot 1.
- **Réponse** (Sadik, 12 déc.) : « tranche toi-même » pour § 6.1 à 6.4 de
  la première version. Choix consignés au plan § 7 (reprise par
  l'enseignant ; champs à la copie ; scolarité en lecture de la liste
  sans les lettres ; avis tâche + cloche + courrier).
- **Question** (Sadik) : dérivé du modèle au nom de l'élève ? Réponse de
  l'agent : oui, champs `{{…}}` remplacés à la copie (plan § 4). Écueil
  technique à éprouver au lot 2 : Word fragmente un champ en plusieurs
  `<w:r>` (correcteur, révisions) ; il faut fusionner les runs avant de
  remplacer. `jszip` est déjà dans les dépendances.
- **Contradiction** : `personnes` n'a pas de genre ; pas de champ
  il/elle, M./Mme (plan § 4).
