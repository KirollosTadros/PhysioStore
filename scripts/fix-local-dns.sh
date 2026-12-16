#!/bin/sh
# Local-only workaround. If the host network adds a DNS search domain that
# never answers (e.g. "search home"), the local Supabase gateway (Kong) tries
# "<service>.home" first and waits ~4 s every few seconds. This removes the
# search line inside the physio-store Kong container only. Re-run after
# `npx supabase start` recreates the containers.
set -e
C=supabase_kong_physio-store
docker exec -u 0 "$C" sh -c "grep -v '^search ' /etc/resolv.conf > /tmp/r && cat /tmp/r > /etc/resolv.conf"
# Reload with the CLI's own nginx template: a plain `kong reload` drops the
# server on port 8088 that serves the custom auth email templates.
docker exec "$C" kong reload --nginx-conf /home/kong/custom_nginx.template >/dev/null
echo "Removed DNS search domain in $C"
