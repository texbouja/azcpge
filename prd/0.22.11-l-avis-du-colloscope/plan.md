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
| où mène le lien d'un professeur | **le colloscope, en lecture** : la classe, filtrée sur lui |
| qui reçoit l'avis | **les colleurs de la classe et ses élèves** ; plus le staff qui publie |

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le colloscope lu par les professeurs** | migration 0159 : `tutor` consulte l'écran *Colloscope*, en lecture ; l'écran n'offre l'écriture qu'à qui la tient (`peutEcrire`) |
| 2 — **l'avis est un lien** | un courrier par colleur, vers `/sis/colloscope?classe=…&colleur=…` (`&nature=simulation` pour une simulation) ; un courrier aux élèves, en copies cachées seules, vers `/sis/mes-colles` ; le staff ne reçoit rien |
| 3 — **recette** | une publication, un professeur qui ouvre le lien au téléphone |

Ordre : la migration (additive) passe **avant** la bascule — sans elle, le
lien d'un professeur ouvrirait un écran refusé.
