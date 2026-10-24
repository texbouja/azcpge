# 0.03.3 — Le temps de toutes les séances

Suite de 0.03.2. Un seul calcul tient désormais les **règles** et les
**périodes de l'Agenda**. Il reste deux familles de séances qui s'écrivent à
part, avec les mêmes risques : **les colles** et **les simulations**.

## 1. Les précédences, aujourd'hui (relevé du 24 oct.)

| ce qui est posé d'abord | puis | depuis 0.03.2 |
| --- | --- | --- |
| les règles (rentrée) | les vacances, concentrations, concours blancs | **sans ordre** : poser, corriger ou retirer une période spéciale recalcule ses classes, les séances s'en vont et reviennent |
| les vacances | les règles | idem : la règle ne pose rien pendant |
| le colloscope intégré | une vacance | **rien ne se passe** : les colles restent jusqu'au prochain *Intégrer* du colloscope |
| une vacance | le colloscope | les semaines de colle la sautent (`retraitsDeColle`) |
| — | les simulations | **aucune** période spéciale n'est regardée : le programme se décide semaine par semaine |

Pour les règles, l'ordre ne compte plus. Pour les colles, il compte encore :
c'est le même défaut que le 21 oct., un geste qui dépend de l'ordre des
autres.

## 2. Ce qu'on vise

**Un moteur, plusieurs sources.** Chaque source dit ce qu'elle *voudrait*
poser ; le moteur applique les mêmes règles à toutes, rapproche de ce qui est
en base, écrit la différence, et montre l'aperçu avant.

| source | ce qu'elle voudrait | pendant une période spéciale |
| --- | --- | --- |
| règles | ses occurrences | rien, sauf « Les périodes spéciales également » |
| périodes de l'Agenda (DS, conseil, épreuves) | leurs jours | posées : ce sont elles qui y vivent ; remplacent, sauf « Ne pas remplacer » |
| colloscope | une colle par créneau et par semaine de colle | rien ; la colle d'un jour férié passe « à rattraper » (règle du 29 sept., gardée) |
| simulations | le programme de la semaine | à trancher (§ 5) |

**Les programmes spéciaux** — le calendrier d'un concours blanc, un
rattrapage pendant les vacances, une préparation aux concours en deuxième
année — sont des sources comme les autres, qui *déclarent* vivre pendant les
périodes spéciales : une règle cochée « Les périodes spéciales également »,
une période de l'Agenda qui descend (une épreuve de concours blanc), un
créneau de colle de rattrapage. Rien de nouveau à inventer : la souplesse
est dans la case, la rigueur dans le calcul unique.

## 3. Les colles

