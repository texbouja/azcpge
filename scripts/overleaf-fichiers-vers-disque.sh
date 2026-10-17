#!/bin/sh
# **Les fichiers d'Overleaf reviennent sur la machine** (chantier 0.10.9,
# lots 3 et 4) — le chemin inverse de `overleaf-fichiers-vers-s3.sh`.
#
# Sur disque, un fichier d'Overleaf est rangé au chemin de sa clé : le
# retour est une copie, espace par espace, dans le volume d'Overleaf.
#
#   overleaf-fichiers-vers-s3.sh  →  ici, à l'envers :
#   overleaf-fichiers     → history/overleaf-project-blobs
#   overleaf-communs      → history/overleaf-global-blobs
#   overleaf-historique   → history/overleaf-chunks   (Overleaf les décompresse lui-même)
#   overleaf-archives     → history/overleaf-zips
#   overleaf-modeles      → template_files
#
#   overleaf-fichiers-vers-disque.sh copier    les espaces recopiés sur le disque, Overleaf
#                                              en marche (lot 3) : réglé sur les espaces, il
#                                              ne lit pas le disque ; chaque fichier comparé
#                                              à son objet (empreinte, taille)
#   overleaf-fichiers-vers-disque.sh relire    chaque projet relu par son historique : les
#                                              projets, et leurs fichiers lisibles
#   overleaf-fichiers-vers-disque.sh basculer  la bascule (lot 4), hors des heures de cours :
#                                              relire ; Overleaf arrêté ; la différence
#                                              recopiée et comparée ; la composition remise
#                                              sur le disque ; Overleaf relancé ; relire, et
#                                              le même compte qu'avant
#
# **Le retour arrière** : les espaces ne sont pas touchés ; remettre la
# composition gardée (`docker-compose.yaml.avant-retour`) et relancer.
# La composition d'avant le 0.10.7 (`.avant-s3`) ne sert pas : elle ne
# porte pas le réglage du noyau 7 (11 oct.), sans lequel Mongo ne démarre
# pas.
#
# Sous `ubuntu`, Docker par `deploy`. Les clés du stockage viennent du
# coffre, lues par Docker (`--env-file`), jamais affichées.
set -eu

D="sudo -u deploy -- docker"
COMPOSE="/opt/overleaf/docker-compose.yaml"
DONNEES="/opt/overleaf/donnees/sharelatex/data"
ENV_S3="/opt/secrets/overleaf-s3.env"
POINT="https://eu2.contabostorage.com"
IMAGE_AWS="amazon/aws-cli:2.37.2@sha256:e38214027df83cb6631adcf980a092a98d1d29788789bff2a0f424e87e3da8ed"
IMAGE="alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6"
# L'utilisateur d'Overleaf dans son conteneur (www-data) : il doit pouvoir réécrire ses fichiers.
PROPRIETAIRE="33:33"
ESPACES="overleaf-fichiers:history/overleaf-project-blobs overleaf-communs:history/overleaf-global-blobs overleaf-historique:history/overleaf-chunks overleaf-archives:history/overleaf-zips overleaf-modeles:template_files"

aws_s3() {
  # shellcheck disable=SC2086
  $D run --rm -i --env-file "$ENV_S3" $AWS_MONTAGE --entrypoint sh "$IMAGE_AWS" -euc '
    export AWS_ACCESS_KEY_ID="$OVERLEAF_HISTORY_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$OVERLEAF_HISTORY_S3_SECRET_ACCESS_KEY"
    export AWS_DEFAULT_REGION=us-east-1 AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
    '"$1" "$POINT"
}

# La copie, espace par espace ; un espace vide ou absent ne crée rien.
copier() {
  AWS_MONTAGE="-v $DONNEES:/d" aws_s3 '
    for paire in '"$ESPACES"'; do
      espace=${paire%%:*}; dossier=${paire#*:}
      aws --endpoint-url "$0" s3api head-bucket --bucket "$espace" >/dev/null 2>&1 || continue
      aws --endpoint-url "$0" s3 sync "s3://$espace" "/d/$dossier" --only-show-errors
    done'
  $D run --rm -v "$DONNEES":/d "$IMAGE" sh -euc 'for d in history/overleaf-project-blobs history/overleaf-global-blobs history/overleaf-chunks history/overleaf-zips template_files; do [ -d "/d/$d" ] && chown -R "$1" "/d/$d"; done; true' sh "$PROPRIETAIRE"
}

# Chaque objet a son fichier : même taille, et même empreinte quand l'objet
# n'a pas été envoyé en plusieurs parts (l'ETag est alors le MD5).
comparer() {
  objets="$(AWS_MONTAGE="" aws_s3 '
    for paire in '"$ESPACES"'; do
      espace=${paire%%:*}; dossier=${paire#*:}
      aws --endpoint-url "$0" s3api head-bucket --bucket "$espace" >/dev/null 2>&1 || continue
      aws --endpoint-url "$0" s3api list-objects-v2 --bucket "$espace" --output text \
        --query "Contents[].[Key,Size,ETag]" | sed "s#^#$dossier #"
    done' | grep -v "None$" || true)"
  echo "$objets" | $D run --rm -i -v "$DONNEES":/d:ro "$IMAGE" sh -euc '
    n=0; while read -r dossier cle taille etag; do
      [ -n "$dossier" ] || continue
      f="/d/$dossier/$cle"; [ -f "$f" ] || { echo "manque : $dossier/$cle" >&2; exit 1; }
      [ "$(stat -c %s "$f")" = "$taille" ] || { echo "taille : $dossier/$cle" >&2; exit 1; }
      e=$(echo "$etag" | tr -d "\"")
      case "$e" in *-*) ;; *) [ "$(md5sum "$f" | cut -d" " -f1)" = "$e" ] || { echo "empreinte : $dossier/$cle" >&2; exit 1; } ;; esac
      n=$((n + 1))
    done
    echo "$n fichiers conformes"'
}

