#!/bin/sh
# **L'épreuve de restauration** (chantier 0.10.3, lot 3).
#
# Une sauvegarde qu'on n'a jamais restaurée n'en est pas une. Chaque mois, la
# dernière nuit complète (celle qui a son MANIFESTE) est restaurée à part,
# **sans réseau**, et comparée à ce qu'elle a noté d'elle-même.
#
# **Depuis la copie distante** (0.10.7, lot 2) : c'est elle qui sert quand la
# machine est perdue. Une part de ses données est relue au loin (10 %), puis
# la dernière nuit en descend, dans un volume jetable, où se font les mêmes
# comparaisons :
#
#   - les empreintes du MANIFESTE, fichier par fichier ;
#   - la base, restaurée dans un PostgreSQL jetable : les comptes de
#     `comptes-de-la-base.sql` doivent valoir ceux de `comptes-base.txt` ;
#   - Stalwart, sa copie démarrée dans un conteneur jetable : il doit
#     répondre, et porter autant de comptes que `comptes-stalwart.txt` ;
#   - Overleaf (0.10.9, lot 2) : sa copie au loin, fichier par fichier, doit
#     porter ce que la nuit a relevé (`overleaf-releve.txt`) — dossier par
#     dossier, fichiers et octets — et sa base Mongo en redescendre entière.
#     Le reste n'est pas redescendu chaque mois : jusqu'à 100 Go ; la relecture
#     au loin (10 %) en éprouve les données ;
#   - les réglages : leur archive se lit en entier.
#
# Tout ce qui est jetable est détruit à la fin, réussite ou échec. Un échec
# sonne sur le téléphone. Sous `ubuntu` ; Docker par `deploy`.
#
#   eprouver-la-restauration.sh                      la dernière nuit, depuis la copie distante
#   SOURCE=locale eprouver-la-restauration.sh        la dernière nuit de la machine
#   VOLUME=sauvegardes-essai ENV_STALWART=<fichier> eprouver-la-restauration.sh
set -eu

ICI="$(cd "$(dirname "$0")" && pwd)"
VOLUME="${VOLUME:-sauvegardes-nuit}"
# La vraie épreuve alerte ; celle d'un volume d'essai, jamais.
REELLE=0; [ "$VOLUME" = "sauvegardes-nuit" ] && REELLE=1
SOURCE="${SOURCE:-$([ "$REELLE" = 1 ] && echo distante || echo locale)}"
ENV_STALWART="${ENV_STALWART:-/opt/mail/stalwart.env}"
D="sudo -u deploy -- docker"
IMAGE="alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6"
IMAGE_PG="postgres:16-alpine@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685"
IMAGE_STALWART="${IMAGE_STALWART:-$($D inspect -f '{{.Config.Image}}' stalwart)}"
PG=epreuve-restauration-base
SW=epreuve-restauration-stalwart
VSW=epreuve-restauration-stalwart
VNUIT=epreuve-restauration-nuit
VOV=epreuve-restauration-overleaf

etape="début"
alerter() { [ "$REELLE" = 1 ] && "$ICI/alerter.sh" "$@" || true; }
detruire() {
  $D rm -f "$PG" "$SW" >/dev/null 2>&1 || true
  $D volume rm "$VSW" "$VNUIT" "$VOV" >/dev/null 2>&1 || true
}
echouer() { echo "✗ $etape" >&2; detruire; alerter restauration 5 "Restauration éprouvée : échec" "${NUIT:-?} — $etape"; exit 1; }
trap echouer EXIT
detruire

if [ "$SOURCE" = "distante" ]; then
  etape="la copie distante, relue"
  "$ICI/copier-hors-machine.sh" verifier
  etape="la dernière nuit, descendue"
  $D volume create "$VNUIT" >/dev/null
  "$ICI/copier-hors-machine.sh" descendre "$VNUIT"
  # La nuit reprend son nom, écrit en tête de son MANIFESTE.
  $D run --rm -v "$VNUIT":/s "$IMAGE" sh -euc 'n=$(head -1 /s/nuit/MANIFESTE | cut -d" " -f2); mv /s/nuit "/s/$n"'
  VOLUME="$VNUIT"
