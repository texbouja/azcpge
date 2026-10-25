# 0.11.1 — Journal

## 25 oct. 2026

**Question → réponse (Sadik).** La demande, citée au plan. **Question** posée : § 3, remplacer l'adresse plutôt que d'y ajouter.

**Contradiction — la documentation de Next et l'amont.** `useDeepLinkUrl` (Bulwark) passe `window.history.state` à `replaceState` ; Next 16 ignore alors l'écriture (état porteur de `__NA`) et `useSearchParams` ne la voit pas. Le hook passe `null`, comme la documentation de Next : il recopie son état et resynchronise.

**Contradiction — le routeur des tests.** Le mock global de `next/navigation` (`vitest.setup.ts`) n'avait pas `useSearchParams`, et un mock sans abonnement ne redessinait pas l'écran après une écriture ; l'adresse fuyait aussi d'un test à l'autre. Mock abonné à `replaceState` (`useSyncExternalStore`), adresse remise à `/` après chaque test, garde pour les tests Node.

**Contradiction — `scripts/az` est dans le typecheck.** Deux scripts de la session (complétion du colloscope, des simulations) y laissaient des erreurs de type, qui auraient bloqué la bascule ; corrigées dans le dépôt de `scripts/az`.

**Recette.** En ligne, au téléphone, sous le compte de recette : Colloscope (MP2, *Par élève*, semaine du 26/10, « douzi »), Absences (*Ce mois*, « ab »), Emploi du temps (mois, novembre), Articles du Mur (un filtre d'étiquette) — partir vers *Mes classes*, revenir par *Précédent* : tout est rendu ; aussi après *Suivant* et un rechargement. Aucun pas d'historique ajouté par les choix. Mot de passe et sessions détruits, captures effacées.
