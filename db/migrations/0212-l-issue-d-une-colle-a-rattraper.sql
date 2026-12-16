-- **L'issue d'une colle à rattraper** (0.22.24 ; Sadik, 16 déc. 2026 :
-- « Ajoute les mentions "rattrapée" et "abandonnée" »). Une colle tombée un
-- jour de vacances ou sous une période de l'Agenda restait à rattraper toute
-- l'année : rien ne la reliait au rattrapage, ni ne disait qu'on y renonçait.
--
-- Par créneau et par semaine, comme la reprogrammation. **Additive** : la
-- migration passe avant la bascule.
CREATE TABLE IF NOT EXISTS colles_issues (
  creneau_id text NOT NULL,
  semaine    date NOT NULL,
  issue      text NOT NULL CHECK (issue IN ('rattrapee', 'abandonnee')),
  par        text NOT NULL,
  le         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (creneau_id, semaine)
);
