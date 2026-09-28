#!/bin/sh
# **Le ménage du disque, à la main ou par la veille** (0.10.1, lot 5).
#
# Ce qui grossit ici, c'est Docker (incident du 28 sept.) : le cache de
# construction et les images sans nom. Les données — volumes nommés, base,
# courrier — ne sont jamais touchées, à aucun niveau.
#
# **Jamais `docker volume prune`, ni `system prune --volumes`.** Le volume
# `sis-sauvegardes` n'est monté par aucun conteneur en marche : Docker le
# compte « récupérable », et l'effacerait avec toutes les sauvegardes de la
# base (relevé le 28 sept.).
#
#   menage-disque.sh --dire      ce qui pèse, sans rien toucher
#   menage-disque.sh --sur       ce que fait chaque bascule : images orphelines
#                                qu'aucun conteneur n'utilise, cache sous 10 Go
#   menage-disque.sh --profond   tout le cache de construction (la prochaine
#                                bascule le refait, plus lentement)
#
# Sous `ubuntu` : Docker passe par `sudo -u deploy` (AGENTS.md).
set -u
D="sudo -u deploy -- docker"
CACHE_MAX="${BASCULE_CACHE_MAX:-10GB}"

etat() {
  df -h / | tail -1 | awk '{print "disque : " $3 " / " $2 " (" $5 ")"}'
  $D system df --format '{{.Type}} : {{.Size}} (récupérable {{.Reclaimable}})'
}

case "${1:-}" in
  --dire)
    etat
    echo "— ce qui pèse hors de Docker :"
    du -xsh /opt/* /home/* /tmp /var/log 2>/dev/null | sort -h | tail -6
    ;;
  --sur)
    $D image prune -f >/dev/null 2>&1
    $D builder prune -f --max-used-space "$CACHE_MAX" >/dev/null 2>&1
    etat
    ;;
  --profond)
    $D image prune -f >/dev/null 2>&1
    $D builder prune -af >/dev/null 2>&1
    etat
    ;;
  *)
    sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
