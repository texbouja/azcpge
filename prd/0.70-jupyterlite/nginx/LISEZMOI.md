# py.mpstar.ma — la pose, sous `root` (Sadik)

Le conteneur `jupyterlite` tourne déjà (127.0.0.1:3120). Trois temps :

```sh
# 1. Le port 80, pour le certificat
cp /opt/azcpge/prd/0.70-jupyterlite/nginx/1-py.mpstar.ma.http /etc/nginx/sites-available/py.mpstar.ma
ln -s /etc/nginx/sites-available/py.mpstar.ma /etc/nginx/sites-enabled/py.mpstar.ma
nginx -t && systemctl reload nginx

# 2. Le certificat (webroot, comme les autres hôtes)
certbot certonly --webroot -w /var/www/acme -d py.mpstar.ma

# 3. Le site
cp /opt/azcpge/prd/0.70-jupyterlite/nginx/2-py.mpstar.ma /etc/nginx/sites-available/py.mpstar.ma
nginx -t && systemctl reload nginx
```

Vérification, depuis la machine :

```sh
curl -sI https://py.mpstar.ma/lab/index.html | grep -iE '^HTTP|cross-origin-(opener|embedder)'
```
