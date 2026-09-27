# 0.20.1 — Les cohortes du LMS

Suite directe de 0.20 (le socle LMS). **La notion de cohorte est posée par
0.14** — ce qu'elle est, ses natures, ses séries, ses droits, les cohortes
officielles de *Scolarité*. Ce chantier l'applique au LMS. Il commence
**après le lot 1 de 0.14** (le modèle), sans lequel il n'a rien sur quoi
s'appuyer.

## 1. Ce qui se montre

Dans le LMS, **Mes cohortes** : le professeur forme les siennes selon ses
besoins — une nature (*Soutien*, …), une période de vie, une ou plusieurs
classes, des élèves retrouvés par leur nom — et leur adresse ses
publications. Chaque publication garde **sa catégorie** (`Crs`, `Exo`…) :
la catégorie classe un contenu, la nature dit à quoi sert la cohorte
(0.14, plan § 1).

## 2. Ce qui change

- **Une publication s'adresse à des cohortes**, plus seulement à des
  classes. Le cours reste adressé à sa classe : c'est une cohorte dont les
  élèves sont ceux de la classe (0.14, plan § 3).
- **Les droits d'une cohorte de professeur** sont réglés par son créateur ;
  la direction (`superStaff`) ajoute et retire, sur toutes (0.14, § 8.4).
  Sur ce que la cohorte porte : éditer, lire seulement, commenter (à venir).

## 3. La réserve : les fichiers dans Stalwart

Les pièces du LMS vivent dans Stalwart, où la cohorte n'existe pas.
Partager un dossier à une cohorte voudra dire le partager à chacun de ses
membres, et reprendre le partage quand un membre arrive ou part. **On
mesure d'abord**, sur la version posée de Stalwart ; le résultat vous est
présenté, et rien ne se construit avant votre réponse.

## 3 bis. Mesuré, et tranché (27 sept., journal)

- **Le partage se fait élève par élève**, au dossier de la publication. Les
  pièces se posent avec un partage explicite (le titulaire, l'écriture) :
  les lecteurs ne vivent que sur le dossier, et un départ ne coûte qu'un
  patch par publication.
- **Une classe entière compte pour une entrée** : ses élèves cèdent la place
  à sa promotion (`mp1-2026@`).
- **Le plafond est un réglage** (`Sharing.maxShares`), posé depuis
  l'administration de Bulwark — 42 sur az.mpstar.ma. Au-delà, la
  publication se refuse en disant la limite.

## 3 ter. Au terme d'une cohorte

La cohorte ne disparaît pas à sa fin : elle devient une **archive en lecture
seule pour tout le monde**, auteur compris — elle cesse de produire du
trafic. Ses élèves continuent de consulter ce qui lui a été publié ; plus
personne n'y écrit, n'y publie, ni n'en change les membres.

- **Définitivement** : rien ne la réactive. Son créateur l'ouvre pour
  **reprendre** une de ses publications — une copie, qu'il modifie, dans une
  cohorte ou un cours vivants (la « réutilisation » de Google Classroom).
- **On est membre pour la vie** (de la plateforme) : seule une autre
  procédure éjecte — quitter le centre. Un changement de classe ne retire
  rien.
- Dans Stalwart aussi, tout le monde passe en lecture, titulaire compris :
  la lecture seule vaut dans Fichiers. `admin` garde la main par son
  appartenance à `lms`.

## 4. Ce qu'on ne fait pas

- Aucune cohorte n'entre dans l'annuaire Stalwart.
- Les cohortes officielles (colle, simulation, TP) restent dans
  *Scolarité* : 0.14.
