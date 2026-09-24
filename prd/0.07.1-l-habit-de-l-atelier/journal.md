# Journal — 0.07.1, l'habit de l'atelier

## 24 sept. 2026 — ouverture

**Contradiction (draft).** « Faisable par config » : les variables
`OVERLEAF_*` couvrent logo d'en-tête, titre, pieds, `login_support_text` —
aucune couleur, aucune mise en page (`server-ce/config/settings.js` l. 320–360).
Voie retenue : montages en lecture seule dans le conteneur, image intacte.

**Relevé (couleurs).** Deux palettes en variables : `--green-10…70` /
`--red-…` et `--ds-color-green-50…950` / `--ds-color-red-…`. Restent des
littéraux compilés (`#098842` ×53, `#b83a33` ×24), des triplets
`--bs-*-rgb` et des `%23…` dans les SVG en data-URI. D'où la génération
depuis les CSS de l'image (postcss), plutôt qu'une liste à la main.

**Relevé (injection).** Le nginx du conteneur sert `/stylesheets` et `/img`
depuis `public/` sur disque. Seul gabarit inclus dans le `<head>` de toutes les
pages : `_google_analytics.pug` (`layout-base.pug`, sauf `suppressAnalytics` :
`socket_diagnostics`, `compromised_password`). Remplacé par le lien de la
feuille du centre.

**Chemin écarté — `sub_filter` dans le nginx de l'hôte.** Injecterait la
feuille sans toucher aux gabarits, mais exige `root` pour chaque retouche.

**Chemin écarté — reconstruire l'image avec d'autres variables Sass.**
Build de l'ordre de l'heure, et dette à chaque montée du fork.

## 24 sept. 2026 — lots 1 et 2

**Chemin écarté — transposer en HSL (teinte + saturation relative).** Les
rouges pâles d'Overleaf sont plus saturés que leur base : le rapport, reporté
sur le teal, passait 100 % (`red-20` → `#8ffffd`, fluo). Retenu : mêler
l'accent de blanc (plus clair que la base) ou de noir (plus sombre), dans la
proportion de l'écart de clarté HSL entre la nuance et sa base.

**Contradiction (outil).** `tete.pug` portait `__VERSION__` dans un
commentaire ; `String.replace` n'a remplacé que celui-là, le lien est sorti en
`?v=__VERSION__`. `replaceAll`, et le commentaire ne nomme plus le jeton.

**Relevé.** Premier `up -d` : la sonde a répondu 200 sur l'**ancien**
conteneur, d'où un faux 404 des fichiers montés. Attendre le conteneur
recréé. Montages posés après les fichiers : sinon Docker crée des dossiers
vides à la place des gabarits.

**Épreuve (jetable).** `jetable.habillage@mpstar.ma` créé dans le conteneur
(`registerNewUser`), sans passer par l'outil de comptes. Connexion refusée →
message teal ; connexion → liste des projets ; projet d'exemple → éditeur :
« Recompiler », « Partager », bascule Code, fichier choisi en bordeaux.
`delete-user.mjs` → 33 comptes, 2 projets, aucun jetable.

**Relevé (hors périmètre).** Restent verts : le logo Overleaf de l'éditeur
et l'illustration « Créer un nouveau projet », des images, pas du CSS.
Bandeau d'administration en base (`systemmessages`) : « Bienvenu dans le
serveur Overleaf de la plateforme mpstra.ma » — deux coquilles, donnée de
Sadik, non touchée.

## 24 sept. 2026 — les polices (Sadik : « fira sans, fira code sur overleaf »)

**Relevé.** Interface : `--font-sans`, `--bs-font-sans-serif`,
`--ds-font-family-sans` (Noto Sans, Inter) ; code : `--bs-font-monospace`
(DM Mono). Rhabillés par l'outil comme les couleurs ; `@font-face` repris de
`app/fonts.css` du socle, adresses sous `/stylesheets/mpstar/fonts`.

**Contradiction.** L'éditeur (CodeMirror) prend `--source-font-family` d'un
réglage utilisateur. `frontend/js/shared/utils/styles.ts` laissait croire au
défaut `monaco` ; mesuré : `"Lucida Console", "Source Code Pro", monospace`.
Fira Code est donc redéclarée sous `Lucida Console`, `Source Code Pro` et
`Monaco` (une police web l'emporte sur la police système du même nom).
OpenDyslexic, choix d'accessibilité, intact.

**Chemin écarté — forcer `--source-font-family` en `!important`.** Retirerait
OpenDyslexic à qui en a besoin.

**Épreuve (jetable, supprimé ensuite).** `body` et menus : Fira Sans 400/500/700
chargées ; éditeur : face « Lucida Console 300 700 » chargée (l'alias, axe
variable de Fira Code), Source Code Pro plus téléchargée. Recompte : 33
comptes, 2 projets.

## 24 sept. 2026 — le nom (Sadik : « forge latex »)

**Question — réponse (Sadik).** « Atelier » ne dit pas le rôle de
`tex.mpstar.ma` : c'est la forge des documents pédagogiques de la
plateforme. Nom affiché : **Forge LaTeX** (`OVERLEAF_APP_NAME`,
`OVERLEAF_NAV_TITLE` dans le coffre, `h1` de `login.pug`).

**Contradiction (vocabulaire).** « La forge » désigne déjà, dans
`FOUNDATIONS.md`, le dépôt `texbouja/azcpge`. Renommer aussi l'intérieur
(conteneur `atelier`, `/opt/atelier`, `scripts/atelier-*.mjs`,
le coffre) ferait deux « forges » dans les documents du
projet : l'intérieur garde « atelier ». Seul l'écran dit « Forge LaTeX ».

**Relevé.** Titre d'onglet : « Identifiant - … » (`title='login'`, traduit).
`_metadata.pug` préfère `metadata.title` : posé à « Connexion » dans
`login.pug`. Nom pris au démarrage : `up -d` (recréation), un `restart` ne
relit pas `env_file`.

## 24 sept. 2026 — lot 3, les polices

**Contradiction (source / image).** `frontend/js/shared/utils/styles.ts` et
`theme.ts` donnent `monaco` pour défaut de l'éditeur ; dans l'atelier, un
compte neuf reçoit `lucida` (`.cm-content` calculé : « Lucida Console, Source
Code Pro, monospace »). Un seul alias « Monaco » ne changeait rien. Retenu :
Fira Code déclarée sous `Lucida Console`, `Source Code Pro` et `Monaco` ;
OpenDyslexic reste disponible.

**Épreuve (jetable, `document.fonts`).** Chargées : Fira Sans 400/500/700,
« Lucida Console 300 700 » (le Fira Code variable, sous l'alias) ; Source
Code Pro et Noto Sans ne sont plus téléchargées. Jetable détruit : 33 comptes,
2 projets.
