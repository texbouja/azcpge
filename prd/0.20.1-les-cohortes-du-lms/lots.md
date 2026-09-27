# 0.20.1 — Les cohortes du LMS : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Lire d'abord
`AGENTS.md`, `prd/0.14-les-cohortes/plan.md`, `lots.md` (§ A à C : règles
du dépôt et du chantier, qui valent ici), `journal.md` ; puis ce plan.
**Prérequis : 0.14, lot 1 livré.** Bloc de fin : `Chantier: 0.20.1`.

## Lot 1 — mesurer le partage dans Stalwart *(clos)*

Mesuré et répondu le 27 sept. (journal) : partage élève par élève,
`maxShares` à 32 ; le défaut latent de 0.20 corrigé (`3def1a83`).

1. Doc de Stalwart 0.16.19, puis serveur posé (`stalwart-cli describe`) :
   partager un dossier de Files (compte de ressource `lms`, 0.20 § 8) à une
   liste de comptes ; ce qu'il en coûte quand un membre arrive ou part.
2. Consigner au journal, présenter à Sadik, **attendre sa réponse**.

## Lot 2 — Mes cohortes *(fait)*

Livré (`eab2b8aa`, `8d9014a0`) : vu en ligne, téléphone et poste — entrée
« Mes cohortes », modale « Nouvelle cohorte » (Soutien seul, matière,
animateurs), la cohorte d'un collègue se clôt sans pouvoir se retirer. La
portée `{ genre: 'cohorte' }` passe au lot 3 (journal).

**Se montre** : dans le LMS, *Mes cohortes* ; le professeur en forme une
(nature, période, classes, élèves filtrés par le nom), la corrige, la clôt.

1. `cohortes.origine = professeur` (0.14, lot 1) ; droits réglés par le
   créateur, `superStaff` ajoute et retire.
2. Barre du LMS (`lib/lms/barre.ts`, `components/lms/lms-sidebar.tsx`),
   `acteurDe` (`lib/lms/acces.ts`), une portée `{ genre: 'cohorte' }`
   (`components/lms/types.ts`, `lms-app.tsx`).

## Lot 3 — publier à une cohorte

**Se montre** : une publication s'adresse à une ou plusieurs cohortes, sa
catégorie inchangée ; leurs élèves la voient, et eux seuls.

1. `lms_publications_cohortes` (`publication_id`, `cohorte_id`) à côté de
   `lms_publications_classes` (`lib/lms/publications.ts`,
   `app/api/lms/publications`, `cours`).
2. Le partage des pièces selon la réponse au lot 1.
3. Tests d'attaque : un élève hors cohorte ne lit pas la publication (404).
