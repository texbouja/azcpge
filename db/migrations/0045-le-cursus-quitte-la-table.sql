-- 0045 — Le cursus quitte la table (chantier 0.12, contraction).
--
-- La **contraction** de ce que 0044 avait étendu. `statut` porte désormais la
-- valeur pour les 194 inscriptions ; `statut_cursus` ne sert plus à rien.
--
-- **Vérifié avant de laisser tomber** : aucune requête ne la lit — les
-- occurrences restantes de `statutCursus` dans le code sont des noms de
-- propriété TypeScript qui aliasent la colonne neuve, et les `statut_cursus`
-- présents dans l'image en ligne sont des clés de traduction
-- (`champ_statut_cursus_aide`, `statut_cursus_premiere`), pas du SQL. Aucune
-- ligne n'a `statut` vide, donc rien à reprendre.
--
-- **Ce qu'on perd en la retirant** : le retour arrière vers une image
-- antérieure au 23 sept. 2026 cesserait de fonctionner, puisque celle-là
-- lisait bien la colonne. C'est le prix normal d'une contraction, et il se
-- paie une fois la bascule éprouvée — elle l'a été, sur poste et sur
-- téléphone.

ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_statut_cursus_valide;
ALTER TABLE inscriptions DROP COLUMN IF EXISTS statut_cursus;
