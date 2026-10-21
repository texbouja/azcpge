-- 0138 — Répondre dans un fil (chantier 0.23.1, lot 1).
--
-- Une réponse garde l'identifiant du message auquel elle répond, dans le même
-- fil ; rien du message cité n'est recopié dans son texte : le rappel se
-- compose à l'affichage. Un message ne s'efface jamais (il se masque) : la
-- référence ne pend pas.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE fils_messages ADD COLUMN IF NOT EXISTS reponse_a text REFERENCES fils_messages (id);
