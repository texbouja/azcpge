# 0.10.2 — Journal

## 28 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** Forgejo pour séparer dev et prod ? —
Forgejo fournit la moitié « construire et ranger » (dépôt, Actions,
registre), pas la séparation, qui tient aux deux machines et à la
promotion d'une même image. Le poste local ou un second VPS ? — Le poste :
ThinkPad P1 Gen 3, i7 10ᵉ génération, 32 Go, **CachyOS** (continue),
éteint seulement une fois les tâches finies. Numérotation : `0.10.2`,
suite de 0.10 et de 0.10.1 (lot 6), proposée ; sans objection de Sadik.

**Chemin écarté — l'hébergement Next.js spécialisé** (Vercel, Hostinger
mutualisé). Le socle n'est pas une application de fonctions à la demande :
son minuteur tourne dans le processus, ses réglages vivent sur disque, la
base SIS ne publie aucun port (il faudrait l'exposer), `typst` est dans
l'image, et les données des élèves partiraient chez un tiers hors du Maroc
(loi 09-08). Le socle séparé de Stalwart et de la base ajouterait de la
latence et des pièces. L'offre VPS de Hostinger n'est qu'un autre VPS.

**Chemin écarté — Forgejo seul, sur la machine de production** (plan de
0.10). Son runner construirait ici : plus de disque, rien de séparé.

**Chemin écarté (pour l'instant) — Kamal, GitLab CE, GitHub Actions.**
Kamal apporte son proxy (conflit avec nginx) et Ruby ; GitLab CE pèse
~4 Go de mémoire ; GitHub Actions sort de « tourne en local ».

**Question → réponse (Sadik).** Le poste passe à **Ubuntu 24.04 LTS**, la
version exacte du VPS.

**Chemin écarté — CachyOS.** Distribution d'utilisateur final, en mise à
jour continue, qui mise sur les versions les plus récentes : même ses noyaux
LTS ne tiennent pas une semaine à la mise à jour, et Docker encore moins
(Sadik). Et son `/bin/sh` est `bash`, là où la production a `dash` : un
script `sh` éprouvé au poste pouvait casser en production.

**Question → réponse (Sadik).** On commence par le poste local sous Ubuntu
24.04 LTS ; un VPS de développement chez Contabo pourra venir plus tard.
**Aucune des deux n'est urgente** : le développement continue sur le VPS de
production en attendant. Les points du plan § 7 attendent la reprise du
chantier.

**Question → réponse (Sadik).** Le chantier `0.10` (CI/CD Forgejo sur la
machine de production) est **effacé** : il n'est plus en phase avec les
objectifs. Son numéro ne se redistribue pas ; son contenu reste dans
l'historique git. Ce qu'il avait relevé et qui vaut encore : le paquet
`forgejo` 15.0.2 est posé sur le VPS (désactivé), et son runner apt (13.1.0)
n'était pas apparié — à reprendre si Forgejo vient un jour sur le poste.
