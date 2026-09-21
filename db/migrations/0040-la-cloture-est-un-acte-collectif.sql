-- 0040 — La clôture est un acte collectif (chantier 0.04, lot 8, règles 17-18).
--
-- **Un bulletin se décide en conseil de classe**, pas par une décision
-- personnelle, quelle qu'elle soit. C'est une disposition légale, et c'est
-- elle qui commande la forme de cette étape — donc cette table.
--
-- **Chaque validation est nominative et datée** : c'est ce qui fait la valeur
-- du document produit ensuite. Elle n'est pas un drapeau qu'on lèverait sur
-- le conseil ; elle est une ligne, au nom de quelqu'un, à une heure.
--
-- **Et elle porte son poids au moment où elle est donnée.** Le coefficient de
-- la matière peut bouger après coup — le conseil édite son en-tête jusqu'à la
-- clôture. Recalculer une validation d'hier avec le barème d'aujourd'hui
-- reviendrait à faire dire à quelqu'un autre chose que ce qu'il a dit.

CREATE TABLE conseils_validations (
  id text PRIMARY KEY,

  conseil_id text NOT NULL REFERENCES conseils(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),

  -- Le poids porté au moment de valider — somme de ses charges dans ce
  -- conseil. Il vote **une fois, du cumul de ce qu'il porte** (règle 18).
  poids numeric(8, 2) NOT NULL,

  -- Vrai quand la voix est celle du superStaff qui préside. Nulle en voie
  -- ordinaire ; cinquante points sous mesure d'exception.
  preside boolean NOT NULL DEFAULT false,

  valide_le timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT conseils_validations_poids_positif CHECK (poids >= 0)
);

COMMENT ON TABLE conseils_validations IS
  'Qui a validé la clôture d''un conseil, quand, et pour quel poids. '
  'Nominative et datée : c''est ce qui fait la valeur du bulletin (règle 17).';

-- **Une voix par personne et par conseil.** Celui qui tient plusieurs charges
-- vote une fois, du cumul : deux lignes le feraient voter deux fois, et c'est
-- la matière qui pèse, pas la personne.
CREATE UNIQUE INDEX conseils_validations_unique ON conseils_validations (conseil_id, personne_id);
CREATE INDEX conseils_validations_personne ON conseils_validations (personne_id);

-- **Valider n'est pas tenir.** Tenir, c'est éditer les coefficients et les
-- décisions — la scolarité. Valider, c'est répondre de ce qui a été délibéré,
-- et cela revient à **tous les professeurs du conseil**, chacun depuis son
-- propre compte.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'conseils', 'valider', 'ecriture'),
  ('superStaff', 'conseils', 'valider', 'ecriture'),
  ('tutor',      'conseils', 'valider', 'ecriture'),

  -- **La mesure d'exception se déclenche par un superStaff** (règle 18) : la
  -- direction met son nom sur la décision et abaisse la barre des
  -- professeurs. Elle ne peut rien emporter seule.
  ('admin',      'conseils', 'excepter', 'ecriture'),
  ('superStaff', 'conseils', 'excepter', 'ecriture')
ON CONFLICT DO NOTHING;

INSERT INTO rbac_liens (lien, ecran, action, etendue) VALUES
  ('enseigne', 'conseils', 'valider', 'classe')
ON CONFLICT DO NOTHING;
