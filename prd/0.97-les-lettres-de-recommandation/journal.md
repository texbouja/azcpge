# Journal — 0.97 Les lettres de recommandation

## 12 déc. 2026

- **Question** (Sadik) : une lettre remise peut-elle être rouverte par
  l'enseignant (nouveau PDF, élève averti), ou reste-t-elle figée sauf
  réouverture par la direction ? Plan § 6.1.
- **Question** (Sadik) : champs à remplir dans le modèle (`{{eleve}}`,
  `{{classe}}`, `{{enseignant}}`, `{{matiere}}`, `{{date}}`) à la copie ?
  Plan § 6.2.
- **Question** (Sadik) : rôle `staff` (scolarité) — lecture, demande, ou
  rien ? Plan § 6.3.
- **Question** (Sadik) : avis — tâche *Mes tâches* à l'enseignant
  (échéance = date limite), avis à l'élève à la remise ? Plan § 6.4.
- **Contradiction** : le Drive du centre n'a pas de racine `direction/`
  (racines : `professeurs/`, `communs/`, `eleves/`) ; les modèles en
  ouvrent une, ou vont sous `communs/`. À trancher au lot 1.
- **Réponse** (Sadik, 12 déc.) : « tranche toi-même » pour § 6.1 à 6.4 de
  la première version. Choix consignés au plan § 7 (reprise par
  l'enseignant ; champs à la copie ; scolarité en lecture de la liste
  sans les lettres ; avis tâche + cloche + courrier).
- **Question** (Sadik) : dérivé du modèle au nom de l'élève ? Réponse de
  l'agent : oui, champs `{{…}}` remplacés à la copie (plan § 4). Écueil
  technique à éprouver au lot 2 : Word fragmente un champ en plusieurs
  `<w:r>` (correcteur, révisions) ; il faut fusionner les runs avant de
  remplacer. `jszip` est déjà dans les dépendances.
- **Contradiction** : `personnes` n'a pas de genre ; pas de champ
  il/elle, M./Mme (plan § 4).
- **Contradiction** : les modèles réels (8 `.docx`, ENS Ulm SIS) marquent
  les champs entre crochets (`[Prénom NOM élève]`, `[date]`,
  `[Nom de l’établissement]`, `[Prénom NOM professeur]`), non `{{…}}` ;
  le plan § 4 prend les crochets. Ces fichiers ont chaque champ dans un
  seul `<w:t>` (générés hors Word) : la coupe en runs est éprouvée par un
  test synthétique.
- **Contradiction** : aucune configuration ne porte le nom du centre ;
  clé `nom_du_centre` ajoutée, champ laissé visible tant qu'elle manque.
- **Chemin écarté** : lettres dans le Drive du centre
  (`professeurs/<lui>/…`). Depuis 0.42 lot 10.4, ce qui est à
  l'enseignant vit dans son propre compte ; les lettres y vont
  (`Recommandations/<année>/`), écrites au nom de l'enseignant
  (`jetonAuNomDe`), éditées par WOPI `kind: "file"` sans rien de neuf.
  Les modèles restent au Drive du centre (`recommandations/Modèles/`),
  la racine `direction/` n'existant pas.
- **Contradiction** : `liste.txt` écrit « M. Hmairrou » ; la base,
  HMAIROU (Abdellatif). Retenu par le nom de la base
  (`scripts/az/recommandations-modeles-ens.ts`).
- **Contradiction** : le nom du centre (`nom_du_centre`) n'est connu
  nulle part ; laissé vide à az, à saisir par la direction dans l'onglet
  *Modèles* — d'ici là `[Nom de l’établissement]` reste visible dans les
  lettres.
- **Chemin écarté** : un nom de centre unique (`nom_du_centre`, lot 2).
  Deux institutions (Al Zahrawi, Abulcasis) ; l'établissement suit
  l'élève, non la classe (Sadik). Remplacé par `etablissements` et
  `personnes.etablissement_id` (migration 0204) ; la clé n'avait jamais
  été posée.
- **Contradiction** : la liste officielle d'Al Zahrawi
  (`LISTE_ELEVES_AL_ZAHRAWI.pdf`, 24 codes, tous trouvés) couvre 20 MP*
  et 4 MP1, aucun MPSI1 ; 11 élèves de MP* n'y sont pas. Sadik : toute la
  MPSI1 est d'Al Zahrawi ; seuls les 2ᵉ années sont concernés par les
  lettres.
- **Contradiction** : « je n'ai pas pu modifier l'établissement dans la
  dernière colonne » — aucune écriture n'a atteint le serveur (nginx : des
  GET seulement). La colonne montrait les champs détectés du modèle comme
  des étiquettes encadrées, lues comme des réglages. Rendues en données
  (« Champs : … »), chacune avec un `title` qui dit ce qui la remplit.
- **Question** (Sadik) : « CPE Abulcasis » dans le message ; posé
  « CPGE Abulcasis », corrigeable dans l'onglet *Établissements*.
- **Chemin écarté** : masquer *Recommandations* aux élèves de 1ʳᵉ année
  dans le menu. Le menu ne s'ouvre que sur le RBAC de rôle
  (`sis-app.tsx`, `ouvert`) ; un critère par élève demanderait de porter
  l'inscription dans la session SIS. Retenu : l'écran s'ouvre, vide, sans
  *Demander* ; la route refuse (`pas_en_deuxieme_annee`).
