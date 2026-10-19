# py.mpstar.ma — JupyterLite (chantier 0.70). Conteneur publié sur
# 127.0.0.1:3120.
#
# Un site statique : le calcul se fait dans le navigateur (Pyodide). Ses
# en-têtes — l'isolement de l'origine (COOP / COEP), la politique de contenu —
# viennent du conteneur et passent tels quels.
server {
    listen 169.58.239.245:80;
    listen [::]:80;
    server_name py.mpstar.ma;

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
    server_name py.mpstar.ma;

    ssl_certificate /etc/letsencrypt/live/py.mpstar.ma/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/py.mpstar.ma/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Rien ne s'y dépose : les notebooks restent dans le navigateur.
    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:3120;
        include /etc/nginx/snippets/proxy-common.conf;
    }
}
