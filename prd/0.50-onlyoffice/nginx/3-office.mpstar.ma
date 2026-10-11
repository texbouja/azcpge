# office.mpstar.ma — l'éditeur de documents (OnlyOffice Docs, édition
# communautaire, chantier 0.50). Conteneur publié sur 127.0.0.1:3110.
#
# Troisième temps (lot 10) : la politique de contenu. Le navigateur ne laisse
# l'éditeur joindre que lui-même — aucun service tiers, aucune adresse de
# l'éditeur du logiciel — et seule az.mpstar.ma peut l'afficher dans un
# cadre. Elle vit dans la location : un add_header de la location efface
# ceux du server.
#
# Il n'a pas de comptes : on n'y entre que par un document que le socle lui
# confie (WOPI). Le navigateur y charge l'éditeur dans un cadre de
# az.mpstar.ma et y garde une connexion WebSocket pendant l'édition.
server {
    listen 169.58.239.245:80;
    listen [::]:80;
    server_name office.mpstar.ma;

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
    server_name office.mpstar.ma;

    ssl_certificate /etc/letsencrypt/live/office.mpstar.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/office.mpstar.ma/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Un document bureautique avec ses images ; le quota du socle tranche.
    client_max_body_size 100m;

    # Les en-têtes de `snippets/proxy-common.conf`, recopiés plutôt
    # qu'inclus : le snippet fixe `proxy_read_timeout 300s` dans la location,
    # où il l'emporte sur le server et ne se redéclare pas. L'édition tient
    # une WebSocket ouverte : 300 s la couperaient à chaque pause.
    location / {
        proxy_pass http://127.0.0.1:3110;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host  $host;
        proxy_set_header Upgrade           $http_upgrade;
        proxy_set_header Connection        $connection_upgrade;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_buffer_size 32k;
        proxy_buffers 16 16k;
        proxy_busy_buffers_size 64k;

        proxy_hide_header Content-Security-Policy;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline' blob:; img-src 'self' data: blob:; font-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' wss://office.mpstar.ma blob: data:; worker-src 'self' blob:; frame-src 'self' blob:; frame-ancestors 'self' https://az.mpstar.ma; form-action 'self'; base-uri 'self'; object-src 'none'" always;
    }
}
