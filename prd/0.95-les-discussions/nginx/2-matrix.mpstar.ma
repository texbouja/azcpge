# matrix.mpstar.ma — les discussions (chantier 0.95). Un seul hôte :
#
#   /                                  Element Web        127.0.0.1:3130
#   /auth/                             MAS, ses pages     127.0.0.1:3131
#   /_matrix/client/*/login|logout|refresh
#                                      MAS, compatibilité 127.0.0.1:3132
#   /_matrix, /_synapse/client         Synapse            127.0.0.1:3133
#
# **Pas de fédération** : ni port 8448, ni `/_matrix/federation`, ni
# `/_matrix/key`. **Rien d'administratif au dehors** : `/_synapse/admin` et
# `/_synapse/mas` ne se servent qu'au réseau des conteneurs, où le socle et
# MAS les joignent.
server {
    listen 169.58.239.245:80;
    listen [::]:80;
    server_name matrix.mpstar.ma;

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 169.58.239.245:443 ssl http2;
    listen [::]:443 ssl http2;
    server_name matrix.mpstar.ma;

    ssl_certificate /etc/letsencrypt/live/matrix.mpstar.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/matrix.mpstar.ma/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    include /etc/nginx/snippets/sondes.conf;

    # Pièces jointes : la limite de Synapse (`max_upload_size`) est la même.
    client_max_body_size 50m;

    location ~ ^/_matrix/(federation|key)/ {
        return 404;
    }

    location ~ ^/_synapse/(admin|mas)/ {
        return 404;
    }

    # Aucune identité chiffrée (Sadik, 29 oct.) : un client mobile qui en
    # poserait une ramènerait, sur le web, la vérification d'appareil.
    location ~ ^/_matrix/client/[^/]+/keys/device_signing/upload$ {
        default_type application/json;
        return 403 '{"errcode":"M_FORBIDDEN","error":"Pas de chiffrement sur ce serveur."}';
    }

    location ~ ^/_matrix/client/[^/]+/(login|logout|refresh)$ {
        proxy_pass http://127.0.0.1:3132;
        include /etc/nginx/snippets/proxy-common.conf;
    }

    location ~ ^(/_matrix|/_synapse/client) {
        proxy_pass http://127.0.0.1:3133;
        # La synchronisation tient la requête ouverte jusqu'à 30 s : les 300 s
        # du fichier commun suffisent.
        include /etc/nginx/snippets/proxy-common.conf;
    }

    # La connexion se fait dans le cadre d'Element, lui-même dans le socle :
    # MAS refuse tout cadre (`X-Frame-Options: DENY`) ; on n'admet que le
    # socle et Element.
    location /auth/ {
        proxy_pass http://127.0.0.1:3131;
        include /etc/nginx/snippets/proxy-common.conf;
        proxy_hide_header X-Frame-Options;
        add_header Content-Security-Policy "frame-ancestors 'self' https://az.mpstar.ma" always;
    }

    # Element se montre dans le socle (*Discussions*) : seul az.mpstar.ma
    # peut l'encadrer. Les en-têtes de l'image le refuseraient ; on les
    # remplace, sans rien ajouter d'autre.
    location / {
        proxy_pass http://127.0.0.1:3130;
        include /etc/nginx/snippets/proxy-common.conf;
        proxy_hide_header X-Frame-Options;
        proxy_hide_header Content-Security-Policy;
        add_header Content-Security-Policy "frame-ancestors 'self' https://az.mpstar.ma" always;
    }
}
