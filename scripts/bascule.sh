#!/usr/bin/env bash
# Bascule dev → en ligne d'un changement du socle azcpge.
#
# La règle d'or : un changement dev arrive en ligne par UNE commande.
# Pipeline : gates locales (typecheck, lint, tests) → build (ancienne image = azcpge:prev) → bascule →
#            santé → rollback automatique en cas d'échec.
#
#   scripts/bascule.sh preflight   uniquement les vérifications locales
#   scripts/bascule.sh status      ce qui tourne, quelle image en ligne
#   scripts/bascule.sh rollback    revient sur l'image précédente
#   scripts/bascule.sh (rien)      la bascule complète
#   scripts/bascule.sh --tout      la bascule, avec la suite de tests entière
#                                  (sinon : les tests que touchent les changements
#                                  depuis le commit en ligne)
#
# Les variables scellées à la construction (NEXT_PUBLIC_*) passent par la
# ligne `BUILD_ARGS="K=V K2=V2"` d'azcpge.env, transmise telle quelle à
# `docker build` — le Dockerfile amont déclare ces ARG.
#
# Un build long se lance en tmux détaché (AGENTS.md → opérations longues) :
#   tmux new-session -d -s bascule 'scripts/bascule.sh 2>&1 | tee /tmp/bascule.log'

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

IMAGE="azcpge:latest"
PREV="azcpge:prev"
COMPOSE="docker-compose.deploy.yml"
# L'état de la bascule, chez `deploy` quel que soit qui l'appelle.
ETAT="$(getent passwd deploy | cut -d: -f6)/.local/state/azcpge"
# Le dépôt appartient à un autre compte que `deploy` : git le lit sans qu'on
# touche à sa configuration globale.
GIT="git -c safe.directory=$(pwd)"
ENV_FILE="/opt/secrets/azcpge.env"
HEALTH_URL="http://127.0.0.1:3095/api/health"
HOME_URL="http://127.0.0.1:3095/"
STARTUP_S=120
# Le plafond du cache de construction (0.10.1, Sadik : 10 Go). Au-delà, les
# couches les moins récentes s'élaguent après chaque bascule saine.

usage() {
  grep '^#' "$0" | sed '1,3d;s/^#   //;s/^#//'
  exit "${1:-0}"
}

# Lit la ligne BUILD_ARGS de azcpge.env, rend la valeur (guillemets simples ou
# doubles tolérés) puis la transforme en options `--build-arg K=V`. L'appel
# délibérément non quoté à l'usage découpe les arguments attendus par `docker
# build` (docker buildx ne traite pas un `K=V` nu en argument positionnel).
build_args_env() {
  local line args out tok
  args=""
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      BUILD_ARGS=*) args="${line#BUILD_ARGS=}" ;;
    esac
  done < "$ENV_FILE"
  args="${args%\"}"; args="${args#\"}"
  args="${args%\'}"; args="${args#\'}"
  out=""
  for tok in $args; do
    out="$out --build-arg $tok"
  done
  printf '%s' "$out"
}

verif_local() {
  echo "— gates locales (typecheck, lint, tests)"
  # **`|| exit 1` explicite, pas `set -e` seul.** Cette fonction s'appelle
  # `verif_local && basculer` (case par défaut, plus bas) : bash désarme
  # `errexit` pour *toute* commande à l'intérieur d'une fonction appelée en
  # membre gauche d'un `&&`. Sans ce filet, une gate qui échoue ici se tait —
  # `npm test` peut planter et le script enchaîne quand même sur le build et
  # la bascule. Constaté en direct le 22 sept. 2026 : deux fichiers de test en
  # échec, gates_locales rendue 0 par sa dernière commande (`docker info`),
  # `basculer` lancée derrière avec des tests rouges. Rattrapé avant la
  # bascule du conteneur, corrigé ici.
  npm run typecheck || exit 1
  npm run lint || exit 1
  # Les tests passent ici, et nulle part ailleurs : le pre-commit ne peut pas
  # les porter (297 fichiers à chaque commit), et rien d'autre ne s'exécute
  # avant qu'une image parte en ligne. Une suite qu'aucune porte ne lance
  # n'est pas une suite, c'est une archive.
  #
  # **Ceux que les changements touchent** (0.10.10, lot 3) : depuis le commit
  # en ligne, vitest suit les imports des fichiers modifiés — engagés ou non —
  # et ne lance que leurs tests. La suite entière : `--tout`, ou quand le
  # commit en ligne n'est pas connu.
  local en_ligne=""
  [ -f "$ETAT/commit-en-ligne" ] && en_ligne="$(cat "$ETAT/commit-en-ligne")"
  if [ "${TOUT:-}" = 1 ] || [ -z "$en_ligne" ] || ! $GIT cat-file -e "$en_ligne^{commit}" 2>/dev/null; then
    echo "— tests : la suite entière"
    npm test || exit 1
  else
    echo "— tests : ceux que touchent les changements depuis ${en_ligne:0:8}"
    npx vitest run --changed "$en_ligne" --passWithNoTests || exit 1
  fi
  echo "— env de déploiement présent ?"
  test -f "$ENV_FILE" || {
    echo "Il manque $ENV_FILE (jamais commité). Copier .env.example puis le régler." >&2
    exit 1
  }
  if awk -F= '/^[A-Za-z0-9_]+=/{print $1}' "$ENV_FILE" | grep -qiE 'secret|password'; then
    grep -qiE '^(SESSION_SECRET|ADMIN_PASSWORD)=' "$ENV_FILE" || {
      echo "$ENV_FILE semble incomplet (SESSION_SECRET/ADMIN_PASSWORD absents)." >&2
      exit 1
    }
  fi
  docker info >/dev/null 2>&1 || {
    echo "docker ne répond pas." >&2
    exit 1
  }
}

