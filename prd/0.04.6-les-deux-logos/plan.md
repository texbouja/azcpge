# 0.04.6 — Les deux logos

Sadik, 26 oct. 2026 :

> Le centre est formé de deux institutions fusionnées. Seule Al Zahrawi est
> visible de l'extérieur ; les documents internes arborent les deux logos,
> Abulcasis et Al Zahrawi. Dans la plateforme, seuls les PDF produits sont
> des documents à usage interne.
> - Les gabarits Typst placent dorénavant les deux logos dans l'en-tête.
>   Dans les planches de colle (deux colonnes en paysage), chacune des
>   colonnes affiche les deux logos.
> - L'arbre (`tree.svg`) sert de filigrane de fond dans la partie basse
>   gauche des documents PDF.
> - Sur la page d'accueil (mpstar.ma), l'image actuelle est remplacée par
>   `azbanner` ou `azbanner-dark` selon le mode (clair ou sombre).
>
> Les images utilisées dans le rendu du site doivent avoir un lieu de
> stockage hors de l'arborescence git. Pour Typst, des noms neutres :
> `logo-gauche.svg` et `logo-droite.svg`, copies des deux logos. Deux logos,
> chacun à sa place ; un seul, avec ou sans position — `logo.svg` seul est
> le dernier cas.

## 1. Ce qui est

- Les images du site vivent déjà hors du dépôt : `/var/www/marque`, servi
  par nginx sous `/marque/` (la bannière actuelle, le favicon
  `favicon-180.png`). Le dossier appartient à `www-data` ; y écrire demande
  `root`.
- Les PDF se composent avec Typst, dans le conteneur. Leur en-tête dit
  « CPGE Al Zahrawi » en texte ; aucun ne porte de logo ni de filigrane.
- Un paquet Typst ne lit rien hors de sa racine : un logo ne peut pas y
  entrer par un chemin.

## 2. Ce qu'on fait

1. **Le lieu des images des documents** : un volume Docker, hors du dépôt
   **et hors de ce que nginx sert** — tout ce qui est sous
   `/var/www/marque` est public, et le logo Abulcasis ne se montre pas au
   dehors. Les noms y sont neutres : `logo-gauche.svg` (Al Zahrawi),
   `logo-droite.svg` (Abulcasis), `filigrane.svg` (l'arbre). Le conteneur
   du socle le lit, en lecture seule ; `scripts/poser-une-image-du-centre.sh`
   y pose ou en retire une image. Changer un logo prend effet au document
   suivant — sans bascule, sans `root`.
2. **Chaque composition y prend ses images** : celles présentes sont remises
   au gabarit, les absentes manquent sans erreur.
3. **Le gabarit les place** :
   - deux logos : chacun de son côté ; un seul, `logo-gauche` ou
     `logo-droite`, à sa place ; sinon `logo.svg`, à gauche ;
   - en tête des documents (bulletin, rapport de colle, document du LMS) ;
     dans **chaque colonne** des planches de colle ;
   - le filigrane, estompé, en bas à gauche de chaque page.
4. **Le scan n'en porte pas** : ce sont les captures de l'usager, pas un
   document du centre.
5. **La page d'accueil** : `azbanner.svg` en mode clair, `azbanner-dark.svg`
   en mode sombre, dans `/var/www/marque` — elle ne montre qu'Al Zahrawi.

## 3. À trancher

1. **`azbanner-dark.svg` n'est pas dans le dossier remis** (il y a
   `azbanner.svg` seul). *En attendant* : la bannière claire dans les deux
   modes.
2. **Quel logo à gauche ?** *Recommandé* : Al Zahrawi à gauche, Abulcasis à
   droite — le nom que le centre porte au dehors vient en premier.

## 4. Ce que fait Sadik (`root`)

Poser la bannière dans `/var/www/marque`, et la page d'accueil avec elle ;
les commandes exactes sont dans le message de livraison, pas ici. Les
logos des documents, eux, se posent sous `deploy`.

## 5. Les lots

| lot | |
| --- | --- |
| 1 | le paquet Typst (logos, filigrane) ; la composition ; le volume et son script ; la page d'accueil |
| 2 | bascule ; les logos posés ; recette ; la bannière posée (Sadik) |
