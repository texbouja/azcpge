#!/bin/sh
# **Le canal des alertes d'exploitation** (0.10.1, lot 5).
#
# Une alerte que personne ne lit n'en est pas une : la sentinelle de Stalwart
# écrivait les siennes dans un journal, et celle du 20 sept. n'a jamais été
# lue. Celles-ci sonnent sur un téléphone, par ntfy.sh — **hors de la
# machine** : un disque plein fait tomber le courrier, pas ce canal.
#
# Le nom du sujet est le mot de passe (doc ntfy) : `NTFY_SUJET`, dans
# /opt/secrets/exploitation.env, jamais ailleurs. Rien de personnel ne part
# par ici — des pourcentages, des états.
#
#   alerter.sh <clé> <priorité 1-5> <titre> <message>
#   alerter.sh --fin <clé> <titre> <message>     l'alerte <clé> est levée
#   alerter.sh --oublier <clé>                   levée sans rien envoyer
#
# **Une fois, pas toutes les cinq minutes** : même clé, même priorité, même
# titre → une seule notification par six heures. Un titre qui change (le
# disque passe de 75 % à 85 %) sonne aussitôt.
set -u

. /opt/secrets/exploitation.env 2>/dev/null
[ -n "${NTFY_SUJET:-}" ] || { echo "alerter : NTFY_SUJET absent de exploitation.env" >&2; exit 1; }

ETAT="${ALERTES_ETAT:-$HOME/.local/state/azcpge-alertes}"
mkdir -p "$ETAT"
RAPPEL_S=21600
machine="$(hostname -s)"

envoyer() {
  curl -fsS --max-time 15 -H "Title: $1" -H "Priority: $2" -d "$3" "https://ntfy.sh/$NTFY_SUJET" >/dev/null
}

if [ "${1:-}" = "--oublier" ]; then
  rm -f "$ETAT/$(printf %s "$2" | tr -c 'a-z0-9-' '_')"
  exit 0
fi

if [ "${1:-}" = "--fin" ]; then
  f="$ETAT/$(printf %s "$2" | tr -c 'a-z0-9-' '_')"
  [ -f "$f" ] || exit 0
  envoyer "[$machine] $3" 2 "$4" && rm -f "$f"
  exit 0
fi

[ $# -eq 4 ] || { echo "usage : alerter.sh <clé> <priorité> <titre> <message>" >&2; exit 2; }
f="$ETAT/$(printf %s "$1" | tr -c 'a-z0-9-' '_')"
empreinte="$(printf '%s|%s' "$2" "$3" | sha256sum | cut -c1-16)"
maintenant="$(date +%s)"
if [ -f "$f" ]; then
  read -r avant quand < "$f"
  [ "$avant" = "$empreinte" ] && [ $((maintenant - quand)) -lt "$RAPPEL_S" ] && exit 0
fi
envoyer "[$machine] $3" "$2" "$4" && printf '%s %s\n' "$empreinte" "$maintenant" > "$f"
