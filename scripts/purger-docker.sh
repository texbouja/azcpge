#!/bin/sh
# **La garde du stockage Docker** — règle de Sadik, 1ᵉʳ oct. 2026 : ne
# conserver que les images des dernières 24 heures.
#
# Deux choses grossissent sans fin : le cache de construction (99,7 Go le
# 1ᵉʳ oct., quand la règle précédente le bornait à 10 Go) et les images
# qu'aucun conteneur n'emploie plus. La borne en taille ne mordait pas : le
# magasin containerd compte « partagées » les couches communes à plusieurs
# entrées, et `--max-used-space` ne raisonne que sur le reste. La règle se
# tient désormais **en âge**, ce qu'aucun partage ne fausse.
#
# - le cache de construction : rien de plus de 24 heures ;
# - les images : celles qu'aucun conteneur — en marche ou arrêté —
#   n'emploie, construites il y a plus de 24 heures, s'effacent. Une image
#   employée ne s'efface jamais.
# - **les images protégées** restent, quel que soit leur âge : celles qu'un
#   service lance à la demande sans conteneur permanent — l'image de
#   compilation d'Overleaf (tex.mpstar.ma), qui naît et meurt à chaque
#   compilation. `IMAGES_PROTEGEES` les nomme, séparées par des espaces.
# - **`azcpge:prev`** vit 24 heures **depuis la bascule** qui l'a posée
#   (`AGENTS.md`) : son âge se lit dans l'heure que la bascule a notée, non
#   dans sa construction, qui peut dater de plusieurs jours (0.70.4).
#
# **Jamais les volumes** : `sis-sauvegardes` et `stalwart-sauvegardes` ne
# sont montés par aucun conteneur en marche ; Docker les compte récupérables.
#
# Docker en direct : sous `deploy` (la bascule), ou appelé par
# `sudo -u deploy` (le ménage du disque).
#
#   purger-docker.sh            purge
#   purger-docker.sh --dire     ce qui partirait, sans rien toucher
set -u
AGE="${PURGE_AGE:-24h}"
SECONDES=$((24 * 3600))
PROTEGEES="${IMAGES_PROTEGEES:-texlive/mpstar:TL2026}"
DIRE=0
[ "${1:-}" = "--dire" ] && DIRE=1

employees="$(docker ps -a --format '{{.Image}}' | sort -u)"
maintenant="$(date +%s)"
prev_le="$(cat "$(getent passwd deploy | cut -d: -f6)/.local/state/azcpge/prev-le" 2>/dev/null || echo 0)"

docker images --format '{{.Repository}}:{{.Tag}} {{.ID}} {{.CreatedAt}}' | while read -r nom id jour heure zone _; do
  echo "$employees" | grep -qxF "$nom" && continue
  echo "$employees" | grep -qxF "$id" && continue
  for p in $PROTEGEES; do [ "$nom" = "$p" ] && continue 2; done
  [ "$nom" = "azcpge:prev" ] && [ $((maintenant - prev_le)) -lt "$SECONDES" ] && continue
  cree="$(date -d "$jour $heure $zone" +%s 2>/dev/null || echo "$maintenant")"
  [ $((maintenant - cree)) -lt "$SECONDES" ] && continue
  if [ "$DIRE" = 1 ]; then
    echo "partirait : $nom"
  else
    # `<none>:<none>` s'efface par son identifiant ; une image nommée, par
    # son nom, pour ne pas emporter d'autres étiquettes du même contenu.
    if [ "$nom" = "<none>:<none>" ]; then docker rmi "$id" >/dev/null 2>&1; else docker rmi "$nom" >/dev/null 2>&1; fi && echo "effacée : $nom"
  fi
done

if [ "$DIRE" = 1 ]; then
  echo "— le cache de construction plus vieux que $AGE partirait aussi"
else
  docker builder prune -af --filter "until=$AGE" >/dev/null 2>&1 || true
fi
