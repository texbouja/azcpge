#!/usr/bin/env bash
# Pose (ou retire) une image des documents du centre (0.04.6) dans le volume
# que le socle lit en lecture seule : les logos et le filigrane des PDF.
#
#   scripts/poser-une-image-du-centre.sh <nom> < fichier.svg
#   scripts/poser-une-image-du-centre.sh --retirer <nom>
#   scripts/poser-une-image-du-centre.sh --lister
#
# <nom> est neutre : logo-gauche, logo-droite, logo, filigrane. Le gabarit
# place deux logos de part et d'autre, un seul du côté que son nom dit,
# `logo` à gauche à défaut ; le filigrane en bas à droite.
#
# Le volume n'est pas servi par nginx : les documents internes portent un logo
# que le dehors ne voit pas. Le fichier arrive par l'entrée standard — celui
# qui lance le script le lit, `deploy` n'a pas à lire son dossier.
#
# Sous `deploy`, qui tient Docker (AGENTS.md). Effet immédiat : la composition
# relit le dossier à chaque document, sans bascule.
set -euo pipefail

VOLUME=azcpge_azcpge-marque-documents
IMAGE=azcpge:latest
NOMS="logo-gauche logo-droite logo filigrane"

dans_le_volume() {
  docker run --rm -i --network none --user 0 --entrypoint sh -v "$VOLUME:/d" "$IMAGE" -c "$1"
}

case "${1:-}" in
  --lister)
    dans_le_volume 'ls -l /d'
    ;;
  --retirer)
    nom="${2:-}"
    [[ " $NOMS " == *" $nom "* ]] || { echo "nom inconnu : '$nom' (attendus : $NOMS)" >&2; exit 2; }
    dans_le_volume "rm -f /d/$nom.svg"
    echo "retiré : $nom.svg"
    ;;
  "" | -*)
    sed -n '2,14p' "$0" >&2
    exit 2
    ;;
  *)
    nom="$1"
    [[ " $NOMS " == *" $nom "* ]] || { echo "nom inconnu : '$nom' (attendus : $NOMS)" >&2; exit 2; }
    # Une SVG, et rien d'autre : le gabarit la lit comme telle.
    dans_le_volume "cat > /d/.$nom.svg && grep -q '<svg' /d/.$nom.svg && mv /d/.$nom.svg /d/$nom.svg && chmod 644 /d/$nom.svg || { rm -f /d/.$nom.svg; echo 'pas une SVG' >&2; exit 1; }"
    echo "posé : $nom.svg"
    ;;
esac
