# 0.70.3 — Relevé (lot 1)

Relevé du 19 oct. 2026 : le code de SageMathCell
(`sagemath/sagecell`, `interact_sagecell.py`, branche principale) — sa page
`embedded_sagecell.js` est celle que charge la page de 2023 — et la
signature de `slider` de la bibliothèque Sage, que la cellule de 2023
emploie.

## 1. Le protocole de SageMathCell

`interact(f, controls=None, update=None, layout=None, …)` : un identifiant
par interaction ; le serveur envoie la configuration de chaque contrôle
(`control.message()`, un dictionnaire), la page les dessine, et renvoie
chaque changement (`update_interact(interact_id, name, value)`) ; la fonction
se réexécute, sa sortie remplace la précédente. Aucun widget côté noyau :
des messages.

Le message d'un curseur continu, par exemple :
`{control_type: 'slider', subtype: 'continuous', default, step, range,
display_value}`.

## 2. Les contrôles

| Classe | Paramètres retenus |
|---|---|
| `ContinuousSlider` | `interval=(min, max)`, `default` (sinon le min), `steps=250`, `stepsize`, `label`, `display_value` |
| `DiscreteSlider` | `values`, `default`, `label`, `display_value` |
| `Checkbox` | `default=True`, `label` |
| `Selector` | `values`, `default`, `label` (boutons si 5 valeurs au plus, sinon liste) |
| `InputBox` | `default=""`, `label` |

Écartés (lot 2) : `InputGrid`, `ExpressionBox` (`sage_eval`),
`ColorSelector`, `Button`, `ButtonBar`, `HtmlBox` (du HTML),
`MultiSlider`, `range_slider`.

## 3. Les abréviations (`automatic_control`)

- `("étiquette", contrôle)` : l'étiquette ; `(défaut, liste)` : la valeur de
  départ ;
- une chaîne → `InputBox` ; un booléen → `Checkbox` ;
- une liste (ou un `range`) → `Selector` ; une liste d'un seul élément → un
  bouton (écarté) ;
- un n-uplet de 2 → `ContinuousSlider(interval=…)` ; de 3 → `DiscreteSlider`
  sur `srange(a, b, pas, include_endpoint=True)` ; plus long → `DiscreteSlider`
  sur ses valeurs ;
- un générateur → `DiscreteSlider` ; le reste → `ExpressionBox` (écarté).

## 4. `slider` de Sage

`slider(vmin, vmax=None, step_size=None, default=None, label=None,
display_value=True)` : sans `vmax`, `vmin` est la liste des valeurs
(discret) ; avec `step_size`, discret de `vmin` à `vmax` bornes comprises ;
sinon, continu.

## 5. Écart retenu avec ipywidgets

ipywidgets fait d'un n-uplet `(1, 50)` d'entiers un curseur entier de pas 1 ;
SageMathCell, un curseur continu. On suit ipywidgets pour des entiers (un
`n` réel n'aurait pas de sens dans `range(n)`), SageMathCell sinon.
