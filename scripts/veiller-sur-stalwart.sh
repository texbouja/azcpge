#!/bin/sh
# **La sentinelle du courrier.**
#
# Trois pannes en huit jours, toutes trouvées par hasard, après trois, quatre
# et sept heures. Ce qui manquait n'était pas le correctif : c'était que
# quelqu'un sache.
#
# Elle vérifie une chose et en répare une seule : si `mail.` ne répond plus
# **alors que Stalwart répond de l'intérieur**, c'est que la passerelle est
# bannie — le diagnostic des trois rapports d'incident, en deux appels. Elle
# lève alors ce seul bannissement, et l'écrit.
#
# Elle ne touche jamais aux bannissements d'adresses publiques : ceux-là sont
# le travail légitime du serveur.
#
#   veiller-sur-stalwart.sh            vérifie, répare, journalise
#   veiller-sur-stalwart.sh --dire     n'écrit rien, dit ce qu'il ferait
#
# Toutes les cinq minutes, par sa minuterie (`exploitation/taches/`).

JOURNAL="${STALWART_VEILLE_JOURNAL:-/opt/mail/data/journal/veille.log}"
URL="${STALWART_VEILLE_URL:-https://mail.mpstar.ma/jmap/session}"
DIRE=0
[ "$1" = "--dire" ] && DIRE=1

dire() { printf '%s %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$1"; }
noter() {
  dire "$1"
  [ "$DIRE" -eq 1 ] && return 0
  sudo -u deploy -- docker exec stalwart sh -c "printf '%s\n' \"$(dire "$1")\" >> $JOURNAL" 2>/dev/null
  # **Le journal ne suffisait pas** (0.10.1, lot 5) : l'alerte du 20 sept.
  # n'y a jamais été lue. Ce qui compte sonne aussi sur un téléphone.
  ici="$(cd "$(dirname "$0")" && pwd)"
  case "$1" in
    "ALERTE quota"*) "$ici/alerter.sh" stalwart-quota 4 "Quota du compte lms" "$1" ;;
    ALERTE*) "$ici/alerter.sh" stalwart 5 "Courrier : panne non réparée" "$1" ;;
    PANNE*) "$ici/alerter.sh" stalwart 4 "Courrier : passerelle bannie, levée en cours" "$1" ;;
    RETABLI*) "$ici/alerter.sh" --fin stalwart "Courrier rétabli" "$1" ;;
  esac
}

