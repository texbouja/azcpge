-- 0008 — « CAT » plutôt que « Arabe ».
--
-- Correction de Sadik, 19 sept. : la matière est « Culture arabe et
-- traduction », **pas seulement l'arabe** — l'abréger en « Arabe » en perdait
-- la moitié. `CAT` reprend les initiales, comme `HGG` et `SI`.
--
-- Écrite en migration plutôt qu'en `UPDATE` de passage : le seed des noms
-- courts vit dans `0007`, et une base reconstruite depuis les migrations doit
-- retrouver le même nom.

UPDATE matieres SET nom_court = 'CAT' WHERE id = 'culture_arabe_et_traduction';
