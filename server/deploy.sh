#!/bin/sh
# Copié sur la VM dans /home/ubuntu/gta-deploy.sh. La clé de déploiement GitHub est limitée à ce script
# (authorized_keys : restrict,command="/home/ubuntu/gta-deploy.sh" ssh-ed25519 ...).
# Reçoit le dossier server/ en tar.gz sur l'entrée standard, puis reconstruit et relance le conteneur.
set -e
mkdir -p /home/ubuntu/gta-relay
cd /home/ubuntu/gta-relay
tar -xzf -
docker compose up -d --build
echo "gta-relay déployé"
