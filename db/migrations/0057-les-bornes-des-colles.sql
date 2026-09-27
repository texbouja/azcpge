-- 0057 — Les bornes des colles, par niveau (chantier 0.22, lot 3.1).
--
-- **Sadik, 27 sept.** : les colles commencent quelques semaines après les
-- cours et s'arrêtent avant eux, différemment en MP et en MPSI. Le staff
-- pose, par niveau, le premier jour de la première semaine et le dernier
-- jour de la dernière ; les périodes de colle s'en calculent (vacances et
-- concentrations retirées) et se publient dans l'Agenda, nature
-- `colloscope`. Publiées, **les périodes font foi** : ces bornes ne servent
-- plus qu'à les recalculer.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colloscopes_bornes (
  annee text NOT NULL,
  -- `classes.niveau` : MP, MPSI.
  niveau text NOT NULL,
  debut_le date NOT NULL,
  fin_le date NOT NULL,
  modifie_le timestamptz NOT NULL DEFAULT now(),
  modifie_par text NOT NULL,
  PRIMARY KEY (annee, niveau),
  CONSTRAINT colloscopes_bornes_ordre CHECK (fin_le >= debut_le)
);
