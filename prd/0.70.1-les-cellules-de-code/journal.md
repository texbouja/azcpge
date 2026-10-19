# Journal — 0.70.1

## 19 oct. 2026

**Question — un notebook dans le socle ?** Sadik : JupyterLite reste
l'environnement complet, hors du socle, selon le plan de 0.70 ; mais un
texte du socle — un tutoriel — doit pouvoir exécuter son code sur place,
sans aller-retour entre onglets. Il pensait à des cellules envoyées à un
serveur, comme PreTeXt avec les serveurs publics de SageMath.

**Chemin écarté — un serveur public (SageMathCell, Binder).** Le code et
l'adresse de l'élève partiraient chez un tiers (règle de la maison : aucun
appel à un tiers).

**Chemin écarté — un serveur de calcul hébergé ici** (SageMathCell
auto-hébergé, ou les noyaux de JupyterHub). Un noyau par élève : une classe
qui exécute la même cellule au même moment dépasse la machine (cf. 0.70), et
le bac à sable, les droits et les quotas seraient à tenir de notre côté. À
reprendre seulement pour SageMath, qui n'existe pas dans Pyodide.

**Chemin écarté — Pyodide dans la page du socle** (ou dans un Worker de même
origine). Le code de l'élève y aurait la session de qui lit : il appellerait
les API du socle en son nom. D'où l'iframe d'origine opaque.

**Renumérotation** : ouvert sous `0.71`, ce chantier devient `0.70.1`
(Sadik, au début du lot 2 de 0.70) — une suite directe de 0.70.

**Question — où s'exécute le code ?** Sadik : le Markdown est l'affaire du
socle, qui reprend la main ; seul le code Python s'exécute hors du socle, et
la sortie est reformatée selon ses exigences. La page d'exécution vit sur
`py.mpstar.ma`, l'origine de JupyterLite.

**Chemin écarté — un cadre d'origine opaque servi par le socle**
(`sandbox` sans `allow-same-origin`). Il isolait aussi, mais le code
restait servi par le socle, et Pyodide, chargé depuis `py.mpstar.ma`, y
demandait CORS et `Cross-Origin-Resource-Policy`. Sur l'origine de
JupyterLite, le code est réellement hors du socle, et Pyodide est chez lui.
