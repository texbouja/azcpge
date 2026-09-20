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
