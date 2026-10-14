#!/bin/sh
# **Les fichiers de Stalwart reviennent sur le disque** (chantier 0.10.8).
#
#   stalwart-fichiers-vers-disque.sh essai        lot 1 : sur une copie de la
#                                                 dernière nuit, rien de la
#                                                 production touché
#   stalwart-fichiers-vers-disque.sh production   lot 2 : la bascule
#
# Stalwart 0.16 n'importe que dans une plage de clés vide (`restore.rs`) ; la
# base de production garde les fichiers d'avant le 10 oct. Le retour se fait
# donc par une **base neuve** :
#
#   1. export **complet** de la base — chaque fichier lu, un à un, depuis
#      l'espace, par un réseau dont la seule sortie mène au stockage ;
#   2. import dans un répertoire **vierge**, jamais démarré, sans réseau : le
#      blob store y est celui par défaut, la base elle-même ;
#   3. la base neuve démarrée sans réseau, son blob store réglé sur `Default` ;
#   4. **comparée** : autant de comptes ; ses fichiers, exportés de nouveau,
#      identiques octet pour octet à ceux lus dans l'espace.
#
# En production, l'ancien répertoire est gardé à côté (`data.avant-disque-…`),
# la composition d'avant aussi (`docker-compose.yaml.avant-disque`) : le
# retour est de les remettre. Ce qui arrive après la bascule n'existe que dans
# la base neuve.
#
# Le réglage passe par la porte de secours de l'instance visée : lancé par
# l'exploitant. Sous `ubuntu`, Docker par `deploy`.
set -eu

MODE="${1:?usage : stalwart-fichiers-vers-disque.sh essai|production}"
D="sudo -u deploy -- docker"
COMPOSE="/opt/mail/docker-compose.yaml"
ENV_STALWART="/opt/mail/stalwart.env"
ENV_S3="/opt/secrets/stalwart-s3.env"
POINT="eu2.contabostorage.com"
ESPACE="stalwart"
ESSAI="stalwart-essai-retour"
IMAGE_STALWART="$($D inspect -f '{{.Config.Image}}' stalwart)"
IMAGE="alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6"
IMAGE_RELAIS="alpine/socat:1.8.1.1@sha256:7f9a06753033f2b7de18edc2353f2c15153413d95a039163c6db270fc7a6c3b0"
IMAGE_RCLONE="rclone/rclone@sha256:45401ad7410db1d67ffdb58e19059ad20b0d8e0285a60e38bbec55cc1019c7a5"
P=retour-disque   # le préfixe de tout ce qui est jetable
JOUR="$(date -u +%Y%m%d-%H%M)"

case "$MODE" in essai | production) ;; *) echo "mode inconnu : $MODE" >&2; exit 2 ;; esac

jmap() { $D exec -i "$1" sh -c 'curl -s --max-time 20 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" -d @- http://127.0.0.1:8080/jmap'; }
pret() { i=0; until [ "$($D exec "$1" curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8080/jmap/session 2>/dev/null)" = 200 ]; do i=$((i + 1)); [ $i -ge 60 ] && return 1; sleep 2; done; }
regler() { echo "$2" | jmap "$1" | grep -q '"updated":{"singleton":null}'; }
comptes() {
  echo '{"using":["urn:ietf:params:jmap:core","urn:stalwart:jmap"],"methodCalls":[["x:Account/query",{"accountId":"b","calculateTotal":true,"limit":1},"q"]]}' | jmap "$1" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin)["methodResponses"][0][1]["total"])'
}
REGLAGE_DISQUE='{"using":["urn:ietf:params:jmap:core","urn:stalwart:jmap"],"methodCalls":[["x:BlobStore/set",{"accountId":"b","update":{"singleton":{"@type":"Default"}}},"s"]]}'
reglage_espace() { echo '{"using":["urn:ietf:params:jmap:core","urn:stalwart:jmap"],"methodCalls":[["x:BlobStore/set",{"accountId":"b","update":{"singleton":{"@type":"S3","bucket":"'"$1"'","region":{"@type":"Custom","customEndpoint":"https://'"$POINT"'","customRegion":"default"},"accessKey":{"@type":"EnvironmentVariable","variableName":"AWS_ACCESS_KEY_ID"},"secretKey":{"@type":"EnvironmentVariable","variableName":"AWS_SECRET_ACCESS_KEY"}}}},"s"]]}'; }
rclone() { $D run --rm --env-file "$ENV_S3" "$IMAGE_RCLONE" "$@" --s3-provider Other --s3-endpoint "https://$POINT" --s3-env-auth -q; }

