# 0.12 — La fiche, un composant pour tous

Deuxième chantier de la série des refactorisations couplées. Il ne livre
aucune donnée neuve : il prend une chose écrite deux fois, la ramène à une,
et la pose là où elle manquait.

## 1. Ce qui existe — la même fiche, rendue deux fois

Deux écrans montrent aujourd'hui ce que le centre sait d'une personne, et
aucun ne sait ce que l'autre affiche :

| | *Ma fiche* (`ma-fiche.tsx`) | la carte de *Classes* (`classes.tsx`) |
| --- | --- | --- |
| qui | soi-même, tout rôle | un élève, vu par la scolarité ou un professeur |
| identité, contact | oui | oui |
| scolarité (cursus, groupe) | oui, si élève | oui |
| champs du centre | oui, tous | oui, tous (depuis le 22 sept.) |
| affectations | oui, si enseignant | non |
| notes, absences | **non** | oui |
| un champ vide | un tiret | une ligne « à compléter » |

Les deux dernières lignes sont le chantier. **Ce que l'élève ne voit pas de
lui-même, la scolarité le voit de lui** — et la dernière colonne montre deux
réponses différentes à la même question, dont une que j'ai inventée sans
qu'on me la demande.

## 2. Un composant, deux emplois

**Son nom : `Fiche`** (`components/sis/fiche.tsx`). Le vocabulaire existe
déjà et il est le tien — « la fiche d'un inscrit », « Ma fiche ». Le composant
porte donc ce que le centre appelle déjà une fiche ; ce qui l'entoure — une
carte pliable dans une liste de classe, une page pour soi — ne le regarde pas.

Il reçoit **une personne déjà chargée** et la rend. Il ne va pas chercher ses
données : c'est l'écran qui sait de qui il parle — *Classes* en charge trente
d'un coup, *Ma fiche* une seule, déduite du compte. Un composant qui
appellerait lui-même une route ne pourrait servir qu'un des deux.

| l'emploi | ce qu'il passe |
| --- | --- |
| *Classes* | la fiche d'un élève de la classe, suivi compris |
| *Ma fiche* | la sienne — suivi compris si l'on est élève |

## 3. Ce que chacun y voit

**Tout le monde, sur sa propre fiche** : son identité, ses coordonnées, les
champs que le centre tient sur lui. Un enseignant y retrouve en plus ce qu'il
enseigne et où ; c'est déjà le cas et cela ne bouge pas.

**L'élève, sur la sienne** : la même chose, **plus son suivi** — la grille de
ses notes et son bilan d'absences, exactement la carte que la scolarité voit
de lui dans *Classes*. Rien de moins, rien d'autre.

**Le professeur, dans *Classes*** : inchangé. Il voit l'identité, l'adresse du
centre et le suivi ; le détail reste `null` côté serveur, jamais caché côté
écran.

> **Ce que l'élève lit n'est pas son bulletin.** La grille de *Classes* est
> une vue vivante : elle bouge à chaque note saisie, et aucun conseil ne l'a
> arrêtée (règles 16 et 20). Le bulletin, lui, ne se compose qu'après la
> clôture, sur des tuples gelés. Les deux vont maintenant se trouver sous les
> yeux de la même personne : il faut que rien ne les confonde. Un `title` sur
> la moyenne suffit — pas une phrase à l'écran.

## 4. Un champ vide ne se montre pas

**C'est la règle du composant**, et elle vaut pour les deux emplois : un champ
sans valeur n'apparaît pas. Ni tiret, ni intitulé en gris, ni liste de ce qui
manque.

La version du 22 sept. réunissait les champs vides en une ligne « à
compléter » — c'était l'écran qui commentait son propre état, ce que le
centre s'interdit ailleurs. *Ma fiche* affiche des tirets, qui disent la même
chose plus discrètement et tout aussi inutilement : personne ne lit sa fiche
pour apprendre que le centre ignore sa moyenne du bac.

> **Conséquence à assumer** : sur une base presque vide — un seul téléphone
> renseigné aujourd'hui —, une fiche d'élève se réduira à son nom, son
> adresse et son suivi. C'est le reflet exact de ce que le centre sait. La
> saisie se fait dans *Inscriptions*, et c'est là qu'elle doit se voir
> manquer, pas ici.

## 5. Ce qu'on ne fait pas

- **Aucun nouveau champ.** Ce chantier montre ce qui existe. Ce qui
  manquerait entre par *Inscriptions*, comme toujours.
- **Aucune saisie depuis la fiche.** On lit ; on corrige là où l'on pose.
- **Le bulletin ne bouge pas.** Il reste produit après clôture, sur les tuples
  gelés, et l'élève n'y accède que par son jeton (0.04, lot 9).
- **La réclamation.** *Ma fiche* est un récapitulatif de ce que le système
  détient ; qui y lit une erreur la signale **par les canaux du centre**, pas
  par l'application (Sadik, 23 sept. 2026). Pas de bouton, pas de fil à
  suivre, pas de table : une logique secondaire coûterait plus à porter
  qu'elle ne ferait gagner, et la correction se fait de toute façon dans
  *Inscriptions*, où elle se saisit.

## 6. L'atterrissage — tranché

**Ma fiche devient la porte du socle entier**, et le SIS le module de
démarrage par défaut. Tranché par Sadik le 23 sept. 2026, avec sa raison :
*« c'est pour cette raison que j'y porte autant d'intérêt »* — la fiche n'est
pas un écran de plus, c'est la première chose que tout le centre verra chaque
matin. C'est ce qui explique l'exigence de forme du chantier 0.11, et elle
vaut ici au même titre.

> **Ma réserve, levée mais consignée.** J'avais objecté que le socle est un
> webmail, que la scolarité et les enseignants y viennent d'abord pour
> écrire, et que leur fiche à eux ne porte ni note ni absence. L'arbitrage
> est l'inverse, et il se tient : le centre n'est pas une messagerie à
> laquelle on a ajouté une scolarité, c'est une scolarité qui se sert d'une
> messagerie. La porte doit dire lequel des deux c'est.

**Ce que ça change concrètement** : après connexion, le compte arrive sur sa
fiche au lieu de sa boîte de réception. Le courrier reste à un clic, par le
rail. **Un lien profond garde la main** — qui arrive sur une adresse précise
y va, la connexion ne l'en détourne pas : sans quoi tout lien envoyé par
courrier ramènerait à la fiche de celui qui clique.
