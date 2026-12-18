#!/bin/sh
# Päivittäinen varmuuskopio. Lisää palvelimen crontabiin esim.:
#   30 2 * * * /opt/moottorihuolto/deploy/backup.sh >> /var/log/moottorihuolto-backup.log 2>&1
set -e
cd "$(dirname "$0")"
docker compose exec -T app node scripts/backup.mjs /data/backups
