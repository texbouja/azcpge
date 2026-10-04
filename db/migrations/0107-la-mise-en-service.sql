-- 0107 — La mise en service du centre (Sadik, 4 oct. 2026).
--
-- Le lancement officiel est le lundi 5 octobre 2026. Avant lui, les
-- professeurs n'avaient pas accès à la plateforme : ni *Mes tâches* ni les
-- rappels ne leur réclament ce qui précède. La démonstration n'y est pas
-- soumise.
--
-- **Additive**, passée avant la bascule qui la lit.

INSERT INTO parametres (cle, valeur, modifie_par)
VALUES ('mise_en_service', '2026-10-05', 'migration 0107')
ON CONFLICT (cle) DO NOTHING;
