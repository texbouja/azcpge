-- 0185 — Les rapports de colle du professeur (chantier 0.04.10, lot 4).
--
-- Sadik, 17 nov. 2026 : « le prof d'une classe voit l'écran *Rapports de
-- colle* de sa (ses) matière(s) dans sa (ses) classe(s), y compris les
-- siens. Un colleur sans classe ne le voit pas. » Le rôle `tutor` reçoit
-- l'écran ; ce qu'il y lit se borne à ses affectations
-- (`lib/sis/rapports-portee.ts`), et la session le retire à qui n'en a pas.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'rapports_colles', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
