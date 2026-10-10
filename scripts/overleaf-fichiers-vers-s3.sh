#!/bin/sh
# **Les fichiers d'Overleaf passent au stockage d'objets** (chantier 0.10.7,
# lot 6) — une étape nommée, jouée une fois, sauvegarde de la nuit prise
# avant.
#
# Sur disque, un fichier d'Overleaf est rangé au chemin de sa clé : le
# passage est une copie, répertoire par espace (plan, § 3.4). Les fichiers
# sont recopiés une première fois Overleaf en marche ; **Overleaf arrêté**,
# seule la différence repart, puis il redémarre réglé sur les espaces. Mongo
# et Redis ne s'arrêtent pas : le texte des projets reste dans Mongo.
#
#   history/overleaf-project-blobs  → overleaf-fichiers
#   history/overleaf-global-blobs   → overleaf-communs     (s'il existe)
#   history/overleaf-chunks         → overleaf-historique  (JSON compressé)
#   history/overleaf-zips           → overleaf-archives    (s'il existe)
#   template_files                  → overleaf-modeles
#
# **Le retour** : la copie ne retire rien du disque ; remettre la
# composition d'avant (`docker-compose.yaml.avant-s3`) et relancer.
#
# Sous `ubuntu`, Docker par `deploy`.
set -eu

D="sudo -u deploy -- docker"
COMPOSE="/opt/overleaf/docker-compose.yaml"
DONNEES="/opt/overleaf/donnees/sharelatex/data"
ENV_S3="/opt/secrets/overleaf-s3.env"
POINT="https://eu2.contabostorage.com"
IMAGE_AWS="amazon/aws-cli:2.37.2@sha256:e38214027df83cb6631adcf980a092a98d1d29788789bff2a0f424e87e3da8ed"

# La copie, par les clés du stockage — celles d'Overleaf, renommées pour l'outil.
copier() {
  $D run --rm --env-file "$ENV_S3" -v "$DONNEES":/d:ro --entrypoint sh "$IMAGE_AWS" -euc '
    export AWS_ACCESS_KEY_ID="$OVERLEAF_HISTORY_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$OVERLEAF_HISTORY_S3_SECRET_ACCESS_KEY"
    export AWS_DEFAULT_REGION=us-east-1 AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
    s() { [ -d "/d/$1" ] || return 0; shift_dir="$1"; shift; aws --endpoint-url "$0" s3 sync "/d/$shift_dir" "$@" --only-show-errors; }
    s history/overleaf-project-blobs s3://overleaf-fichiers --content-type application/octet-stream
    s history/overleaf-global-blobs s3://overleaf-communs --content-type application/octet-stream
    s history/overleaf-chunks s3://overleaf-historique --content-type application/json --content-encoding gzip
    s history/overleaf-zips s3://overleaf-archives --content-type application/zip
    s template_files s3://overleaf-modeles' "$POINT"
}

etape="début"
echouer() {
  echo "✗ $etape" >&2
  # Avant la nouvelle composition, Overleaf repart tel qu'il était.
  [ "${compose:-0}" = 1 ] || $D start overleaf >/dev/null 2>&1 || true
  exit 1
}
trap echouer EXIT
compose=0

etape="la première copie, Overleaf en marche"
copier

etape="Overleaf arrêté"
debut=$(date +%s)
$D stop -t 60 overleaf >/dev/null

etape="la différence"
copier

etape="la composition réglée sur les espaces"
sudo -u deploy -- sh -euc '
  [ -e "$1.avant-s3" ] || cp "$1" "$1.avant-s3"
  grep -q "$2" "$1" || python3 - "$1.avant-s3" "$1" "$2" <<"PY"
import sys
s = open(sys.argv[1]).read()
a = "    env_file: /opt/secrets/overleaf.env\n"
assert s.count(a) == 1
s = s.replace(a, f"""    env_file:
      - /opt/secrets/overleaf.env
      # Les clés du stockage d objets, à Overleaf seul (azcpge 0.10.7, lot 6).
      - {sys.argv[3]}
    # Les fichiers des projets et leur historique dans le stockage d objets
    # (azcpge 0.10.7, lot 6) : un espace par usage, la version posée n en
    # partage aucun. Le texte des projets reste dans Mongo.
    environment:
      OVERLEAF_FILESTORE_BACKEND: s3
      OVERLEAF_FILESTORE_TEMPLATE_FILES_BUCKET_NAME: overleaf-modeles
      OVERLEAF_FILESTORE_S3_ENDPOINT: https://eu2.contabostorage.com
      OVERLEAF_FILESTORE_S3_PATH_STYLE: 'true'
      OVERLEAF_FILESTORE_S3_REGION: us-east-1
      OVERLEAF_HISTORY_BACKEND: s3
      OVERLEAF_HISTORY_PROJECT_BLOBS_BUCKET: overleaf-fichiers
      OVERLEAF_HISTORY_BLOBS_BUCKET: overleaf-communs
      OVERLEAF_HISTORY_CHUNKS_BUCKET: overleaf-historique
      OVERLEAF_HISTORY_ZIPS_BUCKET: overleaf-archives
      OVERLEAF_HISTORY_S3_ENDPOINT: https://eu2.contabostorage.com
      OVERLEAF_HISTORY_S3_PATH_STYLE: 'true'
      OVERLEAF_HISTORY_S3_REGION: us-east-1
""")
open(sys.argv[2], "w").write(s)
PY
  docker compose -f "$1" --project-directory /opt/overleaf config --quiet' sh "$COMPOSE" "$ENV_S3"
compose=1

etape="Overleaf relancé sur les espaces"
sudo -u deploy -- docker compose -f "$COMPOSE" --project-directory /opt/overleaf up -d sharelatex >/dev/null 2>&1
i=0; until [ "$($D exec overleaf curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1/status 2>/dev/null)" = 200 ]; do
  i=$((i + 1)); [ $i -ge 90 ] && false; sleep 2
done
fin=$(date +%s)

trap - EXIT
echo "✓ fichiers d'Overleaf dans leurs espaces ; Overleaf arrêté $((fin - debut)) s"
