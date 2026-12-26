#!/usr/bin/env bash
# Produit la copie corrigée <copie>_corrige.pdf à côté de la copie originale.
# Usage : scripts/correction/corriger.sh <copie>.pdf <donnees>.typ
# Le fichier de données importe "correction.typ" : il vit dans le même dossier
# que lui (une copie de ce gabarit à côté des données).
set -euo pipefail

ici=$(dirname "$(realpath "$0")")
copie=$(realpath "$1")
data=$(realpath "$2")
sortie="${copie%.pdf}_corrige.pdf"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

npages=$(pdfinfo "$copie" | awk '/^Pages:/ {print $2}')
pdftoppm -r 150 -jpeg -jpegopt quality=75 "$copie" "$tmp/p"

# Les polices de la correction, et elles seules : Fontin-BookSC, qui porte le
# même nom que Fontin-Book, mettrait tout le texte en petites capitales.
typst compile --root / --font-path "$ici/polices" \
  --input pages="$tmp" --input npages="$npages" \
  "$data" "$tmp/sortie.pdf" 2> "$tmp/typst.log" || { cat "$tmp/typst.log" >&2; exit 1; }

# Une police introuvable n'arrête pas Typst : un avertissement est une faute.
if grep -q "warning" "$tmp/typst.log"; then
  cat "$tmp/typst.log" >&2
  echo "Avertissement de Typst : copie non produite." >&2
  exit 1
fi

for p in Fontin-Regular Euler-Math; do
  pdffonts "$tmp/sortie.pdf" | grep -q "$p" || { echo "Police absente du PDF : $p" >&2; exit 1; }
done

# Une copie refusée laisse en place celle d'avant.
mv "$tmp/sortie.pdf" "$sortie"
echo "Copie corrigée : $sortie"
