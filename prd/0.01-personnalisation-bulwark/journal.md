# 0.01 — personnalisation-bulwark : journal

Les entrées s'ajoutent datées ; rien ici de l'avancement (c'est `git log`).

## 2026-09-16

**Contradiction — le travail a précédé le plan.** Le lot 1 (math en
courrier) a été implémenté **avant** l'existence de ce chantier : les
commits ne peuvent normalement reposer que sur un dossier `prd/` préétabli.
Quand le doute a été levé, le plan du lot 1 était peuplé d'un numéro dont
nous avons convenu qu'il ne correspondait pas à la chronologie ni à la
nature du chantier. Corrigé en posant **ce** dossier, `0.01` — la
personnalisation du socle — avec le travail KaTeX rattaché comme lot 1
(étiqueté « fait, rattaché » dans le plan), et le nom retiré de la
numérotation chorologique erronée.

**Chemin écarté** — sérialiser le math comme HTML KaTeX figé dans le
message émis. Écarté : les polices/CSS de KaTeX ne voyagent pas (le rendu
casse chez les autres clients), et un HTML rendu est mort (ni reprise en
éditeur, ni agrandissement, ni correction). Le message porte le LaTeX
marqué ; le rendu se fait à l'affichage.

**Chemin écarté** — laisser l'extension exporter un aperçu côté serveur ou
dans l'iframe. L'iframe du viewer est sans scripts (sandbox, CSP
`default-src 'none'`) : KaTeX ne peut pas tourner là. Le rendu se fait côté
hôte, avant l'insertion dans la srcDoc.

**Chemin écarté** — `<link rel=stylesheet>` vers un CSS KaTeX servi par
nous pour l'iframe. La CSP `style-src 'unsafe-inline'` n'admet pas les
feuilles externes ; seule l'injection d'un `<style>` en ligne fonctionne —
`katex.min.css` importé en `?raw`, polices réécrites vers `/katex/fonts/`.

**Chemin écarté** — importer `katex/dist/katex.min.css` en `?raw`. Le champ
`exports` du paquet katex ne publie pas le sous-chemin `.css`, et Vite ne
rend pas `?raw` sur du CSS de façon fiable sous vitest (chaîne vide). Le CSS
est aujourd'hui épinglé dans `lib/katex-email-css.generated.ts`, produit par
`scripts/generate-katex-css.mjs` (à rejouer après une montée de katex).

Lot 1 (édition) clos : `Mathematics` dans l'éditeur, bouton `Σ` avec popover
LaTeX (inline/sur sa ligne), aperçu KaTeX live, édition au clic sur un nœud
existant. Clés de traduction posées dans les 27 locales.
## 2026-09-16 (lot 2)

**Chemin écarté** — charger Fira par `next/font/google`. Les woff2 existent
déjà, extraits dans `/opt/cpge/assets/polices/files/` ; les embarquer dans le
dépôt (`public/fonts/`) tient la règle « le socle n'emprunte rien au
réseau » et évite la dépendance au build. Source reprise des feuilles cpge
(familles exactes, `font-display: swap`, `unicode-range` latin/latin-ext),
URLs réécrites à la racine `/fonts/…`.

**Chemin écarté** — garder Geist (`next/font/google`) dans le layout. Le
socle ne chargeait Geist que pour poser `--font-geist-sans/mono`, variables
que **aucune** pile n'utilisait : le `font-family` du `body` était une pile
système. Fira embarque désormais la seule police du projet — l'import mort
disparaît avec la charge réseau qu'il supposait.

**Chemin écarté** — toucher aux piles de lecture (`email-content`,
`email-content pre/code`). Décision du plan : le lecteur affiche la police
de l'expéditeur, pas la nôtre. Éditeur (`.tiptap pre/code`) et `body` passent
sur Fira ; le rendu des reçus ne bouge pas.

## 2026-09-16 (clôture lot 1)

**Chemin écarté** — établir les délimiteurs LaTeX naturels à la frappe dans
l'éditeur. `@tiptap/extension-mathematics` n'a de règles de saisie que pour
`$$…$$` (inline) et `$$$…$$$` (bloc) ; `$…$`, `\(…\)`, `\[…\]` tapés restent
du texte brut, et `$$…$$` n'est pas le délimiteur qu'un rédacteur copie de
LaTeX. Des règles maison (`InputRule` par-dessus la configuration de
l'extension) étaient possibles, mais écartées : la voie de saisie est le
bouton `Σ` (insertion inline/sur sa ligne, aperçu live) ; l'utilisateur s'en
contente. Recette sous condition : les nœuds posés par `Σ` sont
l'implémentation de référence, pas les motifs de frappe.

**Question (en attente)** — le lecteur n'affiche pas le math d'un reçu
malgré `renderMathInEmailHtml` couvert par tests (délimiteurs `$…$`,
`$$…$$`, `\(…\)`, `\[…\]` convertis). Le transform est bien branché dans
`email-viewer.tsx` (srcDoc + CSS conditionnel). À quel contenu réel
(`effectiveEmailContent.html`, cas plain-text dans un `<pre>` sauté,
chemin de lecture hors viewer) correspondait le constat ? À reprendre quand
le thème se rouvre.
