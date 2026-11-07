# 0.22.11 — L'avis du colloscope

Sadik, 30 oct. 2026 :

> « Les profs reçoivent des emails à chaque nouveau calcul dans le
> colloscope, même quand ça ne les concerne pas. […] Le corps de l'email
> lui-même est une reprise texte pur du plan du colloscope. Envoyer des
> emails pour notifier juste les profs concernés et, à la place du texte,
> un simple lien vers la bonne vue du colloscope. »

## 1. Ce qui se passait

Publier un colloscope (`PUT /api/sis/colloscope/<classe>/publication`)
envoyait **un** courrier : le staff qui publie en destinataire, colleurs et
élèves de la classe en copie cachée, le plan entier en texte.

Les colleurs prévenus étaient les bons — ceux des créneaux de la classe.
C'est **le staff qui publie** qui recevait tout : le 29 oct., `sisadmin@`
a publié les neuf classes d'un coup, et neuf avis lui sont arrivés, ECS et
MPSI compris.

## 2. Les arbitrages (Sadik, 30 oct.)

| question | réponse |
| --- | --- |
| où mène le lien d'un professeur | ~~le colloscope, en lecture~~ — repris le même jour : **_Mes colles_ du LMS, comme l'élève**, à la semaine des modifications (« donner accès à Colloscope aux colleurs encombre SIS d'un écran qui ne lui apporte pas grand-chose ») |
| qui reçoit l'avis | **les colleurs de la classe et ses élèves** ; plus le staff qui publie |

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — ~~le colloscope lu par les professeurs~~ | migration 0159, puis **0160 qui la défait** (après la bascule du lot 2) |
| 2 — **l'avis est un lien** | vers `/lms/colles?du=<lundi>` — `/lms/simulations` pour le colleur d'une simulation —, le lundi de la **première colle posée ou déplacée qui concerne** qui le reçoit : un courrier par colleur (ses colles), un par groupe de colle en copies cachées (celles du groupe) ; rien de changé pour lui : l'écran sans semaine. Le staff ne reçoit rien |
| 3 — **recette** | une publication, un colleur et un élève qui ouvrent le lien au téléphone |

Une colle **retirée** sans remplaçante ne désigne pas de semaine : son jour
s'efface avec elle.

## Clôture

**Clos le 7 nov. 2026.** Ce qui restait (« appliquer la migration 0160 (après la bascule) ») est fait : la migration 0160 est passée.
