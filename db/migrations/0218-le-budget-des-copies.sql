-- 0218 — Le budget des copies (chantier 0.99, lot 7 ; Sadik, 23 déc. 2026).
--
-- Les copies d'un devoir ne pèsent plus sur le quota d'une personne : le
-- dossier `Copies` d'une publication appartient au centre. Il reçoit un
-- budget à lui, pour toutes les corrections, que l'administrateur règle
-- dans la console (Plafonds). 20 Gio : une vingtaine de DS de cent copies,
-- à 7 Mo la copie corrigée.
--
-- Une copie corrigée garde son poids (`octets`) ; un scan, comme une copie
-- corrigée, garde le moment où son fichier a été supprimé (`supprime_le`) :
-- le scan une fois la copie acceptée — un seul fichier par copie —, et
-- tout le dossier quand l'administrateur supprime les copies d'un devoir.
-- La ligne reste : le relevé, ses notes et ses rectifications demeurent.
--
-- **Additive** : des colonnes vides, et un paramètre neuf. Elle passe avant
-- la bascule qui s'en sert.

INSERT INTO parametres (cle, valeur, modifie_par) VALUES
  ('quota_copies_octets', '21474836480', 'migration 0218')
ON CONFLICT (cle) DO NOTHING;

ALTER TABLE copies_corrigees
  ADD COLUMN IF NOT EXISTS octets integer,
  ADD COLUMN IF NOT EXISTS supprime_le timestamptz;
ALTER TABLE copies_deposees
  ADD COLUMN IF NOT EXISTS supprime_le timestamptz;
