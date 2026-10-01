#!/bin/sh
# **Recopier les programmes officiels depuis azprose** (chantier 0.25.1).
#
# Le corpus est transcrit et vérifié dans azprose ; azcpge en garde une
# copie versionnée, telle quelle, dans `data/programmes/` (Sadik, 1ᵉʳ oct.).
# Ce script la remet à jour. Le guide de préparation (`README.md`) ne vient
# pas : il décrit les outils d'azprose, pas ceux d'ici.
#
#   importer-programmes.sh [dossier]     défaut : /home/ubuntu/corpus
set -eu
SOURCE="${1:-/home/ubuntu/corpus}"
CIBLE="$(dirname "$0")/../data/programmes"
[ -d "$SOURCE" ] || { echo "Pas de corpus en $SOURCE" >&2; exit 2; }
mkdir -p "$CIBLE"
rm -f "$CIBLE"/*.md
for f in "$SOURCE"/*.md; do
  [ "$(basename "$f")" = README.md ] && continue
  cp "$f" "$CIBLE/"
done
ls "$CIBLE"
