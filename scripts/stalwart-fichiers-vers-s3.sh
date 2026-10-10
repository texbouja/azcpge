#!/bin/sh
# **Les fichiers de Stalwart passent au stockage d'objets** (chantier 0.10.7,
# lot 4) — une étape nommée, jouée une fois, sauvegarde de la nuit prise
# juste avant.
#
# Stalwart 0.16 ne change pas le lieu de ses fichiers ; son export et son
# import le font (plan, § 6 ter). Tout se joue **Stalwart arrêté**, d'un
# tenant — rien ne s'écrit entre l'export et le nouveau réglage :
#
#   1. une instance de passage, vide, est réglée sur l'espace `stalwart`,
#      hors réseau, puis arrêtée ;
#   2. Stalwart s'arrête ; ses seuls fichiers s'exportent ;
#   3. l'instance de passage les importe : ils partent dans l'espace, par un
#      réseau dont la seule sortie mène au stockage ;
#   4. la base de Stalwart est réglée sur l'espace, hors réseau ;
#   5. Stalwart repart, les clés du stockage dans son environnement.
#
# **Le retour** : l'export ne retire rien de la base ; régler à nouveau le
# blob store sur `Default`, retirer les clés de la composition, relancer.
#
# Sous `ubuntu`, Docker par `deploy`.
set -eu

D="sudo -u deploy -- docker"
COMPOSE="/opt/mail/docker-compose.yaml"
ENV_STALWART="/opt/mail/stalwart.env"
ENV_S3="/opt/secrets/stalwart-s3.env"
POINT="eu2.contabostorage.com"
ESPACE="stalwart"
IMAGE_STALWART="$($D inspect -f '{{.Config.Image}}' stalwart)"
IMAGE="alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6"
IMAGE_RELAIS="alpine/socat:1.8.1.1@sha256:7f9a06753033f2b7de18edc2353f2c15153413d95a039163c6db270fc7a6c3b0"
P=passage-s3   # le préfixe de tout ce qui est jetable

# Le réglage du blob store, par la porte de secours de l'instance visée.
REGLAGE_S3='{"using":["urn:ietf:params:jmap:core","urn:stalwart:jmap"],"methodCalls":[["x:BlobStore/set",{"accountId":"b","update":{"singleton":{"@type":"S3","bucket":"'"$ESPACE"'","region":{"@type":"Custom","customEndpoint":"https://'"$POINT"'","customRegion":"default"},"accessKey":{"@type":"EnvironmentVariable","variableName":"AWS_ACCESS_KEY_ID"},"secretKey":{"@type":"EnvironmentVariable","variableName":"AWS_SECRET_ACCESS_KEY"}}}},"s"]]}'
jmap() { $D exec -i "$1" sh -c 'curl -s --max-time 20 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" -d @- http://127.0.0.1:8080/jmap'; }
pret() { i=0; until [ "$($D exec "$1" curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8080/jmap/session 2>/dev/null)" = 200 ]; do i=$((i + 1)); [ $i -ge 60 ] && return 1; sleep 2; done; }
regler() { echo "$REGLAGE_S3" | jmap "$1" | grep -q '"updated":{"singleton":null}'; }

detruire() {
  $D rm -f $P-vide $P-prod $P-relais >/dev/null 2>&1 || true
  $D network rm $P-reseau >/dev/null 2>&1 || true
  $D volume rm $P-vide $P-export >/dev/null 2>&1 || true
}
etape="début"
echouer() {
  echo "✗ $etape" >&2
  # Avant le nouveau réglage, Stalwart repart tel qu'il était ; après, il
  # ne repart qu'avec les clés : le retour se fait à la main (en tête).
  if [ "${regle:-0}" = 1 ]; then echo "  Stalwart réglé sur l'espace, ARRÊTÉ : relancer avec les clés, ou revenir" >&2
  else $D start stalwart >/dev/null 2>&1 || true; fi
  detruire
  exit 1
}
trap echouer EXIT
detruire
regle=0

