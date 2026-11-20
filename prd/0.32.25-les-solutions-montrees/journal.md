# Journal — 0.32.25

## 20 nov. 2026

**Chemin écarté — filtrer dans le navigateur.** Le rendu sait plier les
encadrés, mais filtrer côté client enverrait la solution au navigateur, ce
que la demande exclut. Le filtre passe donc sur le texte, dans la route.

**Contradiction — les copies figées.** Le plan visait « le md servi ». Or
les pièces d'une publication (0.32.4) sont lues par le navigateur
directement dans le compte `lms`, par le partage Stalwart. Elles ne passent
par aucune route du socle et restent hors de portée du filtre. La limite est
consignée dans le plan.
