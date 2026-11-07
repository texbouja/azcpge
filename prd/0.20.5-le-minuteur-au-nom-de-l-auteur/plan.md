# 0.20.5 — Le minuteur au nom de l'auteur

Sadik, 31 oct. 2026 : « Le prof Rabii HRAICH (CAT) a fait une publication
dans la classe ECS1, il est le seul à voir la pièce attachée. »

## 1. Ce qui se passait

La publication « Dette externe arabe et répercussions » (27 oct., 17 h 32)
porte une pièce **programmée pour 17 h 40**. Une pièce programmée attend
dans `À venir`, au compte `lms` ; le minuteur la déplace à l'heure dite,
**au nom de l'auteur** (plan 0.20, § 9). Elle n'a jamais été déplacée : son
auteur la voit, ses élèves non.

Le minuteur agissait avec un **mot de passe d'application** que l'auteur
créait en programmant. Depuis le 3 oct. (0.15.2), Stalwart n'accepte plus
de mot de passe sur le web : un mot de passe d'application ne sert qu'en
IMAP et SMTP. Le minuteur était refusé (401, reproduit le 31 oct. avec une
clé encore valide) ; l'échec d'une pièce ne s'écrit nulle part, et la clé
expirée, six heures après, il passait son tour en silence.

Toute publication ou pièce programmée depuis le 3 oct. est concernée ; le
31 oct., une seule attendait.

## 2. Le correctif

Le socle, émetteur des identités depuis 0.15, **signe le jeton de l'auteur**
au moment d'agir — comme il le fait déjà pour les documents publiés et la
banque. Programmer ne crée plus de mot de passe d'application ; la ligne de
`lms_cles` garde l'adresse publique du socle (le lien de l'avis) et
l'échéance. Les anciens mots de passe se détruisent au passage, ou expirent.

Une échéance dépassée n'empêche plus le minuteur d'achever ce que l'auteur
a programmé : la pièce de Rabii HRAICH part au premier tour qui suit la
bascule.

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le jeton de l'auteur** | le minuteur signe ; la pièce en attente du 27 oct. paraît chez les élèves d'ECS1 |
| 2 — **recette** | une pièce programmée à quelques minutes, vue par un élève |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« bascule, puis recette ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
