# 0.03.1 — L'absence, du constat à la justification

*Suite directe de 0.03, non prévue à son ouverture. Le chantier 0.03 avait
livré **la feuille d'appel** : cocher les absents d'une séance et valider.
Sadik décrit maintenant ce qui vient après — ce que l'absence devient, qui en
décide, et sous quel délai.*

## 1. Ce qui change de nature

L'appel n'était qu'un geste : constater. L'absence, elle, a une **vie** :

1. un professeur la **constate** en faisant l'appel ;
2. la scolarité la **justifie**, ou ne la justifie pas ;
3. passé un délai, elle **se fige** en non justifiée et quitte la pile.

Trois personnes différentes la regardent, et aucune ne regarde la même chose.
C'est pourquoi l'écran ne se complète pas : il se refait. Et c'est pourquoi il
change de nom — **Absence**, pas Appel. L'appel devient un geste *dans* cet
écran, plus l'écran lui-même.

## 2. Le délai, et pourquoi il est une décision du centre

Le règlement dit quarante-huit heures. Il pourrait dire autre chose l'an
prochain, ou dire autre chose dans un autre centre. **Ce n'est donc pas une
valeur du code, c'est une règle du centre** — elle se règle à l'écran, dans
une section **SIS** des Paramètres, qui n'existe pas encore et que ce chantier
ouvre.

Une conséquence à connaître avant de décider : le délai étant une règle et non
un interrupteur, **l'allonger fait revenir dans la pile des absences qui en
étaient sorties**. C'est voulu — si le centre passe à soixante-douze heures,
une absence d'avant-hier redevient justifiable. Mais cela veut dire qu'on ne
change pas ce chiffre à la légère en cours d'année.

## 3. La question de l'heure, qui n'est pas une question technique

Une absence est attachée à une séance, et une séance du centre se dit en
**heure du couloir** : « mardi 8 h ». Pour savoir si quarante-huit heures se
sont écoulées, il faut savoir *où* le centre se trouve — huit heures à Rabat
et huit heures à Berlin ne sont pas le même instant.

Le centre le dit déjà dans sa configuration (`Africa/Casablanca`). Le chantier
pose la fonction d'horloge qui **le prend en argument** — jamais en le
devinant depuis la machine qui exécute. C'est la règle du projet, et c'est
elle qui a déjà coûté un décalage de deux heures sur trois mille cinq cents
séances au chantier 0.03. Ici l'erreur ne se verrait pas : elle rendrait
simplement une poignée d'absences injustifiables deux heures trop tôt, deux
fois par an.

## 4. Les trois écrans

### La scolarité — staff et direction

**La pile à justifier.** Les absences encore dans le délai, rangées par
classe. Une ligne par absence : l'élève, quand, quelle matière, et un
interrupteur *justifiée*. Tant qu'il est fermé, les deux champs de droite
restent gris. Ouvert, ils s'animent : la **date de la justification** et la
**raison**.

**Le récapitulatif.** Toutes les absences d'une période — mois en cours,
trimestre en cours, année — rangées par classe. Une ligne par élève ayant
au moins une absence, avec ses deux nombres : justifiées, non justifiées. Un
élève sans absence n'y figure pas : une liste où tout le monde est à zéro ne
se lit plus.

### Le professeur

**Un bouton pour faire l'appel**, qui ouvre une fenêtre — valider ou annuler,
rien entre les deux. C'est le même geste qu'aujourd'hui, mais il cesse d'être
l'écran : il devient une action.

**Les absences du jour**, toutes matières confondues, dans ses classes. Un
professeur qui voit qu'un élève manque depuis ce matin n'a pas la même
conversation que celui qui ne voit que son heure.

**Le rappel de sa matière** : toutes les absences dans les cours qu'il donne,
sur la période de son choix, une ligne par élève avec ses deux nombres.

### L'élève

**Son historique**, depuis le début de l'année, avec le statut de chacune.
Rien à cocher : il constate. C'est aussi ce qui rend la règle des
quarante-huit heures visible de celui qu'elle concerne.

## 5. Qui peut quoi

| | constater (appel) | justifier | consulter |
| --- | --- | --- | --- |
| professeur | oui | **non** | ses classes |
| scolarité (staff) | non | **oui** | toutes les classes |
| direction (superStaff) | oui | **oui** | toutes les classes |
| élève | non | non | les siennes |

**Seule la scolarité décide du statut.** C'est la demande de Sadik, et elle a
sa raison : un professeur qui justifie l'absence de son propre cours est juge
et partie. Le tableau ci-dessus déplace donc un droit — aujourd'hui le staff
ne peut que *lire* l'appel ; il pourra justifier.

La portée posée hier tient toujours : personne ne lit la classe d'à côté.

## 6. Ce qu'on ne fait pas, et pourquoi

- **Aucun rattrapage automatique.** Rien ne se justifie tout seul au bout du
  délai : l'absence *reste constatée*, et c'est le calcul qui la compte comme
  non justifiée. Une bascule écrite en base aurait demandé une tâche
  périodique, qui se serait plantée un dimanche sans que personne le voie.
- **Aucune notification.** Prévenir un parent d'une absence est un chantier à
  soi, avec ses questions — à qui, par quel canal, avec quelle preuve d'envoi.
- **Pas de motif fermé.** La raison reste un texte libre. Une liste de motifs
  qu'on n'a jamais utilisée se remplirait de « autre ».
- **Les retards.** Ce ne sont pas des absences, et les confondre ferait
  compter faux.

## 7. Les lots

**Lot 1 — le délai, et l'horloge qui sait où est le centre.** Le paramètre, la
section SIS des Paramètres, et la fonction qui dit si le délai est écoulé.

**Lot 2 — l'absence prend son écran.** Le renommage, la pile à justifier, et
la justification elle-même.

**Lot 3 — les récapitulatifs.** Le choix de la période, le récapitulatif par
classe pour la scolarité, par matière pour le professeur.

**Lot 4 — l'appel devient un geste.** La fenêtre de validation, les absences
du jour, et l'historique de l'élève.

**Lot 5 — recette et clôture.**

## 8. Ce qui reste à trancher

**La date de la justification : saisie ou constatée ?** Le texte dit « un
champ avec la date de justification », grisé tant que l'interrupteur est
fermé — donc un champ qu'on remplit. Deux lectures s'affrontent :

- *la date du justificatif* — celle que porte le papier, un certificat du 12
  remis le 15. C'est la lecture retenue par défaut, parce qu'un champ qu'on
  peut saisir n'a de sens que s'il peut différer d'aujourd'hui ;
- *la date de la saisie* — auquel cas le champ n'a pas à être saisissable, et
  le système la connaît déjà.

Le dépôt garde de toute façon **quand** la scolarité a justifié et **qui** —
c'est une trace, elle ne se saisit pas.

**Le professeur peut-il faire l'appel d'une séance qu'il ne donne pas ?**
Aujourd'hui oui, dès lors que la séance est dans une de ses classes. La
question se pose pour un remplacement non déclaré.
