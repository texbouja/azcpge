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
