# 0.04 — draft

*Intention de Sadik, 20 sept. 2026, reprise telle quelle.*

> Contrairement à ce qui est dit dans le prd 0.03, on n'a pas renoncé aux
> autre fonctions de cpgesis. Se ce sera à 0.04 de porter les devoirs et les
> conseils de classe. Ces deux volets intriqués n'ont pas de données dans
> cpgesis, elle n'offre que leur logique métier. C'est celle-ci l'objectif du
> portage.

*Précision du même jour :*

> On ne peut porter les devoirs sans intégrer "les notes et les grilles",
> seules les appréciations sont dispensables, telle qu'elles étaient
> implémentées.

---

*Note de l'agent, pour qui ouvrira ce chantier :*

**L'objet du portage est la logique, pas les lignes.** Une table vide mesure
ce que le centre a eu le temps de saisir ; elle ne dit rien de la valeur du
code qui l'entoure. C'est même l'inverse : là où il n'y a pas de données, la
logique est tout ce qu'il y a à reprendre.

Conséquence pratique : la reprise ne pourra pas se contrôler par des
recomptes, comme l'ont fait 0.02 et 0.03. Il faudra **lire le code de cpgesis**
et le faire relire par Sadik, puisque c'est le seul endroit où la règle du
centre est écrite.

Ce que 0.03 a déjà posé et qui servira : la nature `devoir` et la nature
`conseil` existent dans le vocabulaire des périodes et des séances (migrations
0010, 0014, 0018), un conseil de classe descend donc déjà dans les emplois du
temps. Les trois trimestres sont en base et encadrent l'année sans rien y
poser.

**Le périmètre ne se découpe pas.** Un devoir sans notes est une coquille, une
note sans grille n'a pas de poids, et un conseil de classe qui ne lit ni l'une
ni l'autre ne décide de rien. Les quatre entrent ensemble : **devoirs, notes,
grilles, conseil de classe**.

Seules les **appréciations** restent dehors — et Sadik précise *telles
qu'elles étaient implémentées*, ce qui n'est pas la même chose que « jamais ».
La porte reste ouverte à une autre forme ; c'est celle de cpgesis qu'on ne
reprend pas.
