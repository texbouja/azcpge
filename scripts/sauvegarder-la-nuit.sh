#!/bin/sh
# **La sauvegarde de la nuit** (chantier 0.10.3, lot 1).
#
# Chaque nuit, tout ce que le centre perdrait avec la machine, dans un
# dossier daté du volume nommé `sauvegardes-nuit` :
#
#   sis.sql            la base du SIS et du LMS (pg_dump, comme avant une migration)
#   audimat.sql        la base de l'audimat, Umami (0.80) — à chaud
#   matrix-synapse.sql, matrix-mas.sql
#                      les bases des discussions (0.95) — à chaud
#   matrix-comptes.txt les comptes qu'elles portent, pour l'épreuve du mois
#   synapse.tar        les médias et la clé de signature de Synapse
#   stalwart.tar       les données et la configuration de Stalwart — **service
#                      arrêté** : sa base RocksDB ne se copie fidèlement qu'à
#                      l'arrêt (documentation de la version posée). Moins d'une
#                      minute ; un courrier entrant est réessayé par l'expéditeur.
#   overleaf-releve.txt ce que portent les données d'Overleaf, Overleaf arrêté :
#                      par dossier, fichiers et octets. Les données elles-mêmes
#                      partent au loin fichier par fichier, par différence
#                      (0.10.9, lot 2) ; aucune archive d'Overleaf ne reste ici
#   socle.tar          les réglages du socle et les abonnements du relais
#   MANIFESTE          ce que la nuit contient, tailles et empreintes ; écrit en
#                      dernier : une nuit sans MANIFESTE n'est pas complète
#
# Les fichiers de Stalwart (0.10.8) et d'Overleaf (0.10.9) sont revenus
# sur la machine. Ceux d'Overleaf peuvent peser 50 à 100 Go : ils ne
# passent plus par une archive, que chaque nuit relirait en entier et que la
# machine tiendrait trois fois. Ses archives ne sont **pas
# compressées** : la copie distante compresse elle-même, et ne déduplique
# d'une nuit à l'autre que ce qui ne l'est pas déjà.
#
# Puis **la copie hors de la machine** (0.10.7) : la nuit part chiffrée dans
# le stockage d'objets, qui tient la garde longue — sept nuits, huit
# semaines, un an (`copier-hors-machine.sh`). La machine ne garde que les
# **trois dernières nuits**, et seulement une fois la copie faite : une copie
# manquée n'efface rien. Un échec sonne sur le téléphone (`alerter.sh`) ;
# une réussite lève l'alerte.
#
# Sous `ubuntu`, par sa minuterie (`exploitation/taches/`) ; Docker par
# `deploy`. Un service arrêté est **toujours** relancé, même sur échec.
#
#   sauvegarder-la-nuit.sh               la nuit, pour de vrai
#   STALWART_CONTENEUR=stalwart-essai STALWART_DONNEES=stalwart-essai-donnees \
#   STALWART_CONFIG= SANS_OVERLEAF=1 SANS_AUDIMAT=1 VOLUME=sauvegardes-essai sauvegarder-la-nuit.sh
#                                        l'épreuve, sur l'environnement d'essai
set -eu

ICI="$(cd "$(dirname "$0")" && pwd)"
VOLUME="${VOLUME:-sauvegardes-nuit}"
STALWART_CONTENEUR="${STALWART_CONTENEUR:-stalwart}"
STALWART_DONNEES="${STALWART_DONNEES:-/opt/mail/data}"
STALWART_CONFIG="${STALWART_CONFIG-/opt/mail/etc}"
STALWART_SANTE="${STALWART_SANTE:-http://127.0.0.1:8080/jmap/session}"
SANS_OVERLEAF="${SANS_OVERLEAF:-0}"
SANS_AUDIMAT="${SANS_AUDIMAT:-0}"
SANS_MATRIX="${SANS_MATRIX:-0}"
OVERLEAF_DONNEES="${OVERLEAF_DONNEES:-/opt/overleaf/donnees}"
VOLUMES_DU_SOCLE="${VOLUMES_DU_SOCLE:-azcpge_azcpge-settings azcpge_azcpge-admin azcpge_azcpge-admin-state azcpge_relai-push-donnees}"
ENV_BASE="/opt/secrets/sis-db.env"
IMAGE_PG="postgres:16-alpine@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685"
IMAGE="alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6"
NUIT="$(date -u +%Y-%m-%d)"
D="sudo -u deploy -- docker"

