# 0.17 — Journal

## 4 oct. 2026

**Contradiction — « des élèves mineurs pour une part ».** Le relevé de 0.40
(E1) le disait ; Sadik, le même jour, au chantier 0.02.7 : « Tout le monde
est adulte dans le centre. Les prépas sont un cursus post-bac. » Le plan
part de là.

**Relevé — rien n'exige `root`.** Les fichiers compose des conteneurs sans
rotation sont dans le dépôt ou sous `deploy` : la rotation des journaux se
pose sans toucher au démon Docker.

**Question → réponse (Sadik), la traduction et les icônes.** « Notre public
est purement francophone (à part l'anglais ou l'arabe comme matières). On
ferme la traduction. » Les icônes : plus de DuckDuckGo, les initiales.

**Contradiction — un `sed -i` sur le coffre lui retire son groupe.** En
posant la variable de la politique, `sed -i` a recréé le fichier
d'environnement du socle sous le groupe de son auteur : `deploy` ne le
lisait plus, et la bascule suivante aurait échoué à charger
l'environnement. Rendu lisible par une ACL, comme celui d'Overleaf ; la
règle est au `LISEZMOI` du coffre.
