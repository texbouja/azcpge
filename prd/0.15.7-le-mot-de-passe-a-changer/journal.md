# Journal — 0.15.7, le mot de passe à changer

## 29 oct. 2026

**Question → réponse (Sadik)** : « Crée un compte de la Direction avec le
nom 'Sami Rais' et le compte sami@mpstar.ma. Active le compte avec un mot
de passe assez solide. Dépose les détails du compte dans /opt/secrets, je
les communiquerai à la personne qui l'utilisera. Crée aussi un script
spécial pour que dès sa première connexion, il soit immédiatement
redirigé vers la fenêtre de création de mot de passe. (La personne en
question ne veut pas fournir un compte de secours.) »

**Contradiction — au téléphone, `/settings/security` menait à la liste.**
Premier essai de la conduite : l'écran des réglages ouvrait sa liste au
téléphone (`mobileShowContent` à `false`) et réécrivait l'adresse en
`/settings` ; la conduite y voyait un autre écran et pouvait relancer la
redirection sans fin. Un lien vers un onglet en ouvre désormais le
contenu, et la conduite laisse en paix qui est dans les réglages.

**Chemin écarté — éprouver la levée sur le compte de Sami Rais.** Changer
son mot de passe l'aurait rendu inconnu de Sadik. La levée s'est éprouvée
sur `recette.scolarite@` (marqué, mené à Sécurité, mot de passe changé,
marque levée, Mur ouvert), puis défaite. Chez Sami Rais : la conduite
éprouvée au téléphone et au bureau, les sessions d'essai effacées ; le mot
de passe initial et la marque restent.
