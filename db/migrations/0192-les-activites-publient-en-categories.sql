-- **Les activités publient dans les catégories de Mes cours** (chantier
-- 0.68.4, Sadik, 19 nov. 2026) : la nature d'une activité et la catégorie
-- d'une publication sont deux choses. Les publications rangées dans la
-- catégorie de leur nature (règle de 0.20.3, levée) rejoignent une catégorie
-- de Mes cours. Les catégories de nature restent ; plus rien ne les prend.
-- Données seules ; leurs dossiers dans Files gardent leur nom.
UPDATE lms_publications SET categorie_id = 'ds' WHERE categorie_id = 'nature-ds';
UPDATE lms_publications SET categorie_id = 'exercices' WHERE categorie_id = 'nature-renforcement';
UPDATE lms_publications SET categorie_id = 'synthese' WHERE categorie_id = 'nature-concentration';