attend_sante() {
  echo "— attente de la santé ($HEALTH_URL)"
  for _ in $(seq 1 "$STARTUP_S"); do
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
      echo "— santé OK"
      return 0
    fi
    sleep 1
  done
  echo "santé non atteinte après ${STARTUP_S}s." >&2
  return 1
}

smoke() {
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$HOME_URL" || true)"
  case "$code" in
    2*|3*) echo "— accueil répond (HTTP $code)" ;;
    *) echo "accueil injoignable (HTTP ${code:-—})." >&2; return 1 ;;
  esac
}

# JupyterLite ne touche pas au socle : un échec se dit, sans retour arrière
# du socle.
smoke_jupyterlite() {
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://127.0.0.1:3120/lab/index.html || true)"
  case "$code" in
    200) echo "— JupyterLite répond (HTTP 200)" ;;
    *) echo "JupyterLite ne répond pas (HTTP ${code:-—})." >&2 ;;
  esac
}

# **Typst entre dans l'image, il ne s'y monte pas.**
#
# Le binaire est autonome (statique, 56 Mo) : un `bind mount` marcherait, et
# c'est justement le problème — la version du poste changerait sous le
# conteneur sans qu'aucune bascule ait lieu, et le bulletin d'hier ne se
# recomposerait plus pareil. AGENTS.md le dit pour toutes les briques
# extérieures : la version est une contrainte. Copié dans l'image, il est
# épinglé avec elle, et un `rollback` le ramène avec le reste.
#
# Le contexte de build, c'est le dépôt : on l'y dépose sous `.build/`, qui est
# hors dépôt.
poser_typst() {
  typst_src="${TYPST_BIN:-/usr/local/bin/typst}"

  if [ ! -x "$typst_src" ]; then
    echo "typst introuvable ($typst_src). Le bulletin ne se composera pas." >&2
    return 1
  fi

  mkdir -p .build
  cp "$typst_src" .build/typst
  chmod 0755 .build/typst

  # La version et l'empreinte sont écrites à côté : une dérive se lit, elle ne
  # se devine pas.
  "$typst_src" --version > .build/typst.version
  sha256sum .build/typst | cut -d' ' -f1 > .build/typst.sha256

  echo "— typst posé dans le contexte ($(cat .build/typst.version), $(cut -c1-12 .build/typst.sha256)…)"
}

