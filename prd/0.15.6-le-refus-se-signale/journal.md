# Journal — 0.15.6

## 14 oct. 2026

**Chemin écarté** : renvoyer à la connexion dès un `401` — certaines routes
en rendent hors de toute fin de session (`voir-comme/etat` quand on ne
regarde personne, un droit refusé) ; seul le serveur dit si la session
existe. **Chemin écarté** : faire lire les états par `apiFetch` lui-même —
importé en 128 endroits, il entraînerait les magasins partout ; un
évènement du navigateur suffit.
