# Lot 2 et lot 3 — commandes à exécuter par Sadik (root).

Les tâches ci-dessous exigent `root` : elles sortent du périmètre de
l'agent et de `deploy`. Tout est prêt dans ce dossier.

## Lot 2 — droits du dépôt `/opt/azcpge` (modèle observé sur `/opt/cpge`)

La racine passe à `deploy:deploy`, puis une ACL accorde `rwX` aux deux
utilisateurs (agent-`ubuntu` et `deploy`), y compris par défaut pour les
fichiers à venir. Le contenu existant (`ubuntu:ubuntu`) n'est pas dépossédé.

```sh
sudo chown deploy:deploy /opt/azcpge
sudo setfacl -R -m u:ubuntu:rwX,u:deploy:rwX /opt/azcpge
sudo setfacl -R -d -m u:ubuntu:rwX,u:deploy:rwX /opt/azcpge
```

Vérification (exécutée ensuite par l'agent, sans `root`) :
`sudo -u deploy -- bash -lc 'test -w /opt/azcpge && cd /opt/azcpge && touch .wt && rm .wt && echo OK'`

## Lot 3 — vhost nginx et certificat

Installation en deux temps : d'abord l'échafaudage port 80 (challenge ACME),
le certificat, puis la version complète 80+443.

```sh
# 1. Échafaudage port 80
sudo install -m 0644 /opt/azcpge/prd/0.00-socle-app/infra/az.mpstar.ma.80.conf \
        /etc/nginx/sites-available/az.mpstar.ma
sudo ln -sf /etc/nginx/sites-available/az.mpstar.ma /etc/nginx/sites-enabled/az.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx

# 2. Certificat (le DNS az.mpstar.ma pointe déjà sur cette machine)
sudo certbot certonly --webroot -w /var/www/acme -d az.mpstar.ma

# 3. Version complète (80 + 443 → 127.0.0.1:3095)
sudo install -m 0644 /opt/azcpge/prd/0.00-socle-app/infra/az.mpstar.ma.conf \
        /etc/nginx/sites-available/az.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx

# 4. Vérification : attendu 502 tant que le conteneur n'existe pas
curl -k https://az.mpstar.ma/
```