fi

etape="la dernière nuit complète"
NUIT="$($D run --rm -v "$VOLUME":/s:ro "$IMAGE" sh -c 'for d in $(ls -1r /s); do [ -f "/s/$d/MANIFESTE" ] && { echo "$d"; break; }; done')"
[ -n "$NUIT" ]
echo "$(date -u +%FT%TZ) épreuve de la nuit $NUIT ($SOURCE, $VOLUME)"

etape="les empreintes"
$D run --rm -v "$VOLUME":/s:ro "$IMAGE" sh -euc 'cd "/s/$1" && grep -E "^[0-9a-f]{64}  " MANIFESTE | sha256sum -c -s' sh "$NUIT"

etape="la base, restaurée"
$D run -d --name "$PG" --network none -e POSTGRES_PASSWORD=jetable -v "$VOLUME":/s:ro "$IMAGE_PG" >/dev/null
i=0; until $D exec "$PG" pg_isready -U postgres >/dev/null 2>&1; do i=$((i + 1)); [ $i -ge 30 ] && false; sleep 1; done
sleep 2
$D exec "$PG" psql -U postgres -q -v ON_ERROR_STOP=1 -f "/s/$NUIT/sis.sql" -o /dev/null
etape="la base, comparée"
attendus="$($D run --rm -v "$VOLUME":/s:ro "$IMAGE" cat "/s/$NUIT/comptes-base.txt")"
lus="$($D exec "$PG" psql -U postgres -At -F ' ' -c "$(grep -v '^--' "$ICI/comptes-de-la-base.sql" | tr '\n' ' ')")"
[ "$attendus" = "$lus" ]
base="$(echo "$lus" | tr '\n' ' ')"

# Les discussions (0.95), quand la nuit les porte : chaque base dans la
# sienne, ses comptes comparés à ceux de la nuit.
matrix=""
if $D run --rm -v "$VOLUME":/s:ro "$IMAGE" test -f "/s/$NUIT/matrix-comptes.txt"; then
  etape="les discussions, restaurées"
  for b in synapse mas; do
    $D exec "$PG" psql -U postgres -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE $b ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0" -o /dev/null
    $D exec "$PG" psql -U postgres -d "$b" -q -v ON_ERROR_STOP=1 -f "/s/$NUIT/matrix-$b.sql" -o /dev/null
  done
  etape="les discussions, comparées"
  m_attendus="$($D run --rm -v "$VOLUME":/s:ro "$IMAGE" cat "/s/$NUIT/matrix-comptes.txt")"
  m_lus="$(printf 'synapse %s\nmas %s' "$($D exec "$PG" psql -U postgres -d synapse -At -c 'SELECT count(*) FROM users')" "$($D exec "$PG" psql -U postgres -d mas -At -c 'SELECT count(*) FROM users')")"
  [ "$m_attendus" = "$m_lus" ]
  matrix="$(echo "$m_lus" | tr '\n' ' ')"
fi

etape="Stalwart, restauré"
$D volume create "$VSW" >/dev/null
# Les nuits d'avant le 0.10.7 (lot 7) ont des archives compressées : les deux formes se lisent.
$D run --rm -v "$VOLUME":/s:ro -v "$VSW":/r "$IMAGE" sh -euc 'cd "/s/$1"
  if [ -f stalwart.tar ]; then tar xf stalwart.tar -C /r; else tar xzf stalwart.tar.gz -C /r; fi' sh "$NUIT"