# **Le quota du compte `lms`** (chantier 0.21) : quiconque y entre peut y
# déposer à l'aveugle, et le quota borne ce que cela coûte. Un compte plein
# bloque toutes les publications : on le dit à 80 %, une fois par heure.
veiller_le_quota() {
  [ "$DIRE" -eq 0 ] && [ "$(date -u +%M)" -ge 5 ] && return 0
  # Depuis 0.15, Stalwart ne prend plus de mot de passe que de son admin de
  # secours, dont l'identifiant est déjà dans l'environnement du conteneur.
  etat=$(sudo -u deploy -- docker exec stalwart sh -c \
    'curl -s --max-time 10 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" \
     -d "{\"using\":[\"urn:ietf:params:jmap:core\",\"urn:stalwart:jmap\"],\"methodCalls\":[[\"x:Account/query\",{\"accountId\":\"b\",\"filter\":{\"name\":\"lms\"}},\"q\"],[\"x:Account/get\",{\"accountId\":\"b\",\"#ids\":{\"resultOf\":\"q\",\"name\":\"x:Account/query\",\"path\":\"/ids\"},\"properties\":[\"quotas\",\"usedDiskQuota\"]},\"g\"]]}" \
     http://127.0.0.1:8080/jmap' 2>/dev/null |
    python3 -c "
import json,sys
l=json.load(sys.stdin)['methodResponses'][1][1]['list']
if l:
    q=(l[0].get('quotas') or {}).get('maxDiskQuota') or 0
    u=l[0].get('usedDiskQuota') or 0
    print(u, q, (100*u//q) if q else -1)
" 2>/dev/null)
  [ -z "$etat" ] && return 0
  set -- $etat
  if [ "$3" -ge 80 ]; then
    noter "ALERTE quota lms a $3 % ($1 / $2 octets) — un compte plein bloque les publications"
  elif [ "$DIRE" -eq 1 ]; then
    dire "quota lms : $3 % ($1 / $2 octets ; -1 = aucun quota)"
  fi
}

# Le code HTTP, et celui de curl quand rien ne répond : 6 le nom, 7 la
# connexion, 28 le délai, 35 le TLS — de quoi dire où ça casse.
sonder() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL"; echo " $?"; }

set -- $(sonder); dehors=$1; curl_dehors=$2
if [ "$dehors" = "200" ]; then
  veiller_le_quota
  exit 0
fi

# **Un raté isolé ne sonne pas** (15 oct. 2026) : deux alertes, le 14 et le 15,
# pour un seul essai sans réponse en 10 s, rien dans nginx ni le pare-feu, et
# le passage suivant à 200. Le dehors se reteste après 15 s ; repassé, le
# raté se note au journal, sans téléphone.
sleep 15
set -- $(sonder); reessai=$1; curl_reessai=$2
if [ "$reessai" = "200" ]; then
  noter "PASSAGE dehors=$dehors (curl $curl_dehors) puis 200 au second essai — sans suite"
  veiller_le_quota
  exit 0
fi
dehors="$reessai (curl $curl_reessai ; premier essai $dehors, curl $curl_dehors)"

dedans=$(sudo -u deploy -- docker exec stalwart curl -s -o /dev/null -w '%{http_code}' \
  --max-time 10 -H 'X-Forwarded-For: 127.0.0.1' http://127.0.0.1:8080/jmap/session 2>/dev/null)

if [ "$dedans" != "200" ]; then
  noter "ALERTE le serveur ne repond pas non plus de l'interieur (dehors=$dehors dedans=$dedans) — ce n'est pas un bannissement"
  exit 2
fi

# Dehors muet, dedans vivant : la signature du bannissement de la passerelle.
# Sous l'admin de secours, comme le quota : depuis 0.15, `admin@` n'entre
# plus par mot de passe (relevé 0.40, I1).
internes=$(sudo -u deploy -- docker exec stalwart sh -c \
  'curl -s --max-time 10 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" \
   -d "{\"using\":[\"urn:ietf:params:jmap:core\",\"urn:stalwart:jmap\"],\"methodCalls\":[[\"x:BlockedIp/get\",{\"accountId\":\"b\",\"ids\":null,\"properties\":[\"address\"]},\"g\"]]}" \
   http://127.0.0.1:8080/jmap' 2>/dev/null |
  python3 -c "
import json,sys
l=json.load(sys.stdin)['methodResponses'][0][1]['list']
prives=[e for e in l if e['address'].startswith(('172.','10.','192.168.','127.'))]
print(' '.join(e['id'] for e in prives))
print(' '.join(e['address'] for e in prives))
" 2>/dev/null)

ids=$(printf '%s' "$internes" | sed -n 1p)
adresses=$(printf '%s' "$internes" | sed -n 2p)

if [ -z "$ids" ]; then
  # **Un nom non résolu n'est pas une panne du courrier** (27 oct. 2026) :
  # vingt-trois alertes en trois semaines, toutes en curl 6, dedans à 200,
  # rien de banni — le résolveur de la machine qui flanche, pas le serveur.
  # Le dehors des correspondants passe par leurs propres résolveurs.
  if [ "$curl_reessai" = "6" ]; then
    noter "PASSAGE dehors=$dehors dedans=200 — nom non resolu par la machine, sans suite"
    veiller_le_quota
    exit 0
  fi
  noter "ALERTE dehors=$dehors dedans=200 mais aucune adresse interne bannie — cause inconnue"
  exit 2
fi

noter "PANNE passerelle bannie ($adresses) — levee en cours"
[ "$DIRE" -eq 1 ] && exit 1

liste=$(printf '%s' "$ids" | tr ' ' '\n' | sed 's/.*/"&"/' | paste -sd, -)
sudo -u deploy -- docker exec -e L="$liste" stalwart sh -c \
  'curl -s --max-time 10 -u "$STALWART_RECOVERY_ADMIN" -H "Content-Type: application/json" \
   -d "{\"using\":[\"urn:ietf:params:jmap:core\",\"urn:stalwart:jmap\"],\"methodCalls\":[[\"x:BlockedIp/set\",{\"accountId\":\"b\",\"destroy\":[$L]},\"d\"],[\"x:Action/set\",{\"accountId\":\"b\",\"create\":{\"r\":{\"@type\":\"ReloadBlockedIps\"}}},\"r\"]]}" \
   http://127.0.0.1:8080/jmap' >/dev/null 2>&1

sleep 3
apres=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL")
if [ "$apres" = "200" ]; then
  noter "RETABLI apres levee de $adresses"
  exit 0
fi
noter "ALERTE levee faite mais le service ne repond toujours pas ($apres)"
exit 2
