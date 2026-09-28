# 0.31 — La visite guidée

Première tâche de la série **0.3\*, la documentation**. Le socle de la
série (0.30) viendra ensuite ; ce chantier n'en attend rien.

**Écrit pour le modèle qui exécute.** Lire d'abord `AGENTS.md`, puis ce
plan, puis `journal.md`.

## 1. Ce qui existe (amont, Bulwark 1.9.2)

- **Le moteur** — `components/tour/` : une étape vise un élément
  `data-tour`, peut changer de page (`page`), cliquer avant de se montrer
  (`beforeAction`) ; la visite reprend où elle s'était arrêtée
  (`localStorage`). **Une cible absente est sautée après cinq secondes**
  d'attente.
- **L'accès** — la modale des raccourcis (« Faire une visite de
  l'interface ») : touche `?` *dans le courrier seulement*, icône clavier
  du rail *sur poste seulement* (le rail horizontal du téléphone ne la porte
  pas) ; la bannière d'accueil ; le menu du courrier (« revoir la visite »).
- **Le contenu** — le courrier seul : dix étapes (barre, rédiger,
  recherche, liste, lecture, mots-clés, calendrier, contacts, réglages,
  raccourcis), plus des étapes de démonstration.

## 2. Ce qui se montre

Après le courrier, la visite **parcourt le SIS puis le LMS**, fonction
importante par fonction importante, **selon ce que la personne peut
ouvrir** : un élève ne voit pas la saisie des notes, un professeur ne voit
pas les inscriptions, la direction voit *Groupes* et le colloscope en
édition. Rien n'est promis qui ne s'ouvre pas.

## 3. Comment

- **Une étape dit ce qu'elle exige** — un écran et une action du RBAC
  (`edt/consulter`, `saisie/ecrire`, `lms/publier`…), comme la barre du SIS.
  La liste se filtre **avant** de partir, avec la session SIS
  (`/api/sis/session`, `ecrans`) : plus d'attente de cinq secondes pour
  une porte fermée.
- **Les cibles** — `data-tour` posés sur le rail (SIS, LMS), les thèmes de
  la barre du SIS, les écrans clés, la barre du LMS, *Publier*.
- **Les pages** — `/sis/<segment>`, `/lms/…` ; les écrans ouvrent leur
  contenu avant que l'étape se montre.
- **Le téléphone** — la barre latérale y est un tiroir : une étape qui
  vise la barre se remplace par l'écran lui-même ; aucune étape ne vise ce
  qui n'est pas à l'écran.
- **Les textes** — fr et en, **une phrase**, qui dit ce que fait l'écran.
  La visite est demandée : elle explique, mais sans style narratif
  (`AGENTS.md`, « l'écran ne commente pas »).

## 4. Les étapes, par rôle (à valider)

| module | élève | professeur | direction |
| --- | --- | --- | --- |
| courrier | les dix étapes amont | idem | idem |
| SIS | rail ; *Ma fiche* ; emploi du temps ; agenda ; absences ; notes, appréciations, bulletin | rail ; *Mes classes* ; *Ma semaine* ; emploi du temps ; appel ; saisie des notes ; appréciations ; colloscope | rail ; inscriptions (élèves, candidats, import) ; *Groupes* ; emploi du temps et agenda (publier) ; colloscope (édition) ; absences ; moyennes ; conseils |
| LMS | rail ; ses matières ; le fil et ses catégories ; *Activités* | rail ; *Mes cours* ; *Publier* ; espaces communs ; *Activités* (Actives, Archives) ; *Partagés avec moi* | rail ; les classes et leurs matières ; *Activités* ; *Administration* (catégories) |
| fin | raccourcis | idem | idem |

Chaque ligne est filtrée par les droits réels : un professeur sans
colloscope n'y passe pas.

## 5. Ce qu'on ne fait pas

- Pas de documentation écrite (c'est 0.30 et la suite).
- Pas de nouvelle mécanique de visite : on étend le moteur amont.
- Les étapes de démonstration amont restent telles quelles.

## 6. À trancher (journal)

1. L'accès au téléphone, qui n'a ni `?` ni icône clavier.
2. L'accès depuis le SIS et le LMS : `?` n'y ouvre rien aujourd'hui.
3. Le départ d'office (bannière d'accueil) : gardé ?
4. Les étapes du tableau § 4.