etape="début"
# Ce que la copie au loin a dit en échouant : l'alerte le porte, sans adresse
# (celle du dépôt vit dans le coffre). Le journal garde le message entier.
ERREURS="$(mktemp)"
cause() {
  l="$(grep -iE 'fatal|error|unable|locked|denied|refused|timeout' "$ERREURS" 2>/dev/null | tail -n 1)"
  [ -n "$l" ] || l="$(grep -v '^[[:space:]]*$' "$ERREURS" 2>/dev/null | tail -n 1)"
  printf '%s\n' "$l" | sed -E 's#[a-z0-9]+:(//)?[^ ]*[/.][^ ]*#…#g' | cut -c1-160
}
au_loin() {
  if "$@" 2>"$ERREURS"; then cat "$ERREURS" >&2; else s=$?; cat "$ERREURS" >&2; return "$s"; fi
}
# Seule la vraie nuit alerte : une épreuve (un autre volume) n'appelle personne.
alerter() { [ "$VOLUME" = "sauvegardes-nuit" ] && "$ICI/alerter.sh" "$@" || true; }
echouer() {
  c="$(cause)"
  rm -f "$ERREURS"
  echo "✗ $etape" >&2
  alerter sauvegarde 5 "Sauvegarde de la nuit : échec" "$NUIT — $etape${c:+ : $c}"
  exit 1
}
trap echouer EXIT

dans() { $D run --rm -v "$VOLUME":/s "$IMAGE" sh -euc "$1"; }
echo "$(date -u +%FT%TZ) nuit $NUIT → $VOLUME"
$D volume create "$VOLUME" >/dev/null
dans "rm -rf /s/$NUIT.encours && mkdir -p /s/$NUIT.encours && chmod 700 /s/$NUIT.encours"

# — la base
etape="la base"
# Les comptes notés juste après le vidage : l'épreuve de restauration doit
# les retrouver dans la copie (lot 3).
# Le mot de passe vient du fichier d'environnement, lu par Docker lui-même :
# jamais sur une ligne de commande (que `ps` montre), et `sudo` ne
# transmettrait pas l'environnement.
$D run --rm --network sis_default --env-file "$ENV_BASE" -v "$VOLUME":/s "$IMAGE_PG" \
  sh -euc 'export PGPASSWORD="$POSTGRES_PASSWORD"
    pg_dump --no-owner -h sis-db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "/s/$1/sis.sql"; test -s "/s/$1/sis.sql"
    psql -h sis-db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -F " " -c "$2" > "/s/$1/comptes-base.txt"' \
  sh "$NUIT.encours" "$(grep -v '^--' "$ICI/comptes-de-la-base.sql" | tr '\n' ' ')"

# — l'audimat (0.80) : sa base à lui, vidée dans son conteneur, sur son
# réseau fermé ; le vidage traverse par un tube, sans mot de passe.
if [ "$SANS_AUDIMAT" != "1" ]; then
  etape="l'audimat"
  $D exec audimat-db pg_dump --no-owner -U audimat -d audimat \
    | $D run --rm -i -v "$VOLUME":/s "$IMAGE" sh -euc 'cat > "/s/$1/audimat.sql"; test -s "/s/$1/audimat.sql"' sh "$NUIT.encours"
  # Vidée d'abord, élaguée ensuite : vingt-cinq mois.
  etape="la garde de l'audimat"
  $D exec -i audimat-db psql -v ON_ERROR_STOP=1 -q -U audimat -d audimat < "$ICI/garde-de-l-audimat.sql"
fi

# — les discussions (0.95) : les bases de Synapse et de MAS, vidées dans
# leur conteneur, sur leur réseau fermé ; puis les médias de Synapse.
if [ "$SANS_MATRIX" != "1" ]; then
  etape="les discussions"
  for b in synapse mas; do
    $D exec matrix-db pg_dump --no-owner -U synapse -d "$b" \
      | $D run --rm -i -v "$VOLUME":/s "$IMAGE" sh -euc 'cat > "/s/$1/matrix-$2.sql"; test -s "/s/$1/matrix-$2.sql"' sh "$NUIT.encours" "$b"
  done
  { printf 'synapse '; $D exec matrix-db psql -U synapse -d synapse -At -c 'SELECT count(*) FROM users'
    printf 'mas '; $D exec matrix-db psql -U synapse -d mas -At -c 'SELECT count(*) FROM users'; } \
    | $D run --rm -i -v "$VOLUME":/s "$IMAGE" sh -c "cat > /s/$NUIT.encours/matrix-comptes.txt"
  $D run --rm -v azcpge_synapse-donnees:/m:ro -v "$VOLUME":/s "$IMAGE" sh -euc 'cd / && tar cf "/s/$1/synapse.tar" m' sh "$NUIT.encours"
fi

