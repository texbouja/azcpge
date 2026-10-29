# matrix.mpstar.ma — la pose, par `sudo` (Sadik)

Rien ne tourne encore derrière : les chemins répondront 502 jusqu'aux lots
3 et 4. Quatre temps :

```sh
# 1. Le port 80, pour le certificat
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/1-matrix.mpstar.ma.http /etc/nginx/sites-available/matrix.mpstar.ma
sudo ln -s /etc/nginx/sites-available/matrix.mpstar.ma /etc/nginx/sites-enabled/matrix.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx

# 2. Le certificat (webroot, comme les autres hôtes)
sudo certbot certonly --webroot -w /var/www/acme -d matrix.mpstar.ma

# 3. Le site
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/2-matrix.mpstar.ma /etc/nginx/sites-available/matrix.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx

# 4. Le .well-known de mpstar.ma (le fichier entier, un bloc ajouté)
sudo cp /etc/nginx/sites-available/mpstar.ma /root/mpstar.ma.avant-0.95
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/3-mpstar.ma /etc/nginx/sites-available/mpstar.ma
sudo nginx -t && sudo systemctl reload nginx
```

Vérification, depuis la machine :

```sh
curl -s https://mpstar.ma/.well-known/matrix/client
curl -so /dev/null -w '%{http_code}\n' https://matrix.mpstar.ma/_matrix/federation/v1/version   # 404
curl -so /dev/null -w '%{http_code}\n' https://matrix.mpstar.ma/_synapse/admin/v1/server_version # 404
```

## Le pare-feu de sortie (lot 3)

Synapse, MAS et Element tournent ; ils ne doivent rien ouvrir vers
l'extérieur. Comme pour OnlyOffice :

```sh
sudo cp /opt/azcpge/exploitation/matrix/azcpge-pare-feu-matrix.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now azcpge-pare-feu-matrix.service
sudo iptables -S DOCKER-USER | grep 172.30
```

## MAS dans le cadre (lot 4)

L'écran *Discussions* encadre Element, et la connexion passe par MAS dans
ce cadre ; MAS le refuse d'office. Le fichier de l'hôte l'admet pour le
socle seul :

```sh
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/2-matrix.mpstar.ma /etc/nginx/sites-available/matrix.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx
```

## Sans chiffrement (29 oct.)

Le `.well-known` dit à Element de ne rien chiffrer ; `matrix.mpstar.ma`
refuse qu'un client pose une identité chiffrée :

```sh
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/3-mpstar.ma /etc/nginx/sites-available/mpstar.ma
sudo cp /opt/azcpge/prd/0.95-les-discussions/nginx/2-matrix.mpstar.ma /etc/nginx/sites-available/matrix.mpstar.ma
sudo nginx -t && sudo systemctl reload nginx
```

## Retrait (29 oct., chantier arrêté)

Matrix et Element quittent la plateforme. À faire par `sudo`, après que
les conteneurs sont arrêtés :

```sh
# 1. nginx : l'hôte matrix.mpstar.ma, et mpstar.ma tel qu'avant le chantier
sudo rm /etc/nginx/sites-enabled/matrix.mpstar.ma /etc/nginx/sites-available/matrix.mpstar.ma
sudo cp /root/mpstar.ma.avant-0.95 /etc/nginx/sites-available/mpstar.ma
grep -c matrix /etc/nginx/sites-available/mpstar.ma        # 0
sudo nginx -t && sudo systemctl reload nginx

# 2. Le certificat
sudo certbot delete --cert-name matrix.mpstar.ma

# 3. Le pare-feu de sortie (l'arrêt retire sa règle)
sudo systemctl disable --now azcpge-pare-feu-matrix.service
sudo rm /etc/systemd/system/azcpge-pare-feu-matrix.service
sudo systemctl daemon-reload
sudo iptables -S DOCKER-USER | grep -c 172.30              # 0
sudo rm -f /root/mpstar.ma.avant-0.95
```

4. Chez le registraire : retirer l'enregistrement `matrix.mpstar.ma`.