# Chaque projet relu par le service d'historique d'Overleaf, comme au 0.10.7 :
# son dernier état, puis chacun de ses fichiers. Le service veut un jeton
# signé de sa clé, qu'Overleaf garde dans `/etc/container_environment` : il
# se signe dans le conteneur, et la clé n'en sort pas.
relire() {
  ids="$($D exec overleaf-mongo mongosh --quiet sharelatex --eval 'db.projects.find({"overleaf.history.id":{$exists:true}},{"overleaf.history.id":1}).forEach(p=>print(p.overleaf.history.id))' 2>/dev/null)"
  echo "$ids" | $D exec -i -w /overleaf/services/history-v1 overleaf node -e '
    const fs = require("fs");
    const jwt = require("jsonwebtoken");
    const cle = fs.readFileSync("/etc/container_environment/OT_JWT_AUTH_KEY", "utf8").trim();
    const jeton = (id) => "Bearer " + jwt.sign({ project_id: id }, cle, { algorithm: "HS256", expiresIn: "10m" });
    const ids = fs.readFileSync(0, "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
    (async () => {
      let projets = 0, fichiers = 0, illisibles = 0;
      for (const id of ids) {
        const r = await fetch(`http://127.0.0.1:3100/api/projects/${id}/latest/history`, { headers: { Authorization: jeton(id) } });
        if (!r.ok) { illisibles++; continue; }
        projets++;
        const { chunk } = await r.json();
        const hashes = new Set();
        for (const f of Object.values(chunk.history.snapshot.files || {})) if (f.hash) hashes.add(f.hash);
        for (const c of chunk.history.changes || []) for (const op of c.operations || []) if (op.file && op.file.hash) hashes.add(op.file.hash);
        for (const h of hashes) {
          const b = await fetch(`http://127.0.0.1:3100/api/projects/${id}/blobs/${h}`, { headers: { Authorization: jeton(id) } });
          if (b.ok) { fichiers++; await b.arrayBuffer(); } else illisibles++;
        }
      }
      console.log(`${projets} projets, ${fichiers} fichiers lisibles, ${illisibles} illisibles`);
      process.exit(illisibles ? 1 : 0);
    })().catch((e) => { console.error(e.message); process.exit(1); });'
}

case "${1:-}" in
  copier)
    copier
    comparer
    ;;
  relire)
    relire
    ;;
  basculer)
    etape="début"
    echouer() {
      echo "✗ $etape" >&2
      # Avant la nouvelle composition, Overleaf repart tel qu'il était.
      [ "${compose:-0}" = 1 ] || $D start overleaf >/dev/null 2>&1 || true
      exit 1
    }
    trap echouer EXIT
    compose=0
    etape="relire, avant"
    avant="$(relire)"
    etape="la première copie, Overleaf en marche"
    copier
    etape="Overleaf arrêté"
    debut=$(date +%s)
    $D stop -t 60 overleaf >/dev/null
    etape="la différence, et la comparaison"
    copier
    comparer
    etape="la composition remise sur le disque"
    sudo -u deploy -- sh -euc '
      cp "$1" "$1.avant-retour"
      python3 - "$1" <<"PY"
import re, sys
s = open(sys.argv[1]).read()
a = """    env_file:
      - /opt/secrets/overleaf.env
      # Les clés du stockage d objets, à Overleaf seul (azcpge 0.10.7, lot 6).
      - /opt/secrets/overleaf-s3.env
"""
assert s.count(a) == 1
s = s.replace(a, "    env_file: /opt/secrets/overleaf.env\n")
bloc = re.search(r"    # Les fichiers des projets et leur historique dans le stockage d objets\n(?:    #.*\n)*    environment:\n(?:      OVERLEAF_(?:FILESTORE|HISTORY)_[A-Z0-9_]+: .*\n)+", s)
assert bloc
s = s[:bloc.start()] + s[bloc.end():]
assert "OVERLEAF_FILESTORE_BACKEND" not in s and "OVERLEAF_HISTORY_BACKEND" not in s
open(sys.argv[1], "w").write(s)
PY
      docker compose -f "$1" --project-directory /opt/overleaf config --quiet' sh "$COMPOSE"
    compose=1
    etape="Overleaf relancé sur le disque"
    sudo -u deploy -- docker compose -f "$COMPOSE" --project-directory /opt/overleaf up -d sharelatex >/dev/null 2>&1
    i=0; until [ "$($D exec overleaf curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1/status 2>/dev/null)" = 200 ]; do
      i=$((i + 1)); [ $i -ge 90 ] && false; sleep 2
    done
    fin=$(date +%s)
    etape="relire, après"
    [ -z "$($D exec overleaf sh -c 'echo "${OVERLEAF_FILESTORE_BACKEND:-}${OVERLEAF_HISTORY_BACKEND:-}"' | tr -d 'fs')" ]
    apres="$(relire)"
    [ "$avant" = "$apres" ]
    trap - EXIT
    echo "✓ fichiers d'Overleaf sur le disque ; Overleaf arrêté $((fin - debut)) s ; $apres"
    ;;
  *)
    echo "usage : $0 copier | relire | basculer" >&2
    exit 2
    ;;
esac
