# Journal — 0.42.1, le socle sert le LMS

## 8 nov. 2026 — l'ouverture

**Question (Sadik)** : « Tout cela me semble trop délicat à maintenir […]
Prospection : si on devait refaire toute l'architecture, Supabase
offrirait-il mieux ? Le socle migre vers Supabase et Stalwart/Bulwark en
deviennent des clients. Toute la plateforme reste sur une base Next.js. »
Puis : « crée un chantier avec ces dernières recommandations. Le chantier ne
sera pas exécuté avant de le discuter. »

**Relevé** : Supabase Auth est fournisseur OAuth 2.1 / OIDC depuis le
4 déc. 2025, en bêta publique, disponible en auto-hébergement (sa page de
fonction).

**Question — réponse** (Sadik, 8 nov.) : les décisions de l'Éditeur
(0.32.24), qui tranchent les questions 3 et 4 du plan.

**Gelé** (Sadik, 8 nov.) : « 0.42.1 ne sera pas lancé dans l'immédiat ».
Les originaux de 0.42, un temps confiés ici, ont été rangés par 0.42.

**Contradiction — le premier jet prenait la tâche à la légère** (Sadik,
8 nov. : « le plan 0.42.1 prend trop à la légère la tâche qui est la
sienne. Au final il est une déconstruction de 0.42 […] En outre LMS est
bien plus imbriqué avec Stalwart/Bulwark que ne l'est le Mur »). Le plan
est réécrit : l'imbrication relevée dans le code (7 écrans qui lisent dans
le navigateur, 36 modules, 16 écrivains de partages, 11 colonnes), ce que
0.42 a posé et ce qui en serait défait, les risques, une voie C —
consolider 0.42 — ; aucune voie recommandée avant un audit.
