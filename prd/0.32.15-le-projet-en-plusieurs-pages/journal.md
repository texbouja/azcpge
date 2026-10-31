# Journal — 0.32.15

## 31 oct. 2026

**Question → réponse (Sadik)** : la syntaxe — celle d'azprose (`sommaire:`
/ `toc:` dans l'en-tête YAML de la racine, `parent:` côté page) ; le Mur —
lié à Contenu, comme le LMS ; la lecture — « la TOC est toujours insérée à
droite avec la même disposition actuelle ; pour un projet, elle montre
toujours la liste complète du projet », à la manière de Sphinx ; le PDF
suit l'ordre du YAML de la racine.

**Chemin écarté — un fichier de projet à part (`projet.yaml`).** Proposé,
non retenu : il aurait séparé les projets du socle de ceux d'azprose, qui
se publient ainsi tels quels.

**Contradiction — une page sans `parent:` perdait son projet (recette du
lot 2).** Ouverte depuis un `[[lien]]`, la page « convergence », que la
racine nomme mais qui ne déclare pas de parent, s'ouvrait seule : ni table,
ni liens. Le plan l'avait pourtant dit (§ 2) : une page du sommaire garde
le projet. Corrigé : l'éditeur la rattache à la racine d'où l'on vient,
sinon à une racine de son dossier dont le sommaire la nomme. Au LMS et au
Mur, la question ne se pose pas : on lit toujours depuis la racine liée.

**Chemin écarté — reprendre le `parent:` comme seul moyen de remonter.**
C'est ce qu'azprose exige ; mais un auteur qui découpe un long texte
nomme ses pages dans la racine, et ne revient pas les annoter une à une.

**Limite connue — deux images de même nom dans deux dossiers du projet.**
Le PDF compose des fichiers nommés à plat : la première l'emporte. Rare ;
à reprendre si un projet le rencontre.
