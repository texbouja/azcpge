# 0.20.10 — Les activités dans l'Agenda

Sadik, 12 nov. 2026 : « Les activités du LMS manquent de certaines
fonctionnalités et leur organisation n'est pas en phase avec l'organisation
réelle de certains événements. J'aimerais par exemple organiser la période
de concentration comme une activité. »

## Ce qui était

- La fenêtre d'une activité (LMS) demande une matière, prise parmi celles
  que le professeur enseigne : Sadik n'y voit que les mathématiques. Une
  publication faite dans l'activité prend cette matière.
- L'Agenda ne connaît que ses natures (`natures_du_temps`). Une
  concentration, un concours blanc y sont des périodes qui interrompent
  l'emploi du temps ; leurs épreuves se posent à part, sans lien avec les
  élèves qui les passent.

## Ce qui change

1. **La matière quitte l'activité** : une activité peut en regrouper
   plusieurs. Elle passe à la publication faite dans l'activité, choisie
   parmi toutes les matières. La colonne `cohortes.matiere_id` reste, pour
   les activités d'avant ; plus rien ne l'exige.
2. **Une activité devient une nature de l'Agenda.** La fenêtre d'un
   événement propose, après les natures, les activités de l'année que leur
   terme n'a pas passées, sous leur nom. Un événement d'une activité se
   programme comme un devoir surveillé : jour, heures, matière facultative,
   salle.
   - **Sa portée est celle des membres de l'activité, non des classes**
     (Sadik, 12 nov.) : une concentration réunit un niveau. Ses classes ne
     se choisissent pas.
   - Il **pose une séance par classe des membres et par jour**, rattachée à
     l'activité (`seances.cohorte_id`). La classe n'y est qu'un support —
     l'appel et les absences se tiennent par classe — : la feuille d'appel
     de chacune ne porte que les membres de sa classe. Comme les colles et
     les TP d'un groupe, la séance quitte le calendrier de la classe et
     part dans celui de l'activité, que ses seuls membres lisent (avec la
     scolarité et la direction, `correctifs.ts`).
   - Il **s'ajoute** à l'emploi du temps sans rien remplacer : la période
     générique (*Concentration*, *Concours blanc*) interrompt déjà les
     cours.
   - Il tombe **dans la période de l'activité**, sinon il est refusé.
   - Dans l'emploi du temps d'un élève, la séance ne paraît **qu'aux
     membres** de l'activité.
3. La période générique (*Concentration*, *Concours blanc*) reste ce
   qu'elle est ; faire coïncider la période de l'activité avec elle est
   l'affaire de qui programme.

Les natures *Concentration* et *Concours blanc* des activités sont posées
par Sadik (11 nov.). Les élèves d'une concentration sont réunis par
niveau : la liste des membres d'une activité le permet déjà.

## Lots

1. La matière quitte la fenêtre de l'activité ; la publication d'une
   activité la choisit parmi toutes.
2. Une activité, nature de l'Agenda : nature du socle `activite`
   (migration), fenêtre de l'Agenda, route, séances par classe des membres.
3. L'emploi du temps de l'élève : la séance d'une activité, aux membres
   seuls.
4. **La direction forme des activités** (Sadik, 12 nov.) — une
   concentration, un concours blanc s'organisent par elle. Comme dans un
   cours, l'auteur d'une publication faite dans l'activité peut fermer
   l'accès de la direction à ses documents (0.20.7, déjà là).
