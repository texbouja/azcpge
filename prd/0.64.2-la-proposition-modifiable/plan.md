# 0.64.2 — La proposition modifiable

Sadik, 31 oct. 2026 : « Un prof qui fait une proposition de sujet de
concours n'a plus aucune possibilité de modifier le contenu de sa
proposition en attendant sa validation. »

## Ce qui était

Le plan 0.64.1 promettait : « la proposition désigne ses fichiers, qui
restent chez lui ; il peut les corriger jusqu'à la décision ». Les fichiers
se corrigeaient bien — mais rien, à l'écran, n'y menait ; et la fiche
(concours, session, épreuve, titre, résumé, chapitres, le choix des
fichiers) ne se modifiait plus du tout. Une proposition renvoyée ne se
corrigeait pas non plus : il fallait tout reproposer.

## Ce qu'on fait

- *Mes propositions* : **Modifier**, sur une proposition en attente ou
  renvoyée — le formulaire s'ouvre rempli ; le motif d'un renvoi y paraît.
- Le texte *Sur site* s'ouvre dans l'éditeur, d'un clic, depuis le
  formulaire : ce que la validation lira est ce qui y est enregistré.
- **Renvoyée, corrigée, elle retourne à la validation** : *Soumettre à
  nouveau* ; elle reprend sa place en fin de file, son motif levé.
- Publiée, elle ne se modifie plus ; publiée pendant qu'on la modifie, la
  décision l'emporte.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **modifier** | `PUT /api/lms/sujets/propositions/[id]` ; *Modifier* et le formulaire rempli ; le texte dans l'éditeur |
| 2 — **recette** | au téléphone : modifier une proposition en attente, puis une renvoyée |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« bascule, recette au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
