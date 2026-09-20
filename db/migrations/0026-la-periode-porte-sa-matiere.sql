-- 0026 — La période porte sa matière (chantier 0.04, arbitrage Sadik du
-- 20 sept.).
--
-- **La matière est connue dès la programmation.** Le planning du centre la
-- donne semaine par semaine, bien avant qu'on sache sur quoi portera le sujet
-- ou ce que le DS pèsera. Elle n'avait pourtant aucune colonne où aller : le
-- script d'import l'a mise dans le **libellé**, faute de mieux, et les 49 DS de
-- l'année sont restés sans matière lisible. C'est cette colonne-là qui
-- manquait.
--
-- **Une seule source.** Elle quitte `devoirs` du même mouvement : la matière
-- d'un devoir **est** celle de son événement, et la tenir aux deux endroits
-- les ferait diverger — l'un des deux se mettrait à ranger des notes dans la
-- mauvaise colonne de bulletin sans que rien ne le signale.
--
-- **Ce que le coefficient devient** : il reste sur `devoirs`, parce que lui ne
-- se décide pas à l'agenda mais dans l'écran des devoirs, avec le reste de ce
-- qui juge.
--
-- **Première des deux passes** : la colonne naît et se remplit, l'ancienne
-- cesse d'être obligatoire. Elle disparaît une fois le code déployé sans elle.

ALTER TABLE periodes ADD COLUMN matiere_id text REFERENCES matieres(id);

COMMENT ON COLUMN periodes.matiere_id IS
  'La matière de l''événement, quand il en vise une — un DS. Vide pour ce qui '
  'n''en porte pas : des vacances, un conseil, un concours blanc qui couvre '
  'plusieurs matières.';

CREATE INDEX periodes_matiere ON periodes (matiere_id);

-- Ce que la reprise du 20 sept. avait posé sur `devoirs` remonte à sa place.
UPDATE periodes p
   SET matiere_id = d.matiere_id
  FROM devoirs d
 WHERE d.periode_id = p.id AND p.matiere_id IS NULL;

ALTER TABLE devoirs ALTER COLUMN matiere_id DROP NOT NULL;

COMMENT ON COLUMN devoirs.matiere_id IS
  'En sursis : la matière vit sur la période depuis 0026. La colonne part à la '
  'migration suivante, une fois le code déployé sans elle.';
