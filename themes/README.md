# Thèmes

Les thèmes du socle, au format Bulwark (`manifest.json`, `theme.css` — `:root`
pour le clair, `.dark` pour le sombre). Un thème s'installe en archive ZIP,
`manifest.json` à sa racine :

- pour tous, par l'administration (*Administration › Thèmes*), puis activé ;
- pour soi, par *Paramètres › Apparence*.

```sh
cd themes/gruvbox && zip -X ../gruvbox-1.0.0.zip manifest.json theme.css preview.png
```
