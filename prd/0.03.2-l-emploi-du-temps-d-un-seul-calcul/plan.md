# 0.03.2 — L'emploi du temps d'un seul calcul

## 1. Pourquoi

Le 21 oct., pour libérer un lundi à un DS, la scolarité a corrigé six règles :
chaque correction a réécrit toute l'année, et les lundis de MP\* et MP1 ont
disparu de novembre à mars (`docs/incidents/2026-10-21-un-ds-efface-les-lundis.md`).
Trois gestes écrivent les séances, chacun à sa façon, sans voir les autres :

| geste | ce qu'il fait aujourd'hui |
| --- | --- |
| poser, corriger une règle | refait **toute** la série ; ignore l'Agenda |
| intégrer une période, publier un DS | **ajoute** ses séances par-dessus celles en place |
| réaménager une période (24 oct.) | déplace les séances d'une semaine, seules |

Et rien ne dit, avant d'écrire, ce que le geste va changer.

**Relevé de la base (24 oct.).** 332 séances de règles tombent dans des
vacances, des concentrations ou des concours blancs ; aucune n'a d'appel. Un
seul chevauchement de règles : MP1, lundi 14–16 h, le TIPE posé sur le
Français (21 séances). 141 règles sur 155 portent des dates écartées
(l'import de la rentrée), les autres rien.

## 2. Ce qu'on fait

**Une seule fonction calcule l'emploi du temps d'une classe** sur une
période : les séances de ses règles, moins

- leurs dates écartées ;
- **les périodes spéciales** de la classe — vacances (jours fériés compris),
  concentrations, concours blancs —, intégrées ou non, sauf pour une règle
  qui les accepte ;
- **les créneaux qu'une période intégrée remplace** : un DS, un conseil, un
  atelier, sur leurs heures et leurs jours.

Elle laisse ce qui a servi — un appel fait, une entrée du cahier — et ce qui a
été réaménagé à la main. Elle compare à ce qui est en base et n'écrit que la
différence : une séance qui ne change pas garde son identifiant, son appel,
son cahier, son événement de calendrier.

Tous les gestes l'appellent : poser, corriger, retirer une règle ; intégrer,
corriger, retirer une période ; publier un DS. **Retirer une période rend les
séances qu'elle remplaçait**, puisque tout se recalcule.

## 3. Ce que l'écran offre

| fenêtre | case | par défaut |
| --- | --- | --- |
| *Corriger la règle* / *Poser une règle* | **Les périodes spéciales également** | décochée : rien pendant les vacances, concentrations, concours blancs |
| *Corriger la règle* | **Pour une période seulement** (24 oct.) | décochée |
| période de l'Agenda qui descend en séances | **Ne pas remplacer** | décochée : ses séances remplacent celles en place |

**Avant d'écrire, chaque geste montre ce qu'il va changer** — séances posées,
retirées, déplacées, et les chevauchements qu'il laisserait — et attend
d'être confirmé quand il retire quelque chose. C'est ce qui aurait arrêté le
geste du 21 oct.

*Annuler* dans la barre de l'Emploi du temps défait une correction en
reposant la règle d'avant ; il la retirait.

## 4. Arbitrages (Sadik, 24 oct.)

1. **Le conseil de classe** : à la scolarité de cocher *Ne pas remplacer*
   quand il le faut.
2. **Pas de cours pendant les concours blancs.** Leur calendrier propre sera
   posé le moment venu.
3. **Nettoyer** la base : le calcul passe sur toutes les classes.

**Les périodes déjà intégrées ne remplacent rien** (migration) : leur
remplacement changerait l'emploi du temps sans geste de personne. La case
vaut pour les gestes à venir.

## 5. Les lots

| lot | |
| --- | --- |
| 1 | la base : la case de la règle, celle de la période |
| 2 | le calcul, testé, et les gestes qui l'appellent |
| 3 | l'aperçu avant d'écrire ; les cases ; *Annuler* |
| 4 | bascule, puis le nettoyage : essai à blanc, sauvegarde, application, relevé |
| 5 | recette sur téléphone |

## 6. Ce qu'on ne fait pas

- Le calendrier des concours blancs.
- Republier les calendriers : le geste reste *Publier*, par la scolarité.
- Résoudre le chevauchement TIPE/Français de MP1 : l'aperçu le montre, la
  scolarité choisit.

## 7. État (24 oct.)

**Livré.** Le calcul, l'aperçu et les cases sont en ligne. Nettoyage fait
(sauvegarde `avant-nettoyage-du-temps`) : 338 séances de règles retirées
des vacances, concentrations et concours blancs ; un second passage ne
trouve plus rien à faire. Recette au téléphone : les deux cases de la règle,
l'aperçu (une série raccourcie : « MP2, 10 retirées », renoncé, rien
d'écrit), *Ne pas remplacer* sur une période.

Reste à la scolarité :

- MP1, lundi 14–16 h : le TIPE est posé sur le Français (19 séances) ;
- MP2, lundi 26 oct. : le DS chevauche la Physique et la SI — décocher
  *Ne pas remplacer* sur « DS Maths - MP », enregistrer, puis l'intégrer :
  l'aperçu dira ce qui part ;
- republier les calendriers des classes.