# — Stalwart, arrêté le temps de la copie, relancé quoi qu'il arrive
etape="Stalwart"
relancer_stalwart() { $D start "$STALWART_CONTENEUR" >/dev/null 2>&1 || true; }
trap 'relancer_stalwart; echouer' EXIT
config=""; [ -n "$STALWART_CONFIG" ] && config="-v $STALWART_CONFIG:/c:ro"
# Le nombre de comptes, noté avant l'arrêt (lot 3), par l'admin de secours
# que le conteneur porte dans son environnement.
$D exec "$STALWART_CONTENEUR" sh -c 'curl -s --max-time 10 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" -d "{\"using\":[\"urn:ietf:params:jmap:core\",\"urn:stalwart:jmap\"],\"methodCalls\":[[\"x:Account/query\",{\"accountId\":\"b\",\"calculateTotal\":true,\"limit\":1},\"q\"]]}" http://127.0.0.1:8080/jmap' \
  | python3 -c 'import json,sys; print("comptes", json.load(sys.stdin)["methodResponses"][0][1]["total"])' \
  | $D run --rm -i -v "$VOLUME":/s "$IMAGE" sh -c "cat > /s/$NUIT.encours/comptes-stalwart.txt"
$D stop -t 30 "$STALWART_CONTENEUR" >/dev/null
# shellcheck disable=SC2086
$D run --rm -v "$STALWART_DONNEES":/d:ro $config -v "$VOLUME":/s "$IMAGE" \
  sh -euc 'cd / && tar cf "/s/$1/stalwart.tar" d $( [ -d /c ] && echo c )' sh "$NUIT.encours"
relancer_stalwart
trap echouer EXIT
etape="Stalwart, de retour"
i=0; until [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$STALWART_SANTE")" = "200" ]; do
  i=$((i + 1)); [ $i -ge 30 ] && false; sleep 2
done

# — Overleaf, arrêté le temps de la copie
if [ "$SANS_OVERLEAF" != "1" ]; then
  etape="Overleaf"
  relancer_overleaf() { $D start overleaf-mongo >/dev/null 2>&1 || true; $D start overleaf >/dev/null 2>&1 || true; }
  trap 'relancer_overleaf; echouer' EXIT
  $D stop -t 30 overleaf overleaf-mongo >/dev/null
  # Le relevé, au format de `copier-hors-machine.sh releve-overleaf` : l'épreuve
  # du mois compare la copie au loin à ce que la nuit a noté.
  OVERLEAF_DONNEES="$OVERLEAF_DONNEES" "$ICI/copier-hors-machine.sh" releve-local \
    | $D run --rm -i -v "$VOLUME":/s "$IMAGE" sh -c "cat > /s/$NUIT.encours/overleaf-releve.txt"
  # Les données au loin, fichier par fichier ; l'épreuve sur un dépôt local aussi.
  if [ "$VOLUME" = "sauvegardes-nuit" ] || [ -n "${DEPOT_LOCAL:-}" ]; then
    au_loin env OVERLEAF_DONNEES="$OVERLEAF_DONNEES" "$ICI/copier-hors-machine.sh" overleaf "$NUIT"
  fi
  relancer_overleaf
  trap echouer EXIT
fi

# — les réglages du socle, à chaud : de petits fichiers qu'on n'écrit presque jamais
etape="le socle"
montages=""; for v in $VOLUMES_DU_SOCLE; do montages="$montages -v $v:/v/$v:ro"; done
# shellcheck disable=SC2086
$D run --rm $montages -v "$VOLUME":/s "$IMAGE" sh -euc 'cd / && tar cf "/s/$1/socle.tar" v' sh "$NUIT.encours"

# — le manifeste, en dernier, puis la nuit prend son nom
etape="le manifeste"
dans "cd /s/$NUIT.encours && { echo 'nuit $NUIT'; sha256sum *; stat -c '%s %n' *; } > /tmp/m && mv /tmp/m MANIFESTE && chmod 600 * && rm -rf /s/$NUIT && mv /s/$NUIT.encours /s/$NUIT"

# — la copie hors de la machine ; l'épreuve sur un autre volume n'en fait pas
if [ "$VOLUME" = "sauvegardes-nuit" ]; then
  etape="la copie hors de la machine"
  au_loin "$ICI/copier-hors-machine.sh" nuit "$NUIT"
fi

# — la garde : les trois dernières nuits ; la garde longue est au loin
etape="la garde"
nuits="$(dans 'ls -1 /s' | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' | sort || true)"
a_effacer="$(printf '%s\n' "$nuits" | head -n -3)"
[ -n "$a_effacer" ] && dans "cd /s && rm -rf $(printf '%s ' $a_effacer)"

trap - EXIT
rm -f "$ERREURS"
taille="$(dans "du -sh /s/$NUIT | cut -f1")"
echo "✓ nuit $NUIT ($taille) ; effacées : ${a_effacer:-aucune}" | tr '\n' ' '; echo
alerter --fin sauvegarde "Sauvegarde de la nuit" "$NUIT : $taille"
