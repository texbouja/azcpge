# 0.38 — Les programmes officiels

Sadik, 13 oct. 2026 :

> Rendre accessibles, en lecture seule, les fichiers des programmes
> officiels — le corpus déjà employé par les cahiers de textes et les
> programmes de colle.
>
> - Un dossier *Programmes* dans Files, partagé avec tout le monde,
>   organisé par filière et matière, chaque dossier de matière contenant
>   les programmes des deux années. Seuls les programmes MP sont
>   disponibles ; en attendant ceux de la filière ECS, son dossier reste
>   vide.
> - Un écran *Programmes* dans le *Mur du centre* : les cartes de tous les
>   programmes, chacune ouvrant le rendu du Markdown avec l'afficheur des
>   articles. Une entrée du menu ☰ pour tout le monde : *Voir dans
>   l'éditeur*, pour copier le Markdown d'une partie du texte. Filtrage par
>   filière, par matière, par niveau.

## 1. La source

Le corpus vit dans le dépôt, `data/programmes/` (copie de
`/home/ubuntu/corpus`, `scripts/importer-programmes.sh`) : un `.md` par
programme, son en-tête dit `filiere` (une liste de classes), `matiere`,
`niveau`. **Il reste la source** : *Files* en porte une copie, l'écran le lit
directement.

**La filière du centre** se déduit des classes du programme :

| filière | classes | programmes |
| --- | --- | --- |
| MP | MPSI (1ʳᵉ année), MP (2ᵉ année) | ceux dont une classe est MPSI ou MP |
| ECS | ECS1, ECS2 | aucun pour l'instant |

## 2. Dans Files

Dans le Drive du centre (compte `lms`) :

```
Programmes/
  MP/
    Mathématiques/   Mathématiques — MPSI.md · Mathématiques — MP.md
    Physique/  Chimie/  Informatique/  Sciences industrielles de l'ingénieur/
  ECS/               (vide)
```

**Partagé en lecture** aux groupes de chaque promotion de l'année, aux
professeurs et à la direction — ceux qui ont déjà leur porte dans le Drive
(0.21) : chacun le trouve dans *Partagés avec moi*. Personne n'y écrit, sinon
la plateforme.

**Une tâche du socle** (`programmes-dans-fichiers`) pose ce qui manque,
remplace le texte d'un fichier quand le corpus a changé, et partage le
dossier aux promotions nouvelles ; chaque nuit à 4 h, par l'agenda de
l'horloge (0.10.6), et à la main après une recopie du corpus
(`scripts/tache-du-socle.sh programmes-dans-fichiers --pour-de-vrai`).

## 3. L'écran *Programmes*

*Mur du centre* › **Programmes**, sous *Blog* :

- **les cartes** : la matière, la classe et l'année, le titre du programme,
  sa source (« Annexe 1 — Programme de mathématiques, MESRI 2021 ») ;
- **le filtre** à critères cumulables (`ChampDeFiltres`) : *filière*,
  *matière*, *niveau* (1ʳᵉ année, 2ᵉ année) ;
- **un clic** ouvre le programme à son adresse (`/lms/programmes/<id>`), dans
  l'afficheur des articles : la mesure de lecture, la table des matières,
  *Plein écran*, et l'export PDF ;
- **le menu ☰** : *Voir dans l'éditeur* ouvre la copie de *Files* dans
  l'éditeur Markdown — en lecture, pour en copier le texte. Il paraît à qui
  ouvre les *Éditeurs* (élèves, professeurs, superStaff) ; le staff, qui n'a
  que le mur, ne l'a pas.

## 4. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | dans Files | la tâche, le dossier partagé, sa place dans l'agenda de la nuit |
| 2 | l'écran | les cartes, le filtre, la lecture, *Voir dans l'éditeur* ; poste et téléphone |

## 5. Recette (13 oct.)

**Lot 1, en ligne** : la tâche, d'abord à blanc, a dit l'arborescence voulue
(dix programmes MP sous `Programmes/MP/<matière>/`) ; pour de vrai, elle l'a
posée, avec `ECS/` vide ; relancée, *rien à faire*. Partage : les neuf
promotions de 2026-2027, les professeurs, la direction, aucun groupe
inconnu. Dans l'agenda de l'horloge, chaque nuit à 4 h.

**Lot 2, en ligne**, compte de recette (staff), 390 et 1440 px : dix cartes ;
le filtre *Physique* en garde deux, *2e année* une ; la carte ouvre
`/lms/programmes/physique-mp`, sa table de 42 titres ; pas de menu ☰ au
staff, qui n'ouvre pas les *Éditeurs* ; aucun débordement.

**Non éprouvé** : *Voir dans l'éditeur*, et le dossier dans *Partagés avec
moi*. Rendu superStaff le temps de l'épreuve (accordé par Sadik), le compte
de recette n'a toujours pas le lien : sans fiche du SIS, il n'est membre
d'aucun groupe — ni promotion, ni professeurs, ni direction — et ne voit pas
le Drive du centre, d'où le lien se tire. Un compte réel le voit par ces
groupes, ceux-là mêmes des portes de 0.21. Rôle `staff` rétabli dans le
socle et dans sa copie de Stalwart.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« constater par un compte réel Voir dans l'éditeur, et le dossier Programmes dans Partagés avec moi ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
