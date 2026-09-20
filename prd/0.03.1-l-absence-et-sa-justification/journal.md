# 0.03.1 — journal

**Constat (ouverture, 20 sept.) — le modèle est déjà là, l'écran ne l'est
pas.** `presences` porte `etat` (`constatee` | `justifiee`), `justifiee_par`,
`justifiee_le`, `motif` depuis la migration 0011. Rien à créer côté données
pour la justification elle-même ; ce qui manque est le délai, la date portée
par le justificatif, et les trois vues.

**Constat — `parametres` anticipait le besoin.** La table porte déjà
`fuseau = Africa/Casablanca`, posée au 0.02 avec son commentaire : « le fuseau
est une propriété du centre, les fonctions d'horloge le prennent en argument ».
Aucun code ne le lit encore. Le délai s'y range à côté.

**Décision — le dépassement du délai se calcule, il ne s'écrit pas.** Une
absence reste `constatee` ; « non justifiée » est le verdict d'un calcul
(`fin de séance + délai < maintenant`). Une bascule en base aurait demandé une
tâche périodique, qui échoue sans témoin. Conséquence assumée : allonger le
délai fait revenir des absences dans la pile.

**Contradiction à venir — le RBAC déplace un droit.** `appel:ecrire` vaut
aujourd'hui pour `admin`, `superStaff`, `tutor` ; le `staff` n'a que
`consulter`. Or la scolarité doit justifier. L'écran est donc renommé
`absences` et ses actions séparées : `appeler` (constater) et `justifier`
(décider du statut), qui ne vont pas aux mêmes rôles.

**Questions posées à Sadik (plan § 8)** : la date de justification est-elle
saisie (date du justificatif) ou constatée (date de la saisie) ? Et un
professeur peut-il faire l'appel d'une séance qu'il ne donne pas, dans une de
ses classes ?

**Réponses (Sadik, 20 sept.)** : la date de justification est celle **du
justificatif**, saisie — une colonne à ajouter, distincte de la trace
`justifiee_le`. Et l'appel **suit l'affectation** : un professeur n'appelle
que ses propres heures ; un remplacement doit être déclaré sur la séance.

**Constat (lot 1) — le Maroc a basculé le jour même.** Les données ICU
posent le passage de +1 à +0 au **20 sept. 2026, 01 h UTC**. La machine
d'exécution est à `Europe/Berlin`. Les deux côtés de la bascule sont donc
éprouvés par des instants absolus : une seule ligne empruntant le fuseau de
la machine décale les attentes d'une ou deux heures.

**Décision — la configuration refuse d'inventer.** `lireLaConfiguration`
lève `ConfigurationIncomplete` en nommant la clé plutôt que de se rabattre
sur `48` ou `Africa/Casablanca`. Un défaut écrit dans le code remettrait
exactement ce qu'on vient d'en sortir, et le manque ne se verrait qu'au
moment où il compte.

**Décision — le fuseau se montre, il ne se règle pas.** Le changer
déplacerait tous les instants déjà calculés : c'est une bascule (étape
nommée, sauvegarde), pas une préférence d'écran.

**Constat — l'onglet des Paramètres touche le fork amont.** Ajouter `sis`
demande cinq points dans `settings-app.tsx` et `lib/settings-search.ts` : le
type, les chemins de recherche, les mots-clés, l'icône, la liste d'onglets et
le rendu. Repéré pour les prochains onglets maison.

## 20 sept. 2026 — la recette, et ce qu'elle a trouvé

**Contradiction — la base gardait les présents.** Le plan avait tranché que
seule l'absence porte une information ; la table les acceptait encore, et
cinquante-huit lignes `present` venues de la reprise y dormaient. Relevé par
Sadik. Migration `0021` : les lignes partent, et la contrainte devient
`presence = 'absent'` — ce que le plan disait, la base le tient maintenant.
Les deux séances concernées gardent leur `appel_le` : l'appel a eu lieu, et
personne n'y manquait.

**Contradiction — l'écran calculait le jour dans le navigateur.** Le champ de
date d'une justification se remplissait de `new Date().toISOString()`. Ce
n'est pas le fuseau de la machine, mais ce n'est pas non plus le jour du
centre : à Casablanca les deux coïncident tant que le Maroc est à GMT, et
divergent quatre heures par jour le reste de l'année. La route connaissait
déjà `jourDuCentre` ; elle le dit maintenant à l'écran, qui ne le recalcule
plus. Un emprunt de fuseau qui tombe juste la moitié de l'année est du même
genre que la règle qui marche soixante-sept fois sur soixante-huit.

**Chemin écarté — vérifier les vues professeur et élève.** Aucun mot de passe
de professeur ni d'élève n'existe ; la recette s'est faite au nom du staff.
Les trois lectures d'une même charge utile (pile, récapitulatif, mes
absences) sont éprouvées par les tests, pas par l'écran. Ce qui reste à voir
sur un vrai compte est noté au lot 5.

## 20 sept. 2026 — les vues professeur, enfin vérifiables

Sadik a fourni deux comptes (rangés dans le coffre), ce qui lève
le chemin écarté du 20 sept. : « aucun mot de passe de professeur ni d'élève
n'existe ».

**Vérifié pour un professeur** (`tutor`, une seule affectation — Maths en
MP2) : ses écrans sont `fiche`, `edt`, `agenda`, `absences` (consulter en
lecture, **appeler** en écriture) et `notes` (consulter en lecture,
**rectifier** en écriture). L'EDT lui propose **une** classe, MP2, et 22
séances sur la semaine. Les absences lui rendent `peutAppeler: true`,
`peutJustifier: false`, `sesPropresAbsences: false` — la répartition des
gestes de 0.03.1 tient sur un vrai compte.

**Reste non couvert** : la vue élève. Aucun compte d'élève n'existe encore.
