-- **La nature des colles du trimestre** (0.04.14). La colonne « Colle » pend à
-- un événement de cette nature, que la plateforme pose seule : du socle
-- (`systeme`), hors de l'Agenda (`periode` faux, comme le conseil), sans
-- séance (`rien`). `periodes.type` la référence : sans elle, rien ne se pose.
INSERT INTO natures_du_temps (id, libelle, regle, periode, comportement, systeme)
VALUES ('colles_du_trimestre', 'colles du trimestre', false, false, 'rien', true)
ON CONFLICT (id) DO NOTHING;
