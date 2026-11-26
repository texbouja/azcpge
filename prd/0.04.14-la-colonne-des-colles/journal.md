# 0.04.14 — journal

## 26 nov. 2026

**Contradiction — aucune moyenne de colles ne compte.** `devoirs.source =
'colles'` : zéro ligne. Le mécanisme existait (0.22, lot 9), personne ne l'a
emprunté.

**Question → réponse (Sadik) — trois arbitrages.** Coefficient 1 par défaut ;
une colonne par trimestre ; posée d'elle-même là où le colloscope a des
colles. Trois fois l'option recommandée.

**Chemin écarté — une colonne virtuelle, sans devoir.** Le gel arrête des
notes par `devoir_id` (clé étrangère) : une colonne sans devoir n'entrerait
pas dans le bulletin gelé. La colonne est un vrai devoir, sur une période
d'une nature hors de l'Agenda.

**Lot 1.** `poserLesColonnesDeColles` (appelée par `grillesDesMoyennes`, donc
par le relevé, la fiche et le conseil) pose, pour chaque trimestre commencé,
niveau et matière du colloscope, une période `colles_du_trimestre` (hors de
l'Agenda, absente de `NATURES_DE_PERIODE` pour ne pas entrer dans les
natures que la direction règle) et son devoir `source = 'colles'`,
coefficient 1. Identifiants déduits (`colles:<année>:T<n>:<niveau>:<matière>`) :
idempotent. Les calendriers filtrent leurs natures : l'événement n'y paraît
pas. Relevé, à blanc : 22 colonnes au T1 (MP, MPSI : 6 matières ; ECS1,
ECS2 : 5).

**Lot 2.** La case « notes des colles » de *Devoirs* est retirée ; la route
qui la posait demeure, sans écran.