etape="l'instance de passage, réglée hors réseau"
$D volume create $P-vide >/dev/null
$D run --rm -v $P-vide:/t -v /opt/mail/etc:/e:ro "$IMAGE" sh -euc 'mkdir -p /t/d /t/c && cp /e/config.json /t/c/ && chown -R 2000:2000 /t'
$D run -d --name $P-vide --network none --env-file "$ENV_STALWART" --env-file "$ENV_S3" \
  --mount type=volume,src=$P-vide,dst=/var/lib/stalwart,volume-subpath=d \
  --mount type=volume,src=$P-vide,dst=/etc/stalwart,volume-subpath=c "$IMAGE_STALWART" >/dev/null
pret $P-vide
regler $P-vide
$D stop -t 30 $P-vide >/dev/null

etape="le réseau vers le stockage seul"
$D network create --internal $P-reseau >/dev/null
$D run -d --name $P-relais "$IMAGE_RELAIS" TCP-LISTEN:443,fork,reuseaddr "TCP:$POINT:443" >/dev/null
$D network connect $P-reseau $P-relais
RELAIS="$($D inspect -f "{{(index .NetworkSettings.Networks \"$P-reseau\").IPAddress}}" $P-relais)"

etape="Stalwart arrêté"
debut=$(date +%s)
$D stop -t 30 stalwart >/dev/null

etape="les fichiers, exportés"
$D volume create $P-export >/dev/null
$D run --rm -v $P-export:/x "$IMAGE" sh -c 'mkdir -p /x/f && chown 2000:2000 /x/f'
$D run --rm --network none -e EXPORT_TYPES=blob --env-file "$ENV_STALWART" \
  -v /opt/mail/data:/var/lib/stalwart -v /opt/mail/etc:/etc/stalwart:ro \
  --mount type=volume,src=$P-export,dst=/x,volume-subpath=f "$IMAGE_STALWART" \
  --config /etc/stalwart/config.json --export /x/vidage
$D run --rm -v $P-export:/x:ro "$IMAGE" test -s /x/f/vidage/subspace_t

etape="les fichiers, importés dans l'espace"
$D run --rm --network $P-reseau --add-host "$POINT:$RELAIS" --env-file "$ENV_STALWART" --env-file "$ENV_S3" \
  --mount type=volume,src=$P-vide,dst=/var/lib/stalwart,volume-subpath=d \
  --mount type=volume,src=$P-vide,dst=/etc/stalwart,volume-subpath=c \
  --mount type=volume,src=$P-export,dst=/x,volume-subpath=f,readonly "$IMAGE_STALWART" \
  --config /etc/stalwart/config.json --import /x/vidage/subspace_t

etape="Stalwart réglé sur l'espace, hors réseau"
$D run -d --name $P-prod --network none --env-file "$ENV_STALWART" --env-file "$ENV_S3" \
  -v /opt/mail/data:/var/lib/stalwart -v /opt/mail/etc:/etc/stalwart -v /opt/mail/certs:/etc/stalwart/certs:ro \
  "$IMAGE_STALWART" >/dev/null
pret $P-prod
regler $P-prod
regle=1
$D stop -t 30 $P-prod >/dev/null
$D rm $P-prod >/dev/null

etape="Stalwart relancé avec les clés du stockage"
grep -q "$ENV_S3" "$COMPOSE" || sudo -u deploy -- sh -euc '
  cp "$1" "$1.avant-s3"
  sed "s#^    env_file: /opt/mail/stalwart.env\$#    env_file:\n      - /opt/mail/stalwart.env\n      - $2#" "$1.avant-s3" > "$1"
  grep -q "$2" "$1"' sh "$COMPOSE" "$ENV_S3"
sudo -u deploy -H docker compose -f "$COMPOSE" up -d stalwart >/dev/null 2>&1
pret stalwart
fin=$(date +%s)

trap - EXIT
detruire
echo "✓ fichiers de Stalwart dans l'espace « $ESPACE » ; Stalwart arrêté $((fin - debut)) s"