# Une instance Stalwart sur un répertoire : `volume:<nom>` (sous-dossiers d, c) ou un chemin de la machine.
montages() {
  case "$1" in
    volume:*) v="${1#volume:}"; echo "--mount type=volume,src=$v,dst=/var/lib/stalwart,volume-subpath=d --mount type=volume,src=$v,dst=/etc/stalwart,volume-subpath=c" ;;
    *) echo "-v $1:/var/lib/stalwart -v /opt/mail/etc:/etc/stalwart" ;;
  esac
}
demarrer() { # nom, lieu — sans réseau, sans clés
  # shellcheck disable=SC2046
  $D run -d --name "$1" --network none --env-file "$ENV_STALWART" $(montages "$2") "$IMAGE_STALWART" >/dev/null
  pret "$1"
}
arreter() { $D stop -t 30 "$1" >/dev/null; $D rm "$1" >/dev/null; }
chrono() { echo "  $(($(date +%s) - t0)) s — $1"; t0=$(date +%s); }

detruire() {
  $D rm -f $P-source $P-neuve $P-relais >/dev/null 2>&1 || true
  $D network rm $P-reseau >/dev/null 2>&1 || true
  $D volume rm $P-vidage $P-copie $P-neuve >/dev/null 2>&1 || true
  [ "$MODE" = essai ] && rclone purge ":s3:$ESSAI" >/dev/null 2>&1 || true
}
etape="début"
echouer() {
  echo "✗ $etape" >&2
  if [ "$MODE" = production ]; then
    if [ "${bascule:-0}" = 1 ]; then echo "  base neuve en place : voir l'état, ou revenir (en tête)" >&2
    else $D start stalwart >/dev/null 2>&1 || true; echo "  Stalwart relancé sur l'ancienne base" >&2; fi
  fi
  detruire
  exit 1
}
trap echouer EXIT
detruire
t0=$(date +%s)

