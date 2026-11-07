# 0.60 — Le module Mur

Sadik, 17 oct. 2026 :

> Refactorisation : LMS est devenu trop encombré et les annonces / le blog y
> sont presque des intrus.
>
> - Un nouveau module *Mur*, au même titre que SIS et LMS ; il occupe la
>   première position dans le rail et garde son titre *Mur du centre* à
>   l'affichage.
> - *Annonces* et *Programmes* deviennent des écrans de la section *Infos*.
> - *Blog* devient une section, avec un seul écran *Articles* pour
>   l'instant.
> - *Témoignages* est une section, mais ses écrans sont organisés par
>   matière au lieu de l'année. Chaque écran reproduit l'écran actuel, avec
>   une section par année. Quand on entre, le contenu de toutes les années
>   est agrégé, filtrable par année aussi. Le bouton *Entrer* est en haut de
>   l'écran. Les chapitres passent en bas de la carte, sous les
>   témoignages.
> - L'ordre du rail : Mur, LMS, SIS, Files, Courrier, Agenda, Contacts.
>   Contacts est sous-utilisé : son icône peut quitter le rail (sans toucher
>   son code) — l'écran d'un téléphone est trop étroit pour toutes les
>   icônes.

Un module neuf prend sa dizaine (`prd/README.md`) : le Mur ouvre la 0.60.

## 1. Le module

- **Une adresse à lui**, `/mur`, comme `/sis` et `/lms` ; son titre à
  l'écran : *Mur du centre* ; son nom dans le rail, court : *Mur*.
- **En tête du rail.** Le rail devient : Mur, LMS, SIS, Fichiers, Courrier,
  Agenda. **Contacts le quitte** : son écran reste, à son adresse, et rien de
  son code ne change.
- **Qui le voit : qui voit le mur aujourd'hui** — qui consulte le LMS, et le
  staff, qui n'y entre que pour annoncer. Les droits ne changent pas (ceux de
  l'écran `lms` : `annoncer`, `tenir_le_mur`) ; le LMS, lui, ne se montre
  plus qu'à qui le consulte : le staff n'y avait que le mur.

## 2. Sa barre

| Section | Écrans |
|---|---|
| **Infos** | *Annonces*, *Programmes* |
| **Blog** | *Articles* |
| **Témoignages** | un écran par matière : *Mathématiques* pour l'instant |

Les écrans *Annonces*, *Programmes* et *Articles* passent tels qu'ils sont
(recherche, filtres, modales, commentaires). La barre du LMS perd sa section
*Mur du centre* et sa section *Témoignages*.

## 3. Les témoignages, par matière

- **L'écran d'une matière** : le bouton **Entrer** en haut ; puis une
  section par année, la plus récente d'abord — l'avant-propos du recueil de
  cette année et ses contributeurs.
- **Entrer** : les planches de toutes les années, ensemble ; aux filtres
  (concours, épreuve, chapitre) s'ajoute **l'année**.
- **Sur la carte, les chapitres passent en bas**, sous les témoignages.
- **La matière d'une planche** s'écrit dans son en-tête (`matiere:
  mathematiques`) ; les 40 planches de 2026 la reçoivent. Le dossier reste
  rangé par année : un recueil est d'une session.

## 4. Les adresses

| Avant | Après |
|---|---|
| `/lms/annonces`, `/lms/annonces/<id>` | `/mur/annonces`, `/mur/annonces/<id>` |
| `/lms/programmes`, `/lms/programmes/<id>` | `/mur/programmes`, `/mur/programmes/<id>` |
| `/lms/blog`, `/lms/blog/<id>` | `/mur/articles`, `/mur/articles/<id>` |
| `/lms/temoignages/<année>` | `/mur/temoignages/<matière>` |

**Les anciennes adresses mènent aux nouvelles, pour toujours** : les
courriers des annonces et des commentaires en portent déjà. Les courriers à
venir portent les nouvelles. L'écran d'accueil des élèves (`annonces`) mène
à `/mur/annonces`.

## 5. Ce qu'on ne fait pas

- **Les routes du serveur ne bougent pas** (`/api/lms/mur`, `/api/lms/blog`,
  `/api/lms/temoignages`…) : elles ne se voient pas, et leurs droits sont
  ceux du mur. Les déplacer ferait un second chantier sans rien changer pour
  personne.
- **Contacts** : seule son icône quitte le rail.

## 6. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — le module et le rail | `/mur` et sa coque (rail, barre, en-tête au téléphone) ; l'ordre du rail ; Contacts hors du rail ; le LMS à qui le consulte |
| 2 — Infos et Blog | *Annonces*, *Programmes*, *Articles* dans le Mur ; les anciennes adresses redirigées ; les liens des courriers ; l'accueil des élèves |
| 3 — les témoignages par matière | l'écran d'une matière, *Entrer* en haut, une section par année ; les années agrégées et filtrables ; les chapitres en bas de carte |
| 4 — la recette | au téléphone d'abord (le rail en bas, la barre) ; un élève, un professeur, le staff |

## 7. Les décisions (Sadik, 17 oct.)

- **Le rail dit *Mur*** ; la barre du module porte le titre *Mur du centre*.
- **L'écran par défaut du Mur est *Annonces*.**

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la recette au téléphone ; un élève, un professeur, le staff ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
