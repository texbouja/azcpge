# 0.67 — Les vidéos

Sadik, 28 oct. 2026 :

> Une fonction qui sera utilisée en plusieurs lieux : j'aimerais donner aux
> profs l'occasion de déposer des liens vers du contenu multimédia (YouTube
> essentiellement). Le lecteur d'origine est embarqué mais sans trop
> concéder au tracking et aux cookies d'origine, sinon on ouvre dans un
> nouvel onglet avec l'URL d'origine, sans encapsulation. La fonction sera
> ensuite utilisée dans les publications LMS et Mur.

## Ce que dit la documentation (28 oct.)

- **Le mode confidentialité renforcée** de YouTube
  (`www.youtube-nocookie.com/embed/<id>`, aide YouTube 171780) : les vues
  embarquées n'influencent pas l'expérience YouTube du lecteur, et ne servent
  pas à cibler la publicité hors du site. **La page ne promet rien sur les
  cookies, ni sur le moment où la collecte commence.**
- **Les paramètres du lecteur** : `autoplay=1` déclenche la collecte « au
  chargement de la page » ; `modestbranding` est sans effet ; `rel=0` limite
  les suggestions à la chaîne de la vidéo ; `start=<s>` ; `playsinline=1`.

Conséquence : le mode `nocookie` seul ne suffit pas à la règle « aucun
mouchard ». Rien de Google ne doit se charger **avant un geste** du lecteur.

## Ce qu'on fait

- **Une vignette locale, d'abord.** La page affiche un cadre servi par le
  socle : la vignette, le titre, un bouton lecture. **Aucun appel à un tiers
  avant le clic.** La vignette et le titre se récupèrent **une fois**, par
  le serveur, quand le professeur dépose le lien, et se gardent avec la
  publication.
- **Au clic**, le lecteur `youtube-nocookie.com` se charge dans le cadre,
  sans `enablejsapi`, avec `rel=0`, `playsinline=1` et le `start` du lien.
  C'est la seule concession, et elle se fait à la demande du lecteur.
- **Toujours un second geste** : *Ouvrir sur YouTube*, dans un nouvel
  onglet, à l'URL d'origine.
- **Une source qu'on ne sait pas embarquer**, ou une vidéo dont
  l'embarquement est refusé : une carte-lien qui ouvre l'URL d'origine dans
  un nouvel onglet, sans cadre.
- **La CSP** : `frame-src` s'ouvre à `https://www.youtube-nocookie.com`,
  rien d'autre.
- **Un seul composant**, utilisé par les publications du LMS et du Mur.

## Questions ouvertes

Voir le journal.

| lot | |
| --- | --- |
| 1 | le composant, la récupération au dépôt, la CSP ; Mur |
| 2 | LMS |
