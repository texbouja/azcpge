#!/bin/sh
# **La veille du disque** (0.10.1, lot 5), par sa minuterie
# (`exploitation/taches/`), toutes les quinze minutes.
#
# Indépendante du socle : `df`, Docker, et le canal ntfy. À 75 % elle
# prévient ; à 85 % elle prévient, fait le ménage sûr, et dit ce qu'il a
# rendu. Le ménage profond reste un geste de la main
# (`menage-disque.sh --profond`).
#
#   veiller-sur-le-disque.sh           vérifie, prévient, nettoie
#   veiller-sur-le-disque.sh --dire    dit ce qu'il ferait, n'envoie rien
set -u
ICI="$(cd "$(dirname "$0")" && pwd)"
ALERTE="${DISQUE_SEUIL_ALERTE:-75}"
MENAGE="${DISQUE_SEUIL_MENAGE:-85}"
DIRE=0
[ "${1:-}" = "--dire" ] && DIRE=1

pourcent() { df --output=pcent / | tail -1 | tr -dc '0-9'; }
p="${DISQUE_POURCENT:-$(pourcent)}"
horodatage="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

if [ "$p" -ge "$MENAGE" ]; then
  if [ "$DIRE" -eq 1 ]; then echo "$horodatage disque à $p % : alerte, puis ménage sûr"; exit 0; fi
  "$ICI/alerter.sh" disque 5 "Disque à $p % — ménage lancé" "Seuil de ménage ($MENAGE %) atteint. Ménage sûr en cours."
  apres="$("$ICI/menage-disque.sh" --sur 2>&1)"
  "$ICI/alerter.sh" disque-menage 4 "Disque : ménage fait, $(pourcent) %" "$apres
Au-delà : menage-disque.sh --profond, à la main."
  echo "$horodatage disque $p % → ménage sûr → $(pourcent) %"
elif [ "$p" -ge "$ALERTE" ]; then
  if [ "$DIRE" -eq 1 ]; then echo "$horodatage disque à $p % : alerte"; exit 0; fi
  "$ICI/alerter.sh" disque 4 "Disque à $p %" "Seuil d'alerte ($ALERTE %) atteint ; ménage automatique à $MENAGE %.
$("$ICI/menage-disque.sh" --dire 2>&1 | head -6)"
  echo "$horodatage disque $p % → alerte"
else
  if [ "$DIRE" -eq 1 ]; then echo "$horodatage disque à $p % : rien"; exit 0; fi
  "$ICI/alerter.sh" --fin disque "Disque revenu à $p %" "Sous le seuil d'alerte ($ALERTE %)."
  "$ICI/alerter.sh" --oublier disque-menage
fi
