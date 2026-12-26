#!/usr/bin/env bash
# Corrige une copie scannée par une instance de Claude Code (0.99, lot 3).
#
#   scripts/correction/copie.sh <scan.pdf> <dossier-de-travail> <dossier-du-devoir>
#
# Le dossier du devoir porte `sujet/` (sujet.ts, élèves compris) et
# `devoir.json`. Le dossier de travail reçoit tout ce qu'il faut à
# l'instance, et elle n'agit que là. À la fin : `etat` vaut `corrigee`, ou
# `a-reprendre` suivi de la raison ; `scan_corrige.pdf` et `verdict.json`
# ne sont acceptés qu'après contrôle.
set -euo pipefail

ici=$(dirname "$(realpath "$0")")
scan=$(realpath "$1")
travail=$(realpath -m "$2")
devoir=$(realpath "$3")

mkdir -p "$travail/lecture"
cp "$scan" "$travail/scan.pdf"
basename "$scan" .pdf > "$travail/nom-du-fichier.txt"
rm -rf "$travail/sujet"
cp -r "$devoir/sujet" "$travail/sujet"
cp "$devoir/devoir.json" "$ici/GUIDE_CORRECTION.md" "$ici/correction.typ" "$travail/"
ln -sf "$ici/corriger.sh" "$travail/corriger.sh"
ln -sf "$ici/ordonner.sh" "$travail/ordonner.sh"
rm -f "$travail/etat" "$travail/scan-depose.pdf" "$travail/ordre"

cd "$travail"
debut=$(date +%s)
# L'instance : le dossier courant, ces outils-là, aucun serveur MCP, aucune session gardée.
claude -p "$(cat "$ici/consigne.md")" \
  --permission-mode dontAsk \
  --allowedTools Read Write Edit Glob Grep "Bash(pdftoppm:*)" "Bash(pdfinfo:*)" "Bash(pdffonts:*)" "Bash(pdftotext:*)" "Bash(./corriger.sh:*)" "Bash(./ordonner.sh:*)" "Bash(mkdir:*)" "Bash(ls:*)" \
  --strict-mcp-config --no-session-persistence \
  --output-format json > claude.json 2> claude.err || true
echo "durée : $(( $(date +%s) - debut )) s" > duree

refus() { echo "a-reprendre : $1" > etat; echo "$travail : à reprendre — $1" >&2; exit 2; }

[ -s copie.typ ] || refus "pas de copie.typ"
[ -s verdict.json ] || refus "pas de verdict.json"
# Un scan remis en ordre garde toutes ses pages.
if [ -f scan-depose.pdf ]; then
  [ "$(pdfinfo scan.pdf | awk '/^Pages:/ {print $2}')" = "$(pdfinfo scan-depose.pdf | awk '/^Pages:/ {print $2}')" ] || refus "le scan remis en ordre n'a plus ses pages"
fi

# Le verdict contre le barème et la liste des élèves.
python3 -I - "$travail" <<'PY' || refus "$(cat controle.err)"
import json, sys, os
t = sys.argv[1]
err = open(os.path.join(t, 'controle.err'), 'w')
def faute(m):
    err.write(m); err.close(); sys.exit(1)
v = json.load(open(os.path.join(t, 'verdict.json')))
b = json.load(open(os.path.join(t, 'sujet', 'bareme.json')))
e = json.load(open(os.path.join(t, 'sujet', 'eleves.json')))
qs = [q['question'] for q in b['questions']]
ns = v.get('notes', [])
if [n.get('question') for n in ns] != qs: faute('les questions du verdict ne sont pas celles du barème')
for n, q in zip(ns, b['questions']):
    p = n.get('points')
    if n.get('bareme') != q['points']: faute(f"{q['question']} : barème {n.get('bareme')} au lieu de {q['points']}")
    if not isinstance(p, (int, float)) or p < 0 or p > q['points'] or (p * 2) != int(p * 2): faute(f"{q['question']} : {p} points")
s = sum(n['points'] for n in ns)
if abs(s - v.get('total', -1)) > 1e-9: faute(f'total {v.get("total")} au lieu de {s}')
el = v.get('eleve') or {}
if el.get('sur'):
    if el.get('id') not in {x['id'] for x in e}: faute("élève absent de la liste")
else:
    faute('élève à confirmer : ' + '; '.join(v.get('a_verifier') or ['lecture incertaine']))
open(os.path.join(t, 'total'), 'w').write(f"{s:g}\n")
PY

# La compilation finale, et la note de la fiche contre celle du verdict.
./corriger.sh scan.pdf copie.typ > /dev/null 2> compile.err || refus "compilation : $(tail -3 compile.err)"
total=$(cat total)
# La fiche tient sur plusieurs pages quand le barème est long : la note se cherche dans tout le PDF.
fiche=$(pdftotext scan_corrige.pdf - | tr -s ' \n' ' ' | grep -oE "Note globale : [0-9]+([,.][0-9]+)? / [0-9]+" | head -1 || true)
[ -n "$fiche" ] || refus "pas de note globale sur la fiche"
[ "$(echo "$fiche" | sed -E 's/Note globale : ([0-9,.]+) .*/\1/; s/,/./')" = "$total" ] || refus "la fiche dit « $fiche », le verdict $total"

echo corrigee > etat
echo "$travail : corrigée — $fiche"