# **Une bascule ne laisse rien derrière elle** (incident du 28 sept., 0.10.1).
# Avant elle, chaque bascule orphelinait l'ancienne `prev` (502 Mo) et
# ajoutait ~1,6 Go de cache jamais repris : 128 Go en quatre jours. Le
# rollback n'a jamais besoin que de `prev` ; le reste s'efface, après une
# bascule saine seulement.
menage() {
  # Les images sans nom qu'aucun conteneur n'utilise. Pas seulement l'ancienne
  # `prev` : avec le magasin containerd (Docker 29), deux constructions au
  # contenu identique ont deux identifiants (l'index OCI porte ses
  # attestations), et le conteneur peut garder l'enveloppe d'avant — Compose
  # compare la configuration, pas l'index, et n'a rien à recréer (mesuré le
  # 28 sept.). L'image qu'un conteneur utilise n'est jamais effacée.
  local effacees
  effacees="$(docker image prune -f 2>/dev/null | grep -c '^deleted:' || true)"
  echo "— images orphelines effacées : ${effacees:-0}"
  # La garde du stockage (Sadik, 1ᵉʳ oct.) : ne garder que les images et le
  # cache des dernières 24 heures — voir scripts/purger-docker.sh.
  sh "$(dirname "$0")/purger-docker.sh" | sed 's/^/— /'
  echo "— cache de construction : $(docker system df --format '{{.Type}} {{.Size}}' | awk '/^Build/{print $3}')"
}

# **Les images construites à part ne se tirent d'aucun registre** (0.70.4) :
# JupyterLite et le relais, épinglés dans le compose avec `pull_policy:
# never`. Une étiquette absente arrête la bascule avant qu'elle touche au
# socle, et dit laquelle construire.
verifier_images() {
  local manquantes
  manquantes="$(docker compose -f "$COMPOSE" config --format json | python3 -c '
import json, sys
for s in json.load(sys.stdin)["services"].values():
    if s.get("pull_policy") == "never":
        print(s["image"])
' | while read -r image; do docker image inspect "$image" >/dev/null 2>&1 || echo "$image"; done)"
  if [ -n "$manquantes" ]; then
    echo "images absentes : $(echo $manquantes) — JupyterLite : scripts/construire-jupyterlite.sh." >&2
    return 1
  fi
}

basculer() {
  verifier_images || exit 1
  poser_typst
  echo "— l'image courante devient $PREV"
  docker tag "$IMAGE" "$PREV" 2>/dev/null || true
  # L'heure où elle l'est devenue : la purge lui laisse ses 24 heures à
  # partir d'ici, non de sa construction (0.70.4).
  mkdir -p "$ETAT" && date +%s > "$ETAT/prev-le"
  # Le commit en ligne devient celui de l'image précédente : un retour arrière le rétablit.
  [ -f "$ETAT/commit-en-ligne" ] && cp "$ETAT/commit-en-ligne" "$ETAT/commit-prev"
  echo "— build de $IMAGE ($(build_args_env))"
  # shellcheck disable=SC2086 : découpage voulu des BUILD_ARGS (K=V K2=V2)
  # TYPES_VERIFIES=1 : les gates viennent de passer le typecheck, `next build`
  # ne le refait pas (0.10.10 ; retirer l'argument le rétablit).
  docker build $(build_args_env) --build-arg TYPES_VERIFIES=1 -t "$IMAGE" .
  echo "— bascule du conteneur"
  docker compose -f "$COMPOSE" up -d
  attend_sante || { echo "échec — rollback." >&2; rollback; exit 1; }
  smoke || { echo "échec accueil — rollback." >&2; rollback; exit 1; }
  smoke_jupyterlite
  # Ce qui est en ligne : le point de départ des tests de la prochaine bascule.
  $GIT rev-parse HEAD > "$ETAT/commit-en-ligne"
  menage
  echo "— bascule terminée."
}

rollback() {
  docker tag "$PREV" "$IMAGE" 2>/dev/null || {
    echo "pas d'image précédente à restaurer." >&2
    exit 1
  }
  echo "— retour sur $PREV"
  if [ -f "$ETAT/commit-prev" ]; then cp "$ETAT/commit-prev" "$ETAT/commit-en-ligne"; else rm -f "$ETAT/commit-en-ligne"; fi
  docker compose -f "$COMPOSE" up -d
  attend_sante || exit 1
  echo "— rollback terminé."
}

case "${1:-}" in
  preflight) verif_local ;;
  status) docker compose -f "$COMPOSE" ps; docker images azcpge ;;
  rollback) rollback ;;
  # **Deux instructions, pas un `&&`.** `verif_local` sort déjà explicitement
  # (`|| exit 1`, ci-dessus) sur toute gate en échec ; un `&&` ici suggérerait
  # une branche sur code de retour qui n'a plus lieu d'être, et redonnerait
  # prise au même piège si une gate future oubliait son `|| exit 1`.
  "") verif_local; basculer ;;
  # La suite de tests entière, quels que soient les changements.
  --tout) TOUT=1; verif_local; basculer ;;
  --help|-h) usage ;;
  *) usage 1 ;;
esac