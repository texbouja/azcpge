#!/usr/bin/env bash
# Remet les pages du scan dans l'ordre du livret (0.99, lot 10).
#
#   ./ordonner.sh 1,2,3,4,23,5,18,…
#
# L'ordre se lit sur les numéros imprimés en bas des pages du livret, jamais
# sur les questions : chaque nombre est une page du PDF tel que déposé, dans
# l'ordre où elle doit venir. Toutes les pages, chacune une fois. Le scan
# déposé est gardé dans `scan-depose.pdf` ; un second appel repart de lui.
set -euo pipefail

[ $# -eq 1 ] || { echo "usage : ./ordonner.sh 1,2,3,…" >&2; exit 1; }
[ -f scan-depose.pdf ] || cp scan.pdf scan-depose.pdf
n=$(pdfinfo scan-depose.pdf | awk '/^Pages:/ {print $2}')

IFS=, read -ra ordre <<< "$1"
[ "${#ordre[@]}" -eq "$n" ] || { echo "il faut les $n pages, il y en a ${#ordre[@]}" >&2; exit 1; }
vues=" "
for p in "${ordre[@]}"; do
  [[ "$p" =~ ^[0-9]+$ ]] && [ "$p" -ge 1 ] && [ "$p" -le "$n" ] || { echo "page $p : hors de 1…$n" >&2; exit 1; }
  [[ "$vues" != *" $p "* ]] || { echo "page $p : deux fois" >&2; exit 1; }
  vues+="$p "
done

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pdfseparate scan-depose.pdf "$tmp/p-%d.pdf"
pages=()
for p in "${ordre[@]}"; do pages+=("$tmp/p-$p.pdf"); done
pdfunite "${pages[@]}" "$tmp/scan.pdf"
mv "$tmp/scan.pdf" scan.pdf
echo "$1" > ordre
echo "scan.pdf : $n pages dans l'ordre du livret"
