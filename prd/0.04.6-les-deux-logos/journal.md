# 0.04.6 — Journal

## 26 oct. 2026

**Question → réponse (Sadik).** La demande, citée au plan ; puis les noms neutres (`logo-gauche`, `logo-droite`, `logo` en dernier). **Questions** posées : § 3, `azbanner-dark.svg` absent ; le logo de gauche.

**Chemin écarté — passer les logos par `--input`.** `sys.inputs` ne porte que du texte ; une image SVG en est, mais un argument est borné à 128 Kio (MAX_ARG_STRLEN) et `alzahrawi-logo.svg` en fait 130. Retenu : les fichiers dans la racine de composition, lus par la source (`read(…, encoding: none)`) et remis au paquet par un `state` lu en `final()` — éprouvé avec Typst 0.15.1 : aucune page ajoutée.

**Chemin écarté — `/var/www/marque/documents`.** Hors du dépôt, mais sous ce que nginx sert (`/marque/`) : le logo Abulcasis y serait public, alors que seule Al Zahrawi se montre au dehors. Retenu : un volume nommé (`azcpge-marque-documents`), monté en lecture seule, rempli sous `deploy` — sans `root`.

**Recette.** Volume créé par la bascule, monté en lecture seule (`/app/marque-documents`) ; les trois images posées par `poser-une-image-du-centre.sh` (Al Zahrawi à gauche, Abulcasis à droite, l'arbre). En ligne, sous le compte de recette : le PDF d'un article du Mur (12 pages) porte les deux logos en tête et l'arbre estompé en bas à gauche. Hors ligne, avec le paquet du dépôt : une feuille et les planches d'un groupe — deux logos dans chaque demi-feuille —, sans page ajoutée. Mot de passe et sessions détruits, PDF effacés.

## 7 nov. 2026 — la bannière posée

**Contradiction — la bannière claire dans les deux modes (§ 3, 1).** En
mode sombre, son texte et le tronc, gris foncé, se perdent sur le fond de
la page. Une plaque claire aux coins arrondis la porte en mode sombre, le
temps que `azbanner-dark.svg` arrive ; elle s'en va avec lui. Les pages
légales gardent l'ancienne marque : la demande ne visait que l'accueil.
