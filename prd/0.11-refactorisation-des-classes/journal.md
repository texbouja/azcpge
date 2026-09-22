## 22 sept. 2026 — première rédaction du plan, deux corrections de Sadik

**Contradiction relevée par Sadik, sur ma propre première rédaction.** Le
premier jet du plan parlait de « refaire » l'écran Classes, comme s'il
s'agissait de faire évoluer un composant existant. Sadik a corrigé :
« Classes » n'a aucune existence propre en code (`ecranDeClasse` ne fait que
filtrer `inscriptions` par portée) — il n'y a donc rien à réécrire, seulement
une vue neuve à construire, pensée pour elle-même. Le plan a été repris en
conséquence (§1).

**Deux points tranchés, l'un que j'avais laissé ouvert, l'autre que j'avais
surestimé.**

- **Le nom.** J'avais posé « garder Classes ou le renommer » comme une
  question ouverte. Sadik tranche : on garde. Justification donnée, à
  retenir — le nom colle à l'**organisation** de l'écran (par classe), et
  c'est cette organisation elle-même qui fait qu'un professeur n'y voit que
  ses classes. Le nom n'est pas qu'une étiquette, il décrit le mécanisme.

- **L'ampleur RBAC.** J'avais présenté l'ouverture au professeur comme « un
  effet large », listant grilles de notes et absences comme des accès
  nouveaux à autoriser. Sadik corrige : le professeur voit déjà ces grilles
  ailleurs (règle 29, *Moyennes*, *Absences*) — la carte ne fait que les
  réunir, ce n'est pas un accès neuf. La seule information réellement
  nouvelle est l'adresse email de l'élève, présentée en lien vers Mail —
  et envoyer un message individuel à un élève est déjà une prérogative du
  professeur ; ce qui manquait était la commodité, pas le droit. Le plan a
  été allégé en conséquence (§2, §3) : même action RBAC que la scolarité
  (`inscriptions consulter`), restriction décidée en code sur la portée,
  comme le fait déjà *Moyennes*.

**Ce qui reste vrai malgré la correction, et qui n'était pas en débat** : la
portée doit borner `/api/sis/classes` et la carte par élève avant que le
professeur y accède, sans quoi il verrait toutes les classes du centre. Ce
n'est pas un « effet large » séparé — c'est la condition pour que
l'organisation par classe (et donc le nom qu'elle justifie) tienne encore une
fois ce rôle admis.

## 22 sept. 2026 — exécution du lot unique

**Construit** : migration 0043 (`tutor` gagne `inscriptions consulter`) ;
`lib/sis/classe-fiches.ts` (`chargerLesFichesDeClasse`, portée-scopé,
`contact: null` côté serveur pour qui n'a pas `portee.toutes` — jamais une
valeur cachée côté écran) ; la route `GET
/api/sis/classes/[classeId]/fiches` ; l'écran `components/sis/classes.tsx`
(filtre par nom, carte pliable, moyenne indicative non pondérée, historique
des DS par matière, absences) ; `ecranDeClasse` pointe désormais vers un
écran `classes` neuf (`droit: inscriptions`, même RBAC, présentation à part) ;
câblé dans `sis-app.tsx`.

**Chemin écarté : le lien Mail « déjà adressé ».** Le plan (§2) voulait un
lien qui ouvre le module Mail du socle sur un message adressé à l'élève,
plutôt qu'un `mailto:` externe. `components/mail/mail-app.tsx` — plusieurs
milliers de lignes, l'état du compositeur (`pendingDraft`,
`ComposerDraftData`) géré en profondeur — ne sait recevoir aucun destinataire
par l'URL aujourd'hui, et ce composant n'est pas dans le périmètre annoncé de
ce chantier (§4 : « toucher à Inscriptions » en est exclu, *a fortiori*
toucher à Mail). Plutôt que d'y toucher à l'aveugle, l'email se **copie** —
geste immédiatement utile, sans risque sur un composant tiers. Le lien
direct reste possible plus tard, comme un petit ajout côté Mail (lire un
paramètre d'URL au montage), mais c'est un geste à part, à nommer et à
faire consciemment plutôt qu'en passant.

**Non vérifié en ligne.** `typecheck`, `lint` et `vitest` (332 fichiers, 4156
tests) passent ; aucune recette avec un vrai compte `tutor` ni sur un
navigateur mobile — la clause de forme (relecture visuelle dédiée, en tête du
plan) n'est pas encore faite.
