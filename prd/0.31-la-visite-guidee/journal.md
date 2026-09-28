# 0.31 — Journal

## 28 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** Série 0.3\* : la documentation. 0.31
compléter la visite de l'interface (modale des raccourcis) en attendant de
poser le socle en 0.30 : parcourir les fonctions importantes du SIS et du
LMS, en s'adaptant aux écrans selon les rôles.

**Question → réponse (Sadik), le plan § 6.**
1. Au téléphone : une entrée **Visite** dans le menu du compte.
2. La touche `?` ouvre la modale des raccourcis **partout** — SIS, LMS,
   calendrier… —, pas seulement dans le courrier.
3. Le départ reste **celui de l'amont** : la bannière d'accueil propose,
   rien ne démarre sans clic.
4. Le tableau des étapes (§ 4) est pris **tel quel**, ajustable sur pièce.

## 28 sept. 2026 — la visite, vue par Sadik

**Question → réponse (Sadik).** « Il y a peut-être une raison pour que
Bulwark n'offre pas de visite sur mobile. La visite est lente, répond mal
aux contrôles et n'est pas facile à suivre. »

**Chemin écarté — la visite au téléphone** (réponse 1 du plan § 6). Barres
en tiroir, rail en bas : la bulle couvre ce qu'elle montre. L'entrée
*Visite* du menu du compte est de poste ; les étapes du SIS et du LMS aussi.

**Contradiction — la bulle précédait la page.** Mesuré, étape par étape, au
changement de titre : « Emploi du temps » paraît sur *Ma semaine*,
« Colloscope » sur l'emploi du temps, « Les écrans, par thème » sur le
courrier. Le moteur amont montre une étape dès que sa cible existe ; le
rail et la barre la portent déjà sur la page précédente. Une étape qui
nomme sa page attend désormais d'y être (dix secondes au plus).

**Contradiction — trois attentes mortes, de l'amont.** Mesuré après
correction : « Panneau de lecture » attendait cinq secondes un message à
ouvrir dans une boîte vide ; « Paramètres » visait une entrée du rail que
le socle n'a plus (les réglages sont dans le menu du compte) ; « Raccourcis
clavier » ramenait au courrier. La première passe aussitôt, dans le sens
de la marche ; la deuxième vise le menu du compte ; la troisième reste sur
la page.

**Contradiction — un spin sans fin après la connexion (Sadik).** Régression
du lot 1 : le fournisseur de la visite enveloppe aussi la page de
connexion, et y lisait la session SIS ; le 401 restait mémorisé par la
garde « une seule fois » du magasin, et après la connexion, sans
rechargement, le module attendait une session qui ne venait plus. Le
magasin oublie un 401 ou un échec ; la visite ne lit la session qu'une
fois connecté. Test de non-régression, en échec sans le correctif.
