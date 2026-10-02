# Journal — 0.27, scanner des documents

## 2 oct. 2026 — l'ouverture

**Question → réponse (Sadik)** : où ? Les publications, les planches de
colle, le cahier de textes. Pas le courrier : sa pièce jointe est à Bulwark,
qu'on laisse tranquille.

**Question → réponse (Sadik)** : le choix « appareil photo ou fichiers » de
*Joindre*, sur son téléphone, est-il propre à la marque ? Non : c'est le
navigateur, pour tout champ de fichier qui accepte des images (Android et
iPhone). *Scanner* s'y ajoute, il ne le remplace pas.

**Chemin écarté** : OpenCV.js et ce qui en dépend (jscanify,
react-perspective-cropper) — de 15 à 30 Mo pour détecter un rectangle ;
react-perspective-cropper n'est plus maintenu depuis janv. 2023. *WeScan*
est une bibliothèque iOS, sans pendant JavaScript.

**Chemin écarté** : le détecteur ML de scanic. Il se télécharge d'un CDN ;
rien ne part hors du socle tant que l'essai ne le réclame pas.

**Question → réponse (Sadik)** : le filtre *texte* par défaut ; cinq pages au
plus ; le PDF nommé « scan » et la date.

**Question → réponse (Sadik)** : la borne de pages se règle dans les
paramètres — *Paramètres › SIS › Centre*, avec le délai de justification.

**Contradiction** : la première recette pesait 120 Ko pour une page de
texte. Le JPEG est fait pour les photos ; une page en noir et blanc pèse six
fois moins en PNG (mesuré). La page de texte part en PNG.

**Contradiction** : `lireLaConfiguration` exigeait la nouvelle clé, et
l'aurait fait échouer — absences, emploi du temps, colles — entre le
déploiement et la migration. La borne vaut cinq tant que la clé manque.

## 3 oct. 2026

**Contradiction — la recette de Sadik : pas d'éditeur, pas de détection,
et un sursaut vers l'écran de connexion qui perd la capture.** Une seule
cause, et elle n'est pas du scanner : depuis 0.15, le garde de session lisait
encore, à chaque retour au premier plan (`visibilitychange`), le cookie de
session de Bulwark — qui n'existe plus. Il concluait à une session perdue et
renvoyait à la connexion, qui, voyant la session de Better Auth, renvoyait
aussitôt à la page. Entre-temps, l'écran était démonté : la photo revenait
de l'appareil photo vers un composant disparu. Corrigé : le garde lit la
session de Better Auth (`/api/identite/get-session`). Éprouvé en émulant
l'aller-retour à l'appareil photo (la page cachée, la photo posée, la page
rendue) : l'éditeur des coins s'ouvre, l'écran de connexion n'apparaît
jamais. Le défaut touchait tout retour au premier plan, scan ou non.

**Reste possible, à voir à la recette** : sous forte pression mémoire,
Android peut fermer l'onglet pendant que l'appareil photo natif est ouvert
— la page se recharge alors entière. Si la capture se perd encore, la voie
suivante est l'appareil photo dans la page (`getUserMedia`), que le plan
avait écartée pour la qualité du natif.
