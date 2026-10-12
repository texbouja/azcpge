#!/bin/sh
# **Les comptes Overleaf des élèves, créés d'avance** (chantier 0.07.1, lot 4).
#
# Overleaf ne crée aucun compte de lui-même (0.15 § 7, seconde barrière) ; le
# socle ne peut rien créer dans Overleaf (un autre conteneur). Chaque minute,
# la machine fait le pont :
#
#   1. le socle dit quels élèves accordés n'ont pas encore de compte
#      (tâche `overleaf-a-creer`) ;
#   2. le compte se crée dans Overleaf, sans mot de passe, par la fonction même
#      que son module OIDC appellerait (`UserCreator.createNewUser`) ; à la
#      première connexion, Overleaf le rattache à l'élève par son adresse ;
#   3. le socle le note et écrit à l'élève (tâche `overleaf-cree`).
#
# Sous `ubuntu` (le secret des tâches) ; le conteneur se joint par `deploy`.
# Rien à faire : rien ne s'affiche.
set -eu
ICI="$(cd "$(dirname "$0")" && pwd)"
TAB="$(printf '\t')"

LISTE=$("$ICI/tache-du-socle.sh" overleaf-a-creer | grep "$TAB" || true)
[ -n "$LISTE" ] || exit 0

DEDANS='
const web = "/overleaf/services/web/app/src";
let texte = "";
for await (const m of process.stdin) texte += m;
const e = JSON.parse(texte);
const { db } = await import(web + "/infrastructure/mongodb.mjs");
const { default: UserCreator } = await import(web + "/Features/User/UserCreator.mjs");
if (await db.users.findOne({ email: e.email })) console.log("@@existe");
else {
  await UserCreator.promises.createNewUser({ email: e.email, first_name: e.prenom, last_name: e.nom, isAdmin: false, holdingAccount: false, analyticsId: crypto.randomUUID() });
  console.log("@@cree");
}
process.exit(0);
'

printf '%s\n' "$LISTE" | while IFS="$TAB" read -r adresse prenom nom; do
  # python3 du système : un service systemd ne voit pas le node de nvm.
  json=$(python3 -c 'import json, sys; print(json.dumps({"email": sys.argv[1], "prenom": sys.argv[2], "nom": sys.argv[3]}))' "$adresse" "$prenom" "$nom")
  sortie=$(printf '%s' "$json" | sudo -u deploy -- docker exec -i -w /overleaf/services/web overleaf node --input-type=module -e "$DEDANS" | grep '^@@' || true)
  case "$sortie" in
    @@cree|@@existe) ;;
    *) echo "✗ $adresse : Overleaf n'a pas créé le compte" >&2; exit 1 ;;
  esac
  encodee=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$adresse")
  "$ICI/tache-du-socle.sh" overleaf-cree --pour-de-vrai "adresse=$encodee"
  echo "$adresse : ${sortie#@@}"
done