# Une copie restaurée ne voit jamais l'espace des fichiers : sans réseau, et
# sans ses clés — une Stalwart restaurée y rangerait, ou y effacerait, selon
# un index ancien.
$D run -d --name "$SW" --network none --env-file "$ENV_STALWART" \
  --mount "type=volume,src=$VSW,dst=/var/lib/stalwart,volume-subpath=d" \
  --mount "type=volume,src=$VSW,dst=/etc/stalwart,volume-subpath=c" \
  "$IMAGE_STALWART" >/dev/null
etape="Stalwart, démarré"
i=0; until [ "$($D exec "$SW" curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8080/jmap/session 2>/dev/null)" = "200" ]; do
  i=$((i + 1)); [ $i -ge 45 ] && false; sleep 2
done
etape="Stalwart, comparé"
attendus="$($D run --rm -v "$VOLUME":/s:ro "$IMAGE" cat "/s/$NUIT/comptes-stalwart.txt")"
lus="$($D exec "$SW" sh -c 'curl -s --max-time 10 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" -d "{\"using\":[\"urn:ietf:params:jmap:core\",\"urn:stalwart:jmap\"],\"methodCalls\":[[\"x:Account/query\",{\"accountId\":\"b\",\"calculateTotal\":true,\"limit\":1},\"q\"]]}" http://127.0.0.1:8080/jmap' \
  | python3 -c 'import json,sys; print("comptes", json.load(sys.stdin)["methodResponses"][0][1]["total"])')"
[ "$attendus" = "$lus" ]

# Les nuits d'avant 0.10.9 portent Overleaf dans une archive, relue plus bas.
if $D run --rm -v "$VOLUME":/s:ro "$IMAGE" test -f "/s/$NUIT/overleaf-releve.txt" && { [ "$SOURCE" = "distante" ] || [ -n "${DEPOT_LOCAL:-}" ]; }; then
  etape="Overleaf, sa copie au loin comparée"
  attendus="$($D run --rm -v "$VOLUME":/s:ro "$IMAGE" cat "/s/$NUIT/overleaf-releve.txt")"
  lus_overleaf="$("$ICI/copier-hors-machine.sh" releve-overleaf "$NUIT")"
  [ "$attendus" = "$lus_overleaf" ]
  etape="Overleaf, sa base redescendue"
  $D volume create "$VOV" >/dev/null
  "$ICI/copier-hors-machine.sh" descendre-overleaf "$NUIT" "$VOV" /overleaf/mongo
  mongo="$($D run --rm -v "$VOV":/r:ro "$IMAGE" sh -c 'find /r/overleaf/mongo -type f | wc -l')"
  [ "$mongo" = "$(echo "$attendus" | awk '$1 == "mongo" { print $2 }')" ]
  overleaf="$(echo "$attendus" | awk '$1 == "total" { printf "%d fichiers, %.1f Mo", $2, $3 / 1e6 }')"
fi

etape="Overleaf et les réglages"
# Chaque archive que le MANIFESTE nomme se lit en entier — son nom vient de
# la nuit, pas d'ici : une archive renommée (atelier → overleaf, 4 oct.) ou
# manquante ne passe plus en silence. Au moins celle des réglages.
$D run --rm -v "$VOLUME":/s:ro "$IMAGE" sh -euc 'cd "/s/$1"
  archives=$(grep -oE "[^ ]*\.tar(\.gz)?$" MANIFESTE | sort -u)
  echo "$archives" | grep -qxE "socle\.tar(\.gz)?"
  for f in $archives; do case "$f" in *.gz) tar tzf "$f" >/dev/null ;; *) tar tf "$f" >/dev/null ;; esac; done' sh "$NUIT"

trap - EXIT
detruire
echo "✓ nuit $NUIT ($SOURCE) restaurée et conforme — base : $base— Stalwart : $lus${overleaf:+ — Overleaf : $overleaf}${matrix:+ — discussions : $matrix}"
alerter --fin restauration "Restauration éprouvée" "$NUIT ($SOURCE) : conforme"
