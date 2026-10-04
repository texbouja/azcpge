#!/bin/sh
# **La sentinelle des certificats** (0.10.5, I7), une fois par jour.
#
# certbot renouvelle trente jours avant l'échéance ; Stalwart renouvelle seul
# celui de `mail` ; ni l'un ni l'autre ne prévient d'un échec. Elle lit le
# certificat **servi** — ce que voit un navigateur, d'où qu'il vienne — et
# sonne sous le seuil : à moins de vingt jours, plusieurs renouvellements ont
# déjà échoué.
#
#   veiller-sur-les-certificats.sh          vérifie, prévient
#   veiller-sur-les-certificats.sh --dire   dit les échéances, n'envoie rien
#
# CERTIFICATS_SEUIL (jours) se force pour une alerte d'essai.
set -u
ICI="$(cd "$(dirname "$0")" && pwd)"
HOTES="${CERTIFICATS_HOTES:-az.mpstar.ma mail.mpstar.ma tex.mpstar.ma mpstar.ma www.mpstar.ma}"
SEUIL="${CERTIFICATS_SEUIL:-20}"
DIRE=0
[ "${1:-}" = "--dire" ] && DIRE=1

echecs=0
maintenant="$(date +%s)"
for h in $HOTES; do
  fin="$(echo | timeout 10 openssl s_client -connect "$h:443" -servername "$h" 2>/dev/null |
    openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
  if [ -z "$fin" ]; then
    jours="?"
  else
    jours=$(( ($(date -d "$fin" +%s) - maintenant) / 86400 ))
  fi
  if [ "$DIRE" -eq 1 ]; then echo "$h : $jours jours"; continue; fi
  if [ "$jours" = "?" ]; then
    "$ICI/alerter.sh" "certificat-$h" 4 "Certificat illisible : $h" "Aucun certificat servi sur $h:443." || echecs=1
  elif [ "$jours" -lt "$SEUIL" ]; then
    "$ICI/alerter.sh" "certificat-$h" 4 "Certificat de $h : $jours jours" "Échéance : $fin. Le renouvellement n'a pas eu lieu." || echecs=1
  else
    "$ICI/alerter.sh" --fin "certificat-$h" "Certificat de $h renouvelé" "Échéance : $fin." || echecs=1
  fi
done
exit "$echecs"
