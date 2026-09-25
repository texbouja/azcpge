# 0.06 — les colles : journal

## 20 sept. 2026 — ouverture

Chantier ouvert sur draft de Sadik (en cours de rédaction). `plan.md` attend
la soumission du draft et l'échantillon de colloscope qu'il annonce.

Numéro : `0.06`, mineur suivant libre. FOUNDATIONS pose le colloscope comme
chantier à lui seul ; AGENTS pose « la colle n'est pas une séance » comme
exception du métier.

**Questions à Sadik (posées, sans réponse)**

1. *Les groupes de colle sont-ils les groupes de TP ?* `inscriptions.groupe_tp`
   existe (`G1`/`G2`). Un groupe de colle est typiquement de 3 élèves, donc un
   autre découpage — à confirmer avant de choisir entre réutiliser la colonne
   et poser une table.
2. *Les colleurs extérieurs à l'établissement ont-ils un compte ?* Ils
   évaluent, donc ils écrivent en base. Sans compte Stalwart, ni la garde
   d'écran (rôle) ni la portée (lien à la classe, 0.04 règle 21) ne savent les
   nommer. Trois voies : compte interne, rôle dédié sans boîte, ou saisie par
   un tiers.
3. *Un élève passe deux colles par semaine, en alternance* (maths/physique,
   français/anglais). L'alternance est-elle une donnée du colloscope importé,
   ou une règle que l'application doit tenir ?

**Contradiction anticipée — deux chantiers, un seul besoin de composition.**
0.04 lot 9 (bulletin) déclare l'outil de composition « à choisir, à éprouver
sur cette machine — rien ne l'y a encore été — et à épingler ». Le draft 0.06
propose Typst pour les handouts et les comptes rendus. C'est le même besoin :
le choix doit être unique et posé une fois, sinon deux chantiers installeront
deux chaînes. Son installation demande un geste `root` que l'agent ne fait
pas.

**Appuis déjà en place, à ne pas refaire** : l'envoi de courrier au nom de qui
agit (FOUNDATIONS décision 8, module courrier du socle) ; les pièces jointes
(module Files) ; les matières et les classes en table ; la portée déclarée
(0.04 lot 2).

**Référence** : `https://github.com/texbouja/azprose` (Tauri/Svelte, SQLite) —
porte la logique métier, pas le stockage des évaluations. À lire avant le
plan, pour les règles, pas pour le code.

## 23 sept. 2026 — les colles passent au LMS

**Question → réponse** (posée au plan 0.20, § 12). Sadik : les colles
deviennent un chantier LMS, « leur place naturelle ». Les évaluations sont
stockées en base et montées dans un écran spécifique du SIS. Le chantier se
rouvre dans la dizaine `0.2x` à son tour ; `0.06` garde son numéro (règle :
un numéro ne se redistribue jamais) et son draft sert de point de départ.

## 25 sept. 2026 — migré vers 0.22

Sadik : le chantier se poursuit dans `prd/0.22-les-colles/`, module dans le
LMS. Ce journal est clos ; ses questions y sont reprises.
