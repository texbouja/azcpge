-- 0102 — Les plafonds de Stalwart (chantier 0.10.4, lot 1).
--
-- Le garde-fou contre le disque plein, courrier compris : 500 Mo par élève,
-- 1 Go par enseignant — professeur ou colleur (Sadik, 3 oct.). Posé à la
-- main sur 231 comptes le 3 oct. (0.40) ; désormais à l'inscription, et
-- chaque nuit pour ce qui manquerait. Le staff n'en a pas.
--
-- **Additive.**

INSERT INTO parametres (cle, valeur, modifie_par) VALUES
  ('plafond_stalwart_eleve_octets', '524288000', 'migration 0102'),
  ('plafond_stalwart_enseignant_octets', '1073741824', 'migration 0102')
ON CONFLICT (cle) DO NOTHING;
