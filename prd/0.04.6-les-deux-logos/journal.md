# 0.04.6 — Journal

## 26 oct. 2026

**Question → réponse (Sadik).** La demande, citée au plan ; puis les noms neutres (`logo-gauche`, `logo-droite`, `logo` en dernier). **Questions** posées : § 3, `azbanner-dark.svg` absent ; le logo de gauche.

**Chemin écarté — passer les logos par `--input`.** `sys.inputs` ne porte que du texte ; une image SVG en est, mais un argument est borné à 128 Kio (MAX_ARG_STRLEN) et `alzahrawi-logo.svg` en fait 130. Retenu : les fichiers dans la racine de composition, lus par la source (`read(…, encoding: none)`) et remis au paquet par un `state` lu en `final()` — éprouvé avec Typst 0.15.1 : aucune page ajoutée.

**Chemin écarté — `/var/www/marque/documents`.** Hors du dépôt, mais sous ce que nginx sert (`/marque/`) : le logo Abulcasis y serait public, alors que seule Al Zahrawi se montre au dehors. Retenu : un volume nommé (`azcpge-marque-documents`), monté en lecture seule, rempli sous `deploy` — sans `root`.
