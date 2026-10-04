#!/bin/sh
# **Les tâches planifiées, posées depuis le dépôt** (0.10.5, I4).
#
# Une minuterie systemd par tâche, sous `ubuntu` : les unités vivent dans
# `exploitation/taches/`, liées ici, et survivent à une migration de machine.
# Leurs journaux vont à journald, qui les tourne
# (`journalctl --user -u azcpge-<tâche>`) ; un échec sonne sur le téléphone
# (`azcpge-echec@`).
#
# **Basculement, pas coexistence** : la crontab est retirée dans le même
# passage que les minuteries s'allument — sinon chaque rappel partirait deux
# fois. Elle est gardée sous ~/.local/state/azcpge/ pour un retour arrière
# (`crontab <ce fichier>`, puis `poser-les-taches.sh --retirer`).
#
#   poser-les-taches.sh            pose, ou reprend après un changement d'unité
#   poser-les-taches.sh --retirer  éteint et délie toutes les minuteries
set -eu
ICI="$(cd "$(dirname "$0")" && pwd)"
UNITES="$ICI/../exploitation/taches"
ETAT="$HOME/.local/state/azcpge"

if [ "${1:-}" = "--retirer" ]; then
  for t in "$UNITES"/*.timer; do systemctl --user disable --now "$(basename "$t")" || true; done
  for u in "$UNITES"/*; do rm -f "$HOME/.config/systemd/user/$(basename "$u")"; done
  systemctl --user daemon-reload
  exit 0
fi

# Sans *linger*, le gestionnaire systemd de l'utilisateur s'arrête avec sa
# dernière session, et les tâches avec lui.
if [ "$(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null)" != "yes" ]; then
  echo "Linger éteint pour $(id -un) : à poser une fois, par root — loginctl enable-linger $(id -un)" >&2
  exit 1
fi

for u in "$UNITES"/*.service "$UNITES"/*.timer; do
  systemctl --user link --force "$(cd "$(dirname "$u")" && pwd)/$(basename "$u")" >/dev/null
done
systemctl --user daemon-reload

if crontab -l >/dev/null 2>&1; then
  mkdir -p "$ETAT"
  crontab -l > "$ETAT/crontab-avant-0.10.5"
  crontab -r
  echo "crontab retirée, gardée dans $ETAT/crontab-avant-0.10.5"
fi

for t in "$UNITES"/*.timer; do systemctl --user enable --now "$(basename "$t")" >/dev/null; done
systemctl --user list-timers 'azcpge-*' --no-pager
