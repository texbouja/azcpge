# Journal — 0.16, voir comme

## 3 oct. 2026

**Contradiction — 0.02.6 n'a jamais été construit.** Le brouillon demande
ce que sont devenues les fonctions d'*impersonate* de 0.02.6 : le plan a
été accordé le 29 sept. et son exécution différée ; aucun commit après le
plan. Son mécanisme (`cible%sisadmin@`, le mot de passe Stalwart de
`sisadmin@`) ne fonctionne plus depuis 0.15 : Stalwart n'accepte plus de
mot de passe de compte.

**Question → réponse (Sadik).** Trois points :
- les données de démonstration → **fictives** (pas de copie anonymisée) ;
- qui y entre → **le superStaff et l'admin** ;
- l'assistance sur un vrai compte → **refaite dans ce chantier**, adaptée à
  Better Auth.

**Chemin écarté — la route amont `/api/auth/impersonate`.** Un jeton signé
par une plateforme tierce et un mot de passe « maître » dans
l'environnement : 0.02.6 l'avait écartée, rien ne change.

**Chemin écarté — ouvrir `/admin/impersonate-user` au HTTP.** La route de
Better Auth ne connaît ni l'accord de la personne, ni la démonstration, ni
la lecture seule. Elle reste dans `disabledPaths` ; le socle pose la
session lui-même, après ses contrôles (`disabledPaths` ne vaut que pour le
routeur HTTP — lu dans `better-auth/dist/api/index.mjs`).

**Contradiction — le réconciliateur amont vide trop tard.**
`ImpersonationReconciler` (Bulwark) efface les états du compte précédent
*après* le rechargement : la page les avait déjà réhydratés, et les
réécrivait. Le menu gardait le nom du superStaff alors que les données
étaient celles de l'élève de démonstration. « Voir comme » vide ces états
*avant* de quitter la page.

**Contradiction — Better Auth exige un corps JSON.** Un `POST` sans type de
contenu rend 415 : *Terminer* ne rendait pas la session.

**Chemin écarté — un jetable `staff` pour l'épreuve du LMS.** Il n'a pas
`lms/consulter` (déjà constaté en 0.28) ; l'épreuve prend un `superStaff`.

**Contradiction — l'usage de la démonstration laisse des traces que le
plan n'avait pas prévues** : visites du LMS, publications, fils. *Reposer*
échouait sur une visite ; le script efface désormais tout ce qui tient à la
classe ou aux personnes de démonstration. Les fichiers qu'un professeur de
démonstration publie restent dans le Drive du compte `lms`, sans
publication qui les montre.
