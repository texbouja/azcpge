-- 0160 — Le colloscope rendu au staff (chantier 0.22.11).
--
-- Revient sur 0159 : l'avis d'un colloscope publié mène le colleur à
-- *Mes colles* du LMS, comme l'élève (Sadik, 30 oct.) ; l'écran
-- *Colloscope* n'apportait au professeur qu'une entrée de plus dans le SIS.
--
-- **Après la bascule** : le code qui ne mène plus au colloscope est en
-- ligne d'abord.

DELETE FROM rbac_ecrans WHERE role = 'tutor' AND ecran = 'colloscope';
