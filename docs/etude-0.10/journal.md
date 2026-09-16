# Journal — chantier 1.00 · Image custom Bulwark

## 2026-09-16

**Chemin écarté — la voie plugin officielle de Bulwark.** Les plugins
enrichissent les modules existants (`hooks`, slots, liste `api.*` fermée), ils
ne posent pas de nouveau module à part entière. L'intégration de `sis` et
`lms` est de l'ordre du socle — c'est réécrire Bulwark selon notre cahier
des charges, non le greffer. Décision de Sadik, inscrite au plan (§1 et ligne 1
de la vérification).

**Contradiction — le point d'entrée unique contre les fondations.** La
décision de Sadik (un seul hôte `mpstar.ma`, page d'accueil avec menu de
connexion, plus de sous-domaines `sis.`/`lms.`, identification écrite chez
nous) contredit deux articles de `FOUNDATIONS.md` : le §02 dessinait un passage
transparent entre les sous-domaines par le courtier, le §06 donne l'identité au
courtier. Le chantier ne touche pas à `FOUNDATIONS.md` (confinement) ; la
relecture de ces articles sortira de ce dossier, après les mesures du plan.

**Contradiction — tranchée.** `FOUNDATIONS.md` n'a plus autorité : il décrivait
l'ancien projet. Le présent est dans ce dossier — l'hôte unique, l'identité de
notre main, et le temps déposé dans Stalwart. **Le temps change de maison** :
le SIS (emploi du temps, agenda) devient un créateur d'événements au même titre
que le calendrier de Bulwark — formes spécialisées d'un créateur de calendrier,
événements partagés par nature. Stalwart devient la source de vérité sur le
temps ; la base du SIS reste le dépôt du non-temporel et peut puiser par script
les mesures de temps (la date d'un devoir, par exemple). Le potentiel natif de
Stalwart de ce côté reste à explorer à fond.
## 2026-09-16 (suite)

**Chemin écarté — dev.mpstar.ma.** L'idée de libérer le sous-domaine de dev
et d'éteindre le serveur de dev du projet actuel est écartée avant même
d'être mesurée : Sadik a créé **`az.mpstar.ma`**, et l'investigation du
routage de dev a été abandonnée de son propre fait. Le projet actuel et sa
prod ne sont pas touchés.

**Décision — le fork se nomme `azcpge`.** Copie de travail créée à
`/opt/azcpge` (origin sur le dépôt canonique `bulwarkmail/webmail`), branche
de travail à ouvrir ; le socle s'exposera sur `az.mpstar.ma`, en parallèle du
projet en cours.

**Décision — la licence du fork.** `azcpge` garde la licence du projet
original : AGPL-3.0 (GPL-compatible), lignée MIT conservée dans `NOTICE`. Choix
assumé d'open source — tout ce qui circule (azcpge, sis, lms) porte
AGPL-3.0.

**Chemin futur — retrait du dossier chantier.** Ce dossier n'a plus sa place
dans `/opt/cpge` : son plan est devenu `FOUNDATIONS.md` de `/opt/azcpge`, et
l'étude du temps y regagne (`prd/0.10-image-custom-bulwark/` de l'ancien
dépôt). Avant de le retirer : le dossier n'a **jamais été commité** dans cpge —
l'étude (`plan.md`, `faisabilite.md`, `journal.md`, `draft.md`) doit d'abord
être archivée dans azcpge (au commit d'installation, sous `docs/etude-0.10/`).
Puis retrait de cpge, et remplacement des citations captées dans
`/opt/azcpge/FOUNDATIONS.md` et `/opt/azcpge/prd/README.md`.
