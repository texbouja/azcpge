-- 0036 — La séance hérite la matière de sa période (chantier 0.04, lot 4.3).
--
-- **Une séance de devoir sans matière est muette.** La feuille d'appel la
-- nomme — « MP2 — Mathématiques » —, et l'emploi du temps aussi. Sans elle,
-- le surveillant lit « MP2 — — » et doit deviner quelle épreuve il surveille.
--
-- L'intégration ne faisait pas descendre la matière : la période la porte
-- depuis 0026, la séance ne la recevait pas. Le code le fait désormais
-- (`poserLesSeances`) ; cette migration rattrape ce qui est déjà posé.
--
-- **Elle ne touche que ce qui est vide**, et seulement quand la période sait
-- quoi donner : une séance détachée de sa période garde ce qu'elle a, et une
-- période sans matière n'en invente pas.

UPDATE seances s
   SET matiere_id = p.matiere_id
  FROM periodes p
 WHERE s.periode_id = p.id
   AND s.matiere_id IS NULL
   AND p.matiere_id IS NOT NULL;
