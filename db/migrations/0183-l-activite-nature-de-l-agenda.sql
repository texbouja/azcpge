-- 0183 — L'activité, nature de l'Agenda (chantier 0.20.10).
--
-- Un événement d'une activité du LMS — une épreuve de concentration, de
-- concours blanc — porte la nature du socle `activite`, et son activité par
-- `periodes_cohortes`. Elle pose des séances sans rien remplacer : la
-- période générique de la concentration interrompt déjà les cours. Elle ne
-- paraît pas dans la liste des natures : l'Agenda y propose les activités,
-- par leur nom.
--
-- **Ajoute** une nature : le code en ligne n'en voit rien.

INSERT INTO natures_du_temps (id, libelle, libelle_agenda, regle, periode, comportement, intervenant, systeme, rang, modifiee_par)
VALUES ('activite', 'Activité', NULL, false, false, 'pose', false, true, 125, NULL)
ON CONFLICT (id) DO NOTHING;
