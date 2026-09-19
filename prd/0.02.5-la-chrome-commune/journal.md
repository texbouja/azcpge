# 0.02.5 — journal

**Contradiction — le SIS tenait son propre état de tiroir.** `sis-app.tsx`
gardait `panneauOuvert` en état local pendant que `MobileHeader` lit
`useUIStore().sidebarOpen`. Adopter la barre sans adopter l'état aurait donné
un sandwich qui ouvre un tiroir et un tiroir qui ne s'ouvre pas. Le SIS prend
désormais l'état du courrier ; le panneau porte un `id` pour que
l'`aria-controls` du bouton dise ce qu'il commande.

**Vérifié avant de déporter — les Paramètres ne deviennent inatteignables
nulle part.** `AccountSwitcher` est monté dans trois endroits :
`MobileHeader` (téléphone), `navigation-rail` en `variant="rail"` (bureau) et
`sidebar`. Les retirer du rail sans cela aurait coûté les Paramètres au
bureau, où la barre du haut rend `null` (`useIsDesktop`).

**Décision — retirés des deux rails, pas seulement de celui du téléphone.**
La raison donnée par Sadik est la place sur smartphone, mais les laisser au
bureau aurait fait deux emplacements selon l'écran. Un réglage qu'on cherche à
deux places est un réglage qu'on ne trouve nulle part.

**Contradiction (recette) — le titre s'écrivait deux fois.** La barre du haut
porte le nom de l'écran, et la grille portait le sien juste dessous. Sur
téléphone seulement : au bureau la barre n'existe pas. Le titre de la grille
est donc masqué sous le seuil, l'effectif restant — c'est la seule chose que
la barre ne dit pas.

**Point tombé — le mot de passe dans « Compte ».** Vérifié avant de toucher à
quoi que ce soit : le changement de mot de passe vit sous l'onglet *Sécurité
du compte* (« Gérez votre mot de passe, l'authentification à deux facteurs… »),
pas sous *Compte*, qui ne porte que des informations en lecture (adresse,
serveur, stockage, comptes partagés). Le chemin `x:AccountPassword/get|set`
répond toujours par le socle, fermeture du dashboard comprise. Rien changé.
