# Journal — 0.15.8 les comptes de fonction

## 17 nov. 2026

**Question** (Sadik) — adresse de connexion d'un compte sans boîte : une
adresse `@mpstar.ma` ne recevrait ni l'invitation ni le mot de passe oublié.
Réponse : son adresse personnelle (`jouadmazouz9@gmail.com`).

**Contradiction** — `rolesSelonLeSocle` (lib/sis/roles.ts) rabat tout rôle
hors palier annuaire sur `eleve`/`tutor` ; `lireLeChampRole` écarte tout nom
hors des cinq rôles. Un rôle de fonction y passait pour un élève.

**Contradiction** — `loginSocle` ouvre aussitôt un client JMAP
(`ouvrirParJeton`) : un compte sans boîte Stalwart échoue à la connexion,
alors que le serveur (garde, session SIS) ne consulte pas Stalwart sous
l'identité du socle.

**Chemin écarté** — *Voir comme* pour le contrôle par Sadik : il exige
l'accord d'assistance de la personne et une fiche (`BoutonVoirCommeLaPersonne`
sur la fiche SIS). Remplacé par un mot de passe provisoire, effacé par
`lienDInvitation`.

Compte posé dans `identite.user` sans rôle (champ `aucun`), sans `account`
credential, aucune session.

**Relevé** — vérifié après bascule, sous le compte : `/api/sis/session` rend
`fonction-restauration` et le seul écran `mur_formulaires` ; liste des deux
formulaires Restauration (`lire`, pas `ecrire`), export 200 ; `lms/mur`,
`lms/temoignages`, `sis/classes`, lecture d'un formulaire et `PATCH` : 404.
Navigateur (bureau, iPhone 13) : `/accueil`, `/sis`, `/` ramènent à `/mur`,
aucune erreur JS. Les sessions d'essai ont été effacées.

**Contradiction** — les résultats à l'écran nomment les répondants sans
leurs choix ; le détail par élève n'est que dans l'export.

**Contradiction** — l'invitation (envoyée depuis `sisadmin@`, le 17 nov.,
21 h 21) est refusée par Gmail : `550 5.1.1`, l'adresse
`jouadmazouz9@gmail.com` n'existe pas. Le mot de passe provisoire est
effacé par `lienDInvitation` ; le compte n'a plus de mot de passe, un lien
vivant (7 jours) qu'il n'a pas reçu. **Question** posée à Sadik : la bonne
adresse. La corriger, c'est changer l'adresse du compte du socle, puis
réinviter.

## 19 nov. 2026

**Réponse** (Sadik) à la question de l'adresse : `jaouadmazouz9@gmail.com`
(avec un « a »). L'adresse du compte du socle est corrigée ; un nouveau lien
d'invitation (7 jours) remplace celui du 17, qui est annulé ; l'invitation
part de `sisadmin@` à 10 h 22 et Gmail l'accepte (`delivery.delivered`). Le
courrier dit « Bonjour, » sans prénom : le compte écrit « Jouad », l'adresse
« jaouad ».
