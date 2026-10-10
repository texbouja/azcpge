#!/bin/sh
# **Les espaces du stockage d'objets, réglés** (chantier 0.10.7, lot 7).
#
# Chaque espace garde ses versions : un objet écrasé ou effacé survit,
# comme version ancienne, le temps de sa garde.
#
#   espaces des fichiers (Stalwart, Overleaf)   366 jours — une nuit de la
#       garde distante (jusqu'à un an) se restaure avec les fichiers tels
#       qu'ils étaient cette nuit-là ;
#   `sauvegardes`                               30 jours — la copie élague
#       elle-même ses nuits ; les versions la gardent d'un effacement subit.
#
# Les envois en plusieurs parties abandonnés s'effacent à sept jours.
# Idempotent : relancé, il repose les mêmes règles et les relit.
#
#   regler-les-espaces.sh            pose, puis relit
#   regler-les-espaces.sh lire       relit seulement
#
# Sous `ubuntu`, Docker par `deploy` ; les clés du stockage viennent du
# coffre, lues par Docker lui-même.
set -eu

ENV_S3="${ENV_S3:-/opt/secrets/restic.env}"
POINT="https://eu2.contabostorage.com"
IMAGE_AWS="amazon/aws-cli:2.37.2@sha256:e38214027df83cb6631adcf980a092a98d1d29788789bff2a0f424e87e3da8ed"
FICHIERS="stalwart overleaf-archives overleaf-communs overleaf-fichiers overleaf-historique overleaf-modeles"
COPIE="sauvegardes"
D="sudo -u deploy -- docker"

# Hors AWS, le calcul des sommes de contrôle à chaque requête est refusé.
aws() {
  $D run --rm --env-file "$ENV_S3" -e AWS_DEFAULT_REGION=us-east-1 \
    -e AWS_REQUEST_CHECKSUM_CALCULATION=when_required -e AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    "$IMAGE_AWS" --endpoint-url "$POINT" "$@"
}

regle() {
  printf '{"Rules":[{"ID":"versions-anciennes","Prefix":"","Status":"Enabled","NoncurrentVersionExpiration":{"NoncurrentDays":%s},"AbortIncompleteMultipartUpload":{"DaysAfterInitiation":7}}]}' "$1"
}

poser() {
  aws s3api put-bucket-versioning --bucket "$1" --versioning-configuration Status=Enabled
  aws s3api put-bucket-lifecycle-configuration --bucket "$1" --lifecycle-configuration "$(regle "$2")"
}

lire() {
  for b in $FICHIERS $COPIE; do
    v="$(aws s3api get-bucket-versioning --bucket "$b" --query Status --output text)"
    j="$(aws s3api get-bucket-lifecycle-configuration --bucket "$b" --query 'Rules[0].NoncurrentVersionExpiration.NoncurrentDays' --output text)"
    echo "$b : versions $v, gardées $j jours"
  done
}

if [ "${1:-}" != "lire" ]; then
  for b in $FICHIERS; do poser "$b" 366; done
  poser "$COPIE" 30
fi
lire