etape="le réseau vers le stockage seul"
$D network create --internal $P-reseau >/dev/null
$D run -d --name $P-relais "$IMAGE_RELAIS" TCP-LISTEN:443,fork,reuseaddr "TCP:$POINT:443" >/dev/null
$D network connect $P-reseau $P-relais
RELAIS="$($D inspect -f "{{(index .NetworkSettings.Networks \"$P-reseau\").IPAddress}}" $P-relais)"

if [ "$MODE" = essai ]; then
  etape="la dernière nuit, restaurée"
  NUIT="$($D run --rm -v sauvegardes-nuit:/s:ro "$IMAGE" sh -c 'for d in $(ls -1r /s); do [ -f "/s/$d/MANIFESTE" ] && { echo "$d"; break; }; done')"
  QUAND="$($D run --rm -v sauvegardes-nuit:/s:ro "$IMAGE" date -u -r "/s/$NUIT/stalwart.tar" +%Y-%m-%dT%H:%M:%SZ)"
  $D volume create $P-copie >/dev/null
  $D run --rm -v sauvegardes-nuit:/s:ro -v $P-copie:/r "$IMAGE" tar xf "/s/$NUIT/stalwart.tar" -C /r
  echo "nuit $NUIT (Stalwart archivé à $QUAND)"
  chrono "nuit restaurée"

  # La copie ne voit jamais l'espace de production : l'espace tel qu'il était
  # cette nuit-là, copié dans un espace d'essai, qu'elle seule voit.
  etape="l'espace d'essai, à la date de la nuit"
  rclone mkdir ":s3:$ESSAI"
  # La date ne se pose que sur la source : rclone refuse d'écrire dans un espace lu à une date.
  rclone copy ":s3,version_at='$QUAND':$ESPACE" ":s3:$ESSAI"
  chrono "espace d'essai : $(rclone size ":s3:$ESSAI" 2>/dev/null | tr '\n' ' ')"

  etape="la copie, réglée sur l'espace d'essai"
  demarrer $P-source volume:$P-copie
  regler $P-source "$(reglage_espace "$ESSAI")"
  AVANT="$(comptes $P-source)"
  arreter $P-source
  SOURCE=volume:$P-copie
  chrono "copie réglée ($AVANT comptes)"
else
  etape="la nuit, jouée d'abord"
  NUIT="$($D run --rm -v sauvegardes-nuit:/s:ro "$IMAGE" sh -c 'for d in $(ls -1r /s); do [ -f "/s/$d/MANIFESTE" ] && { echo "$d"; break; }; done')"
  AGE=$(($(date +%s) - $($D run --rm -v sauvegardes-nuit:/s:ro "$IMAGE" stat -c %Y "/s/$NUIT/MANIFESTE")))
  [ "$AGE" -lt 3600 ] || { echo "la dernière nuit a $((AGE / 60)) min : jouer sauvegarder-la-nuit.sh d'abord" >&2; false; }

  etape="Stalwart arrêté"
  $D stop -t 30 stalwart >/dev/null
  arret=$(date +%s)
  demarrer $P-source /opt/mail/data
  AVANT="$(comptes $P-source)"
  arreter $P-source
  SOURCE=/opt/mail/data
  chrono "Stalwart arrêté ($AVANT comptes)"
fi

etape="l'export complet, fichiers lus dans l'espace"
$D volume create $P-vidage >/dev/null
$D run --rm -v $P-vidage:/x "$IMAGE" sh -c 'mkdir -p /x/f /x/g && chown 2000:2000 /x/f /x/g'
# shellcheck disable=SC2046
$D run --rm --network $P-reseau --add-host "$POINT:$RELAIS" --env-file "$ENV_STALWART" --env-file "$ENV_S3" \
  $(montages "$SOURCE" | sed 's#dst=/etc/stalwart,#dst=/etc/stalwart,readonly,#; s#/opt/mail/etc:/etc/stalwart#/opt/mail/etc:/etc/stalwart:ro#') \
  --mount type=volume,src=$P-vidage,dst=/x,volume-subpath=f "$IMAGE_STALWART" \
  --config /etc/stalwart/config.json --export /x/vidage
$D run --rm -v $P-vidage:/x:ro "$IMAGE" test -s /x/f/vidage/subspace_t
chrono "export : $($D run --rm -v $P-vidage:/x:ro "$IMAGE" du -sh /x/f/vidage | cut -f1)"

etape="l'import dans un répertoire vierge, sans réseau"
if [ "$MODE" = essai ]; then
  $D volume create $P-neuve >/dev/null
  $D run --rm -v $P-copie:/s:ro -v $P-neuve:/t "$IMAGE" sh -euc 'mkdir -p /t/d /t/c && cp /s/c/config.json /t/c/ && chown -R 2000:2000 /t'
  NEUVE=volume:$P-neuve
else
  NEUVE="/opt/mail/data.neuve-$JOUR"
  $D run --rm -v /opt/mail:/m "$IMAGE" sh -euc 'mkdir "/m/$1" && chown 2000:2000 "/m/$1"' sh "data.neuve-$JOUR"
fi
# shellcheck disable=SC2046
$D run --rm --network none --env-file "$ENV_STALWART" $(montages "$NEUVE") \
  --mount type=volume,src=$P-vidage,dst=/x,volume-subpath=f,readonly "$IMAGE_STALWART" \
  --config /etc/stalwart/config.json --import /x/vidage
chrono "import"

etape="la base neuve, réglée sur le disque"
demarrer $P-neuve "$NEUVE"
regler $P-neuve "$REGLAGE_DISQUE"
APRES="$(comptes $P-neuve)"
arreter $P-neuve
[ "$AVANT" = "$APRES" ] || { echo "comptes : $AVANT avant, $APRES après" >&2; false; }
chrono "base neuve réglée ($APRES comptes)"

etape="ses fichiers, comparés à ceux de l'espace"
# shellcheck disable=SC2046
$D run --rm --network none -e EXPORT_TYPES=blob --env-file "$ENV_STALWART" \
  $(montages "$NEUVE" | sed 's#dst=/etc/stalwart,#dst=/etc/stalwart,readonly,#; s#/opt/mail/etc:/etc/stalwart#/opt/mail/etc:/etc/stalwart:ro#') \
  --mount type=volume,src=$P-vidage,dst=/x,volume-subpath=g "$IMAGE_STALWART" \
  --config /etc/stalwart/config.json --export /x/relu
EMPREINTES="$($D run --rm -v $P-vidage:/x:ro "$IMAGE" sh -euc 'a=$(sha256sum < /x/f/vidage/subspace_t); b=$(sha256sum < /x/g/relu/subspace_t); [ "$a" = "$b" ]; echo "${a%% *} $(stat -c %s /x/f/vidage/subspace_t) o"')"
chrono "fichiers identiques : $EMPREINTES"

if [ "$MODE" = production ]; then
  etape="la base neuve, mise en place"
  bascule=1
  # `journal/` (les journaux de Stalwart et de la sentinelle) vit à côté de la base, hors de l'export.
  $D run --rm -v /opt/mail:/m "$IMAGE" sh -euc 'mv /m/data "/m/data.avant-disque-$1" && mv "/m/data.neuve-$1" /m/data
    [ ! -d "/m/data.avant-disque-$1/journal" ] || cp -a "/m/data.avant-disque-$1/journal" /m/data/journal' sh "$JOUR"
  sudo -u deploy -- sh -euc '
    [ -f "$1.avant-disque" ] || cp "$1" "$1.avant-disque"
    grep -v "^      - $2\$" "$1.avant-disque" > "$1"
    ! grep -q "$2" "$1"' sh "$COMPOSE" "$ENV_S3"
  sudo -u deploy -H docker compose -f "$COMPOSE" up -d stalwart >/dev/null 2>&1
  pret stalwart
  echo "Stalwart arrêté $(($(date +%s) - arret)) s"
fi

trap - EXIT
detruire
echo "✓ $MODE : $APRES comptes, fichiers sur le disque, empreintes égales"
