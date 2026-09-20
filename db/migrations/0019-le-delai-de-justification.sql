-- 0019 — Le délai de justification entre dans la configuration du centre.
--
-- **Le règlement dit quarante-huit heures** : passé ce délai, une absence est
-- comptabilisée comme non justifiée et quitte la pile des justifications.
--
-- Ce n'est pas une constante du logiciel. Le centre peut en décider autrement
-- l'an prochain, un autre centre dira autre chose — la valeur se règle donc à
-- l'écran, dans la section SIS des Paramètres qu'ouvre ce chantier.
--
-- Elle rejoint `fuseau`, posé au 0.02 avec la même intention : ce que le code
-- ne doit pas deviner vit dans `parametres`.
--
-- **Le dépassement ne s'écrit nulle part.** Une absence reste `constatee` ;
-- « non justifiée » est le verdict d'un calcul (fin de séance + délai vs
-- maintenant). Une bascule en base aurait demandé une tâche périodique, qui
-- échoue un dimanche sans témoin.

INSERT INTO parametres (cle, valeur, modifie_par)
VALUES ('delai_justification_heures', '48', 'migration 0019')
ON CONFLICT (cle) DO NOTHING;

-- Les paramètres se règlent depuis l'écran, donc ils sont un écran — et un
-- écran se garde comme les autres. La direction pédagogique en décide ;
-- le règlement du centre n'est pas une préférence d'affichage.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'parametres', 'consulter', 'ecriture'),
  ('admin',      'parametres', 'ecrire',    'ecriture'),
  ('superStaff', 'parametres', 'consulter', 'lecture'),
  ('superStaff', 'parametres', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