- **Contradiction** : `GET /api/sis/recommandations` (bibliothèque) ne
  demandait que `consulter`, que 0206 ouvre aux enseignants et aux
  élèves ; restreint à la direction et à la scolarité (`regardDuCompte`),
  de même le téléchargement d'un modèle.
- **Chemin écarté** : convertir la lettre en tâche de fond (comme 0.50.2).
  La remise attend le PDF (quelques secondes, trois minutes au plus) : un
  seul document, et l'enseignant doit savoir qu'il est parti.
- Écueil connu : OnlyOffice enregistre la lettre à la fermeture de
  l'éditeur (WOPI `PutFile`) ; remettre éditeur ouvert fige la version
  d'avant. Le `title` de *Remettre* le dit.

## 12 déc. 2026 — recette

- **Contradiction.** Le plan tenait « rôle `tutor` = enseignant ». Le socle
  ne lit `tutor` que d'une **affectation** de classe ou d'une cohorte animée
  (`lib/sis/roles.ts`, `estTuteur`) ; sans elle, le compte est lu élève et
  l'écran lui montre le formulaire de demande. Un enseignant sans
  affectation de l'année ne peut donc pas répondre. Le professeur de
  recette a reçu une affectation sur la classe *Recette*.
- **Contradiction.** `reco_demandes.modele_id` pointe sur `reco_modeles` :
  un modèle qui avait servi ne se retirait plus (503), et l'ancien ordre
  effaçait le fichier avant d'échouer sur la ligne. Les lettres oublient
  désormais le modèle, et la ligne part avant le fichier.
- **Chemin écarté.** Effacer les traces de la recette : `traces` est en
  ajout seul (déclencheur `traces_ajout_seul`). Elles restent.
- **Contradiction.** La liste PDF d'Al Zahrawi était fausse (Sadik,
  12 déc.) : 11 élèves de MP* avaient été posés à Abulcasis, 4 de MP1 à
  Al Zahrawi. Les deux listes du classeur `listeeleve2a.xlsx` (sans code
  d'inscription : rapprochées par nom et prénom, 88 sur 88 trouvés) les
  ont corrigés ; les 12 élèves d'ECS2, absents des deux feuilles, restent
  à Abulcasis.
- **Contradiction.** Pendant la recette des lots 6 et 7, de vraies
  demandes d'élèves étaient déjà en ligne : les captures du tutoriel se
  sont faites filtrées sur la classe *Recette*, pour qu'aucun élève réel
  n'y paraisse.
- **Chemin écarté.** La direction répondait à la place de l'enseignant
  (*Accepter*, *Décliner*). Retiré (Sadik, 12 déc.) : l'élève lisait
  *acceptée* une demande que le professeur n'avait pas vue. Les six
  acceptations déjà faites l'avaient toutes été par le professeur.
- **Contradiction.** Le classeur `listeeleve2a.xlsx` donnait les classes
  suivies, non les centres (Sadik, 12 déc.). L'affiliation vient du
  fichier du conseil du T1 (classe d'affiliation *MP\** ou *MPSI 1*,
  rapprochée par code d'inscription, 175 sur 175) : sept élèves de MP\*
  repassent à Abulcasis. Deux lettres déjà nées pour l'un d'eux portaient
  « CPGE Al Zahrawi » : le texte appartient à l'enseignant, il n'a pas été
  touché.
- **Question.** Les deux lettres nées « CPGE Al Zahrawi » pour H. ABDI ?
  Sadik (12 déc.) : les remplacer par des versions corrigées. Seul
  l'en-tête a changé, dans le même document chez chaque enseignant
  (`scripts/az/reco-abdi-etablissement.ts`) ; aucune n'était remise.

## 13 déc. 2026

- **Contradiction.** Le plan supposait la lettre enregistrée quand
  l'éditeur se ferme. OnlyOffice l'écrit quelques secondes *après*
  (journal nginx : *PutFile* à 10:05:33 pour un aperçu demandé à
  10:05:30 ; une remise dans la seconde même du *PutFile*, le 12 à
  17:51:53) : le PDF montrait la version d'avant, et Sadik devait le
  retélécharger. La conversion attend désormais la levée du verrou WOPI
  qu'OnlyOffice tient jusqu'à l'enregistrement (20 s au plus, puis refus).
- **Chemin écarté.** L'objet de l'avis d'un commentaire nommait l'élève
  de la demande, des deux côtés : l'élève y lisait son propre nom, et le
  premier jet ne le portait pas du tout pour l'enseignant. L'avis va à
  l'autre : il nomme qui écrit (recette du 13 déc.).

## 20 déc. 2026

- **Chemin écarté.** Faire tomber des tâches toute demande dont la date
  limite est passée : 18 des 40 demandes en cours n'en portent aucune, et
  le délai que Sadik dit dépassé n'est écrit nulle part. C'est la
  direction qui clôt.
- **Chemin écarté.** *Retirer* (la suppression, déjà offerte à la
  direction, une à une) : elle efface la demande et son fil, et l'élève
  ne voit plus ce qu'il avait demandé. *Clore* garde tout.
