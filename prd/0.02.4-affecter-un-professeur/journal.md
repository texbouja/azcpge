# 0.02.4 — journal

**Question (19 sept.) — reportée, puis reprise.** J'avais renvoyé l'édition
des affectations à 0.03 (plan 0.02.3, arbitrage repris tel quel). Sadik
objecte : *« si le formulaire d'inscription ne peut affecter une matière à un
prof, qui le pourra, maintenant ou plus tard ? »* — et personne ne le pourrait,
aucun autre écran ne s'en occupant. Report annulé.

**Décision — les matières deviennent un vocabulaire fermé.** Non demandé,
mais imposé par le geste : `affectations.matiere` était du texte libre, sans
conséquence tant que seule la reprise le remplissait. Dès qu'un écran le
propose, « Maths » et « Mathématiques » font deux matières, que l'emploi du
temps traitera comme deux. Toutes les autres listes de cette base sont fermées
et éprouvées une à une par `verifier-sis.mjs` ; celle-ci était la dernière
exception, et la plus exposée. Table `matieres`, dix lignes seedées depuis les
valeurs réellement enseignées, `affectations.matiere_id` en clé étrangère.
Réversible d'un mot (plan § 4).

**Contradiction — la colonne de texte ne peut pas disparaître tout de suite.**
`affectations.matiere` est `NOT NULL` ; la retirer est destructeur et se fait
à part (règle AGENTS). La route d'écriture la remplit donc encore, avec le nom
de la matière choisie, pendant que `matiere_id` porte la vérité. Les deux
formes coexistent le temps d'un passage.

**Décision — l'année se réécrit en entier.** `PUT .../affectations` porte
l'état voulu pour **une** année : ce qui n'y figure plus est retiré, les
autres années ne bougent pas. Une affectation passée reste ce qu'elle a été —
raturer l'historique d'un professeur pour corriger son année courante serait
une perte silencieuse.

**Décision — les affectations partent en second geste.** Le formulaire écrit
d'abord la personne, puis ses affectations, et seulement si la première a
réussi : des affectations qui parleraient d'une personne inexistante seraient
pires qu'une fiche incomplète.

**Contradiction (recette) — l'épreuve a touché des données réelles.** Le seul
professeur disponible pour éprouver la réécriture d'une année était réel
(EL HOSAINY, 5 affectations). Ses affectations ont été modifiées puis
**rétablies à l'identique** ; le total du centre est revenu à 69. À retenir :
un jetable se crée aussi pour une écriture, pas seulement pour un compte.

**Réponse (19 sept.) — je n'avais pas compris la demande.** Sadik n'a jamais
demandé la *saisie libre* d'une matière : l'ancien projet normalisait les noms
et exposait une liste, **et tenait un nom court pour chacune**. La liste fermée
posée au lot 1 est donc ce qu'il fallait ; il y manquait le nom court.

Cherché dans l'ancien dépôt : `/opt/cpge` a normalisé les noms
(`0006-matieres-du-centre.sql`) mais ne portait pas de nom court ;
`/opt/mpstar` en porte la forme (`subject.short_name`, `subject.position`),
sans données reprises. **Deux noms courts sont attestés** par l'ancienne
migration — `HGG` et `SI` (« Sciences industrielles ») — et repris tels quels.
Les huit autres sont proposés par l'agent et attendent relecture ; ils se
corrigent par un `UPDATE`, sans migration.

**Contradiction (correction) — le statut de cursus se présumait.**
`statutAffiche(2, null)` rendait `3/2`, le cas le plus fréquent. Sadik
corrige : **un élève peut intégrer le centre directement en 3/2, 5/2 ou 7/2**,
et le parcours qui permettrait de déduire n'existe pas dans le métier.
Une présomption affichée comme un fait est indiscernable d'une saisie : elle
rend `null`, et la grille montre `—`. **102 inscriptions de deuxième année
sont donc sans statut** et attendent une saisie — aucune ne le portait déjà.

**Contradiction (correction) — le champ existait mais mentait.** Le formulaire
portait encore le libellé « Rang de concours » sur ce qui est devenu le statut
de cursus, et il s'affichait aussi en **première année**, où le statut se
déduit de la classe. Corrigé : le champ ne paraît qu'en deuxième année, sous
son nom, et la première année affiche `1/2` en clair sans le proposer.

**Contradiction (correction, 19 sept.) — l'administration retombait sur
« élève ».** `natureDuStatut` ne connaissait que deux natures : `enseignant`,
et tout le reste en `eleve`. Le statut `administration`, créé au chantier
0.02.3, n'y était pas nommé — ses trois membres se voyaient donc proposer
moyenne du bac, rang au concours d'accès, date de naissance et profession des
parents. **Une nature qui manque ne rend pas la liste vide : elle la rend
fausse.** Trois natures désormais, et une épreuve vérifie que l'administration
voit exactement ce que voit un professeur.

**Réponse — « Arabe » perdait la moitié du nom.** La matière est « Culture
arabe et traduction », pas seulement l'arabe : `CAT`, sur le modèle de `HGG`
et `SI`. Posé en migration plutôt qu'en `UPDATE` de passage, pour qu'une base
reconstruite depuis les migrations retrouve le même nom.

**Décision (19 sept.) — les 102 sans statut ne seront pas remplies d'office.**
Vérifié d'abord qu'aucune déduction n'est possible : une seule année
d'inscriptions (2026-2027, 195 lignes), aucune personne n'en portant deux —
il n'y a pas de parcours dans le métier, donc rien à déduire. Une valeur posée
en masse serait ensuite indiscernable d'une valeur dite par la scolarité :
cent deux cases vides deviendraient cent deux cases douteuses. **Outil plutôt
que valeur** : filtre de cursus sur la grille, entrée `a_preciser`
(`annee_de_cycle = 2 AND statut_cursus IS NULL`).

**Décision — le tag `v0.02.4` n'est pas déplacé.** Les trois corrections sont
postérieures. Déplacer une étiquette publiée la rend incroyable ; ouvrir un
0.02.5 ferait passer des correctifs pour du travail neuf. Le plan gagne une
section « après l'étiquette » (§ 6), qui est la forme prévue par prd/README —
ce qui était prévu et ce qui a eu lieu se lisent côte à côte.

**Contradiction (19 sept.) — une inscription héritée de la liste plate.**
`boujaida.sadik` portait le statut `enseignant` **et** une inscription d'élève
en MP2 : il paraissait dans les deux grilles, et MP2 comptait 30 lignes pour
29 élèves. Héritage du temps où la liste des utilisateurs était plate ; son
compte étant le seul actif, il était le seul à porter le symptôme (vérifié :
zéro autre cas). Inscription retirée, geste tracé. La base est cohérente —
194 inscriptions pour 194 élèves.

**Contradiction — « Ma fiche » n'avait pas suivi.** Écrite en 0.02, elle
montrait une classe à qui n'en a pas, portait encore le libellé « Rang de
concours » sur le statut de cursus, affichait « NOM Prénom » là où la
convention du centre est « Prénom NOM », et rendait le statut brut. Reprise :
chacune des trois natures lit ce qui la concerne, un enseignant y voit ses
matières et leurs classes, et `1/2` s'y déduit comme ailleurs.

**Réponse — le titre l'emporte sur le mot de vocabulaire.** Un `superStaff`
lisait « Administration », le statut qui le range avec les autres. Il lit
désormais **« Direction pédagogique »**, son titre déduit de sa fonction.
Le statut reste le vocabulaire de la base ; le titre est ce qu'on montre.
