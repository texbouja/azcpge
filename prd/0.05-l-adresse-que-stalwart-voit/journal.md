# 0.05 — journal

**Constat (ouverture, 20 sept.) — troisième occurrence en huit jours.**
`172.22.0.1`, passerelle du réseau `annuaire`, bannie à 08h49 UTC pour
`portScanning`, sans expiration. Diagnostic en deux commandes, repris des
rapports précédents : `curl` depuis l'hôte rend `000`, `docker exec … curl`
depuis le conteneur rend `200`. Le serveur va bien, le chemin est coupé.

**Contradiction — le levier actionné deux fois n'est pas celui qu'il faut.**
`x:SystemSettings.proxyTrustedNetworks` est décrit par le schéma de la version
posée comme *« Enable **proxy protocol** for connections from these
networks »*. Ce n'est pas la confiance au `X-Forwarded-For` : c'est
l'activation du protocole PROXY. Posé globalement, il fait attendre un en-tête
PROXY sur tous les écouteurs, HTTP compris, que nginx n'envoie jamais → `invalid
proxy header` → 502 partout. Cause directe de la seconde panne du 12 sept.,
et elle rend superflue l'hypothèse du fragment écrasant `services`.

**Le bon champ : `x:Http.useXForwarded`** — *« Specifies whether to use the
Forwarded or X-Forwarded-For header to determine the client's IP address »*.
Objet différent (`x:Http`, singleton, huit propriétés), jamais écrit :
`x:Http/get` rend `list: []`, donc valeur au défaut.

**Constat — nginx envoie déjà l'en-tête.**
`/etc/nginx/snippets/proxy-common.conf` porte
`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`, inclus par le
vhost `mail.mpstar.ma`. Rien à faire côté relais.

**Sources** : discussions 2806 et 343 du dépôt amont, et la page
*Reverse proxy* de la documentation de l'éditeur. La 343 décrit mot pour mot le
502 `invalid proxy header` obtenu en posant le réglage global, et conclut sur
la séparation : protocole PROXY par écouteur pour le courrier,
`use-x-forwarded` pour le HTTP.

**Piège relevé pour le lot 1** — le schéma porte un événement
`http.x-forwarded-missing` : *« le serveur est configuré pour faire confiance à
un relais mais l'en-tête était absent ; l'adresse du client ne peut pas être
déterminée »*. Une requête atteignant `8080` sans passer par nginx tomberait
dans ce cas. Le port n'est publié que sur `127.0.0.1`, donc seul l'hôte le
peut — à vérifier néanmoins après la pose.

**Contradiction — attribution fausse de l'agent, corrigée.** L'agent a écrit
« c'est de mon fait » avant de lire l'horodatage : 08h49 UTC, alors que ses
appels JMAP sont antérieurs de plusieurs heures et postérieurs de trois. Se
désigner coupable sans lire l'horloge arrête la recherche aussi sûrement
qu'accuser à tort.

**Bloqué (20 sept.)** — la levée du bannissement, préparée en une commande
(`x:BlockedIp/delete` puis action `ReloadBlockedIps`, exécutée dans le
conteneur), a été **refusée par l'outil d'exécution** au motif d'écriture
distante. Commande passée à Sadik. Le service est resté coupé pendant ce
temps.
