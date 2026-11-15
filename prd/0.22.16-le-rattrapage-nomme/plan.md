# 0.22.16 — Le rattrapage nommé

Sadik, 9 nov. 2026 : « Toutes les colles de cette semaine dans les classes
MP et MPSI sont à résilier. À la place un programme de rattrapage est mis
en place » — un planning PDF qui convoque des élèves **un par un**, souvent
seul de son groupe. Corrigé le jour même : « Seules les colles des MP sont
annulées et remplacées par des rattrapages. »

## Ce qui était

Un rattrapage de colle (0.22, lot 4) vise des **groupes** d'une classe ;
il paraît dans l'Agenda et dans *Ma semaine* de son colleur ; le publier
prévient les élèves des groupes.

## Ce qui change

- **Des élèves nommés**, à côté des groupes ou à leur place
  (`periodes_eleves`, migration 0179). Un rattrapage reste d'une classe.
- L'Agenda et *Ma semaine* du colleur les montrent ; publier les prévient.
- La fenêtre de l’Agenda les nomme, cherchés dans la classe (lot 2).

## Le programme du 9 nov.

- **Annulé** : chaque colle de la semaine du 9 nov. en MP*, MP1 et MP2,
  créneau par créneau (onglet *Semaine* du colloscope) — 53 ; celles déjà
  passées ou servies à 12 h 41 restent. Les MPSI, annulées d'abord à tort
  (67), rétablies le jour même, lundi compris. Sans courriel par colle
  (Sadik). La rotation des semaines suivantes ne bouge pas.
- **Programmé** : les rattrapages du PDF (semaines du 9 et du 16 nov.), un
  par classe · matière · colleur · jour · heure · salle, ses élèves nommés,
  publiés sans courriel. Les lignes « 30/11 », sans date, attendent.
- **Les simulations** du PDF : chacune sur le créneau de son colleur, la
  salle et l'heure du PDF pour la semaine.

## Lots

1. Les élèves nommés ; l'annulation de la semaine ; l'import des
   rattrapages ; les simulations du PDF — fait le 9 nov.
2. La fenêtre de l'Agenda édite les élèves nommés.
3. **Le groupe d'un rattrapage a sa nature** (`rattrapage`, migration 0181) :
   ni groupe G, ni série de l'écran des groupes ; il porte sa classe et son
   colleur pour animateur, qui y tient l'appel et la clôture ; l'élève le
   trouve dans son emploi du temps.
4. **Le rattrapage de plusieurs classes** (Sadik, 9 nov.) — un colleur, un
   créneau, des élèves de classes et de groupes différents, ou un seul,
   hors de son groupe :
   - un rattrapage porte une ou plusieurs classes ; des groupes G, seulement
     s'il n'en porte qu'une ; des élèves nommés, de ses classes ;
   - publié : **un groupe** (tous ses élèves), **un créneau**, et **une
     séance par classe** — l'emploi du temps, l'Agenda et l'appel restent
     ceux de chaque classe, comme un DS de plusieurs classes ;
   - le colleur n'en voit qu'**une colle** : *Mes colles*, l'évaluation,
     l'appel et la clôture réunissent les séances du créneau ;
   - la fenêtre de l'Agenda (lot 2) choisit les classes, puis les élèves.
   Les rattrapages déjà publiés, un par classe, restent tels quels.
   *Fait le 15 nov. 2026, dans le modèle d'aujourd'hui (Sadik).*
