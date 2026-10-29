# mpstar.ma — page d'attente statique.
#
# L'ancienne application a été gelée puis détruite le 9 septembre 2026 : l'apex
# ne sert plus aucune application, seulement des fichiers. C'est ce qui le rend
# insensible à l'arrêt de n'importe quel conteneur.
#
# `www` redirige vers l'apex : choix d'hôte canonique, pas une contrainte.
server {
    listen 169.58.239.245:80;
    listen [::]:80;
    server_name mpstar.ma www.mpstar.ma;

    # Le challenge ACME se sert en clair, avant toute redirection : sans cette
    # règle placée ici, les `if` de redirection l'emportent et le renouvellement
    # du certificat échoue.
    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
        return 301 https://mpstar.ma$request_uri;
    }
}

server {
    listen 169.58.239.245:443 ssl http2;
    listen [::]:443 ssl http2;
    server_name www.mpstar.ma;

    ssl_certificate /etc/letsencrypt/live/mpstar.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mpstar.ma/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    location / {
        return 301 https://mpstar.ma$request_uri;
    }
}

server {
    listen 169.58.239.245:443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mpstar.ma;

    ssl_certificate /etc/letsencrypt/live/mpstar.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mpstar.ma/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/attente;
    index index.html;

    # Fichiers de marque, partagés avec les autres hôtes.
    location /marque/ {
        alias /var/www/marque/;
        expires 30d;
        add_header Cache-Control "public, immutable";
        # Les polices de marque sont chargées par des pages d'autres hôtes
        # (login.mpstar.ma) : un @font-face cross-origin exige le CORS.
        add_header Access-Control-Allow-Origin * always;
    }

    # Le serveur Matrix du centre (chantier 0.95) : les identifiants sont
    # `@prenom.nom:mpstar.ma`, le serveur vit sur matrix.mpstar.ma. Pas de
    # `/.well-known/matrix/server` : aucune fédération. `io.element.e2ee` :
    # Element ne chiffre rien et ne demande aucune vérification d'appareil
    # (Sadik, 29 oct.) ; le serveur le garantit pour les autres clients.
    location = /.well-known/matrix/client {
        default_type application/json;
        add_header Access-Control-Allow-Origin * always;
        return 200 '{"m.homeserver":{"base_url":"https://matrix.mpstar.ma"},"io.element.e2ee":{"default":false,"force_disable":true}}';
    }

    # `$uri.html` sert /confidentialite depuis confidentialite.html : une URL
    # sans extension, sans redirection, et sans dossier par page.
    location / {
        try_files $uri $uri.html /index.html;
    }
}
