-- 0220 — La fourchette des copies (chantier 0.99, lot 13 ; Sadik, 27 déc. 2026).
--
-- Le relevé d'un devoir montre toutes ses copies, tous correcteurs
-- confondus, et leur note harmonisée sur 20, comme la saisie des notes du
-- SIS. La fourchette d'arrivée (note minimale, note maximale) est celle du
-- devoir, commune à ses correcteurs : une ligne par publication.
--
-- **Additive** : une table neuve. Elle passe avant la bascule qui s'en sert.

CREATE TABLE IF NOT EXISTS fourchettes_des_copies (
  publication_id text PRIMARY KEY REFERENCES lms_publications(id) ON DELETE CASCADE,
  note_min_20 numeric(4, 2),
  note_max_20 numeric(4, 2),
  modifiee_par text REFERENCES personnes(id),
  modifiee_le timestamptz NOT NULL DEFAULT now()
);
