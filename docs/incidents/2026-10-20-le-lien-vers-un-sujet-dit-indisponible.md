# 20 oct. 2026 — le lien vers un sujet dit « module indisponible »

## Ce qui est tombé

Un article du Mur porte un lien vers un sujet de concours. Ouvert depuis
un téléphone, le lien mène à l'écran *Sujets de concours*, qui affiche
« Le module LMS est indisponible. Réessayez plus tard. ». Le module
fonctionne : la liste des sujets, ouverte par le menu, s'affiche.

## La chronologie

- Le lien est écrit par l'agent dans l'article, encore en brouillon.
- Sadik l'ouvre au téléphone et envoie la capture. L'adresse affichée
  commence par `/en/`.
- Le correctif est en ligne le même jour.

## Le diagnostic

- **Première hypothèse (Sadik) : un routage cassé en général.** Un lien
  `/mur/…` sans langue est redirigé (307) vers `/<langue>/mur/…` d'après
  le cookie de langue ou `Accept-Language`. La redirection est correcte,
  mais elle recharge toute l'application et peut basculer de langue :
  c'est un défaut réel, mais il n'explique pas le message.
- **La cause du message** : l'adresse du sujet portait `ma`, le nœud
  Files du dossier *Mathématiques*. Le Mur nomme une matière par son
  nom normalisé (`idDeLaMatiere` : `mathematiques`), et nomme un sujet
  par le nœud de son `Sujet.md`. `GET /api/lms/sujets/matieres/ma`
  répond 404, et l'écran affichait toute erreur comme une panne.

## La cause

Une erreur de l'agent : l'adresse a été écrite d'après l'arbre de Files,
sans lire `lib/mur/adresses.ts` ni `lib/lms/sujets.ts`. L'écran, de son
côté, confondait « introuvable » et « indisponible ».

## Ce qu'on a fait

- Le lien de l'article est corrigé :
  `/mur/sujets/mathematiques/<nœud du Sujet.md>`.
- Une matière inconnue affiche « Introuvable », comme un sujet inconnu.
- Les liens internes d'un texte rendu (`PlancheHtml`,
  `VisionneuseMarkdown`) sont suivis par le routeur
  (`hooks/use-liens-du-texte.ts`) : la langue de la session est gardée,
  rien ne se recharge.

## Ce qui reste ouvert

- Une adresse interne écrite à la main dans un texte peut toujours être
  fausse. Le moyen sûr est de la copier depuis l'écran (*Copier
  l'adresse* sur la carte d'un sujet).