- **Les semaines de colle se déduisent** : pour un niveau, deux dates — début
  et fin des colles (une deuxième année s'arrête mi-février) — moins les
  périodes spéciales. Les « périodes de colle » que l'Agenda porte
  aujourd'hui (14 lignes `colloscope`) deviennent inutiles : l'écran
  *Colloscope* n'a plus à les publier, il pose ses deux dates.
- **L'intégration devient automatique** : poser une vacance, la déplacer, la
  retirer recalcule les colles des classes visées, comme pour les règles. Le
  bouton *Intégrer* du colloscope reste le geste de mise en service.
- **Réaménager un créneau pour une période** : la même case « Pour une
  période seulement » sur un créneau — jour, heure, salle, colleur. Contrainte
  propre aux colles : planches, évaluations et rapports sont rangés par
  **créneau et semaine**. Une colle déplacée garde sa semaine ; la déplacer
  dans une autre semaine passe par un rattrapage (0.22), qui existe.

## 4. Les simulations

Le programme se décide semaine par semaine par la direction : rien ne se
déduit. Le moteur leur apporte l'aperçu (chevauchements avec les cours,
les colles, les DS de l'élève) et la règle des périodes spéciales.

## 5. À trancher

1. **Les bornes des colles par niveau** remplacent-elles les périodes de colle
   de l'Agenda ? *Recommandé* : oui ; les 14 lignes `colloscope` se
   convertissent en deux dates par niveau, et se retirent de l'Agenda.
2. **Une simulation pendant une période spéciale** : refusée, ou permise et
   signalée ? *Recommandé* : permise et signalée par l'aperçu — la direction
   décide semaine par semaine, et une semaine de préparation aux concours peut
   en vouloir.
3. **Une colle chevauchée par un DS** (un DS posé sur le créneau d'une colle) :
   le DS la remplace-t-il (elle passe « à rattraper »), ou s'ajoute-t-il ?
   *Recommandé* : même règle que les cours — remplacée, sauf « Ne pas
   remplacer » ; elle passe « à rattraper ».

## 6. Les lots

| lot | |
| --- | --- |
| 1 | le moteur à sources : les règles et l'Agenda passent dedans, sans rien changer à ce qu'ils posent (éprouvé par le recalcul de toute la base : zéro différence) |
| 2 | les colles comme source ; leur recalcul suit les périodes spéciales |
| 3 | les bornes des colles par niveau ; conversion des périodes `colloscope` ; l'écran *Colloscope* simplifié |
| 4 | réaménager un créneau de colle pour une période |
| 5 | les simulations : aperçu et périodes spéciales |
| 6 | recette sur téléphone ; bascule |


## 7. Les colles d'abord (Sadik, 24 oct., après les premières semaines)

> « La plupart des problèmes seront dus à des maladresses des utilisateurs
> auxquelles il faudra parer, du moins en les avertissant des portées de
> leurs gestes. »

**Relevé (24 oct.).** Sur 786 colles passées, 15 portent un appel ; 7 ont
une évaluation sans appel. *Intégrer* ne protège que l'appel et la reprise à
la main : après une modification dans *Table*, il corrige ou retire aussi
les colles passées, évaluées comprises. Une colle se reconnaît à son heure,
sa matière et son groupe : la déplacer d'une heure la retire et la repose.

| lot | |
| --- | --- |
| C1 | **le passé ne bouge pas** : une colle passée ne se touche jamais ; une colle « a servi » — appel, absence, cahier, évaluation, planche, dépôt, rapport — non plus. *Intégrer* porte sur l'année **à partir de la semaine en cours**, ou sur **une semaine** ; l'aperçu dit ce qui bouge avant d'écrire |
| C2 | **une colle a une identité** : son créneau et sa semaine. La déplacer la corrige en place ; ses évaluations, rangées par créneau et semaine, la suivent |
| C3 | **reprogrammer une colle pour une semaine**, dans l'onglet *Semaine* : jour, heure, salle, colleur, ou *Pas de colle cette semaine* ; *Rétablir*. Le geste intègre la semaine seule, et prévient le colleur et le groupe concernés, eux seuls |
| C4 | l'écran *Colloscope* sans le bloc des périodes : elles se calculent, et l'Agenda les montre |
| C5 | recette sur téléphone ; bascule |

*Table* reste ce qu'elle est : elle programme l'année. Ce qu'elle change
n'atteint l'emploi du temps qu'à *Intégrer*, à partir de la semaine en
cours, et l'aperçu le dit.

Ajouter une colle hors du colloscope reste le rattrapage de l'Agenda (0.22).
Les simulations (§ 4) suivent les colles, après elles.

**État (24 oct.).** C1 à C4 livrés ; migration 0144 passée. Relevé : 31
colles ont servi (15 sous l'ancienne règle, appel seul). Reste C5, la
recette sur téléphone.

**État (25 oct.).** Lots 2, 3 et 5 en ligne ; le lot 1 se réduit à un
point d'entrée commun (journal). Les 14 périodes de colle sont retirées de
l'Agenda (sauvegarde `avant-retrait-periodes-de-colle`) ; avant comme après,
le recalcul des colles ne trouve aucun écart sur les sept classes. Reste
la recette sur téléphone (lot 6).

**Clos (25 oct.).** Recette au téléphone : les bornes, l'aperçu d'un DS
posé sur des colles. Un DS posé n'est pas encore intégré : il ne remplace
rien — cours ni colles — avant *Intégrer*, dont l'aperçu montre les colles
qui partent. Le reste, l'usage le dira (Sadik : « difficile de faire des
tests sur des données de production »). Hors plan, livrés en chemin : les
filtres de l'Agenda ; les périodes spéciales n'occupent plus de créneau.
