# 0.24 — L'heure du centre

## 1. L'urgence

Le Maroc est revenu à GMT le 20 septembre 2026 (tzdata 2026c, déjà
rencontré en 0.04.2). **Le serveur le sait** — Node et le conteneur portent
2026c. **Les navigateurs, pas encore** : Chromium 147 place Casablanca à
UTC+1. **Stalwart v0.16.19 non plus.** Tout ce qu'un navigateur convertit
d'un instant en heure de Casablanca a donc une heure d'avance, et le
calendrier montre les séances une heure trop tard (Sadik, 30 sept.).

Mesuré sur un compte jetable (journal) : un événement de 8 h

| forme | `utcStart` rendu par Stalwart | juste |
| --- | --- | --- |
| flottant (`timeZone: null`) — les séances du SIS | 08:00Z | oui |
| `Africa/Casablanca` — ce que le calendrier crée | 07:00Z | non : 08:00Z |

## 2. Le principe

**Ce qui s'affiche à l'heure murale ne passe par aucune conversion.** Une
heure murale n'appartient à aucun fuseau (AGENTS.md, « Heures ») : elle
s'écrit et se lit telle quelle, sans la base de fuseaux de personne. Un
instant, lui, se convertit **au serveur**, qui détient le fuseau du centre
et une base à jour, et arrive à l'écran déjà en heure murale.

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — les séances au calendrier | un événement flottant s'affiche à son `start`, sa fin à `start + duration` : 8 h est 8 h, quel que soit le navigateur. `getEventStartDate`, `getEventEndDate` |
| 2 — les dates du LMS | la publication, le cours, la classe : l'heure murale calculée au serveur (`heureMuraleDuCentre`) ; `instantAffiche` et `jourAffiche`, qui empruntaient la base du navigateur, disparaissent |
| 3 — recette | une séance à 8 h dans un navigateur à la base périmée (Chromium 147, fuseau Casablanca) : 8 h au calendrier ; une publication et un commentaire de la même minute : la même heure |

## 4. Ce qui reste hors de ce chantier, et pourquoi

- **Un événement créé au calendrier** porte `Africa/Casablanca`, que
  Stalwart convertit d'une heure de trop. Le créer flottant le guérirait,
  mais change le sens d'une invitation envoyée hors du centre : **décision
  de Sadik**, à prendre à part. Sinon, une version de Stalwart à tzdata 2026c.
- **Les heures du courrier et des fichiers** du socle amont sont des
  instants, affichés par le navigateur : elles guérissent avec la mise à
  jour des navigateurs. Les corriger ici voudrait embarquer une base de
  fuseaux dans l'application.

## 5. Recette (30 sept., 21 h 08 à Casablanca)

Navigateur réglé sur `Africa/Casablanca` avec la base de Chromium 147, qui
s'y croit à 22 h 08 ; iPhone 13 et poste ; comptes jetables détruits.

| | téléphone | poste |
| --- | --- | --- |
| séance flottante de 8 h à 9 h 30, vue *Jour* | 08:00 – 09:30 | 08:00 – 09:30 |
| publication et commentaire de la même minute | 21:08 · 21:08 | 21:08 · 21:08 |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« vérifier au téléphone, semaine du 2 nov. ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
