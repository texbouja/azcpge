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

**Chemin écarté — garder `/api/favicon` derrière la session (4 oct.).**
Le plan (§ 3.4) voulait une route qui exige la session et n'interroge plus
personne. Ainsi réduite, elle ne rendrait que l'image vide d'un pixel, et
l'avatar la demanderait pour chaque correspondant, rien que pour revenir
aux initiales. La route est retirée et l'avatar ne la demande plus, ce qui
retire aussi le réglage *icônes des expéditeurs*. Sans session comme avec,
la route rend 404 : J1 est clos, et il n'y a pas de route à garder.

**Question → réponse (Sadik, 4 oct.), les durées de conservation de la
politique.** « La rétention n'engage personne pour l'instant. Elle sera
reformulée par les vrais commanditaires du projet. » Aucun mécanisme n'est
à poser pour elle.
