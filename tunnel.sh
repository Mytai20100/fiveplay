#!/bin/sh
# Public URL for the local servers via a quick Cloudflare tunnel (no account needed).
# One tunnel per port; feed the printed map to FIVEPLAY_URLS so the portal links to them.
cd "$(dirname "$0")" || exit 1
P="8099:GTAV 8100:Vicecity 8101:GTAV_legacy 8102:GTA4 8103:GTASA 8104:GTAIII 8105:portal 8106:GTAV_v4"
for e in $P; do
  p=${e%%:*}
  ( cloudflared tunnel --url "http://localhost:$p" --no-autoupdate >"/tmp/tunnel-$p.log" 2>&1 & )
done
# cloudflared prints the public hostname once the tunnel is up
for i in $(seq 1 40); do
  n=0
  for e in $P; do
    p=${e%%:*}
    grep -q 'trycloudflare\.com' "/tmp/tunnel-$p.log" 2>/dev/null && n=$((n+1))
  done
  [ "$n" -eq 8 ] && break
  sleep 3
done
for e in $P; do
  p=${e%%:*}; name=${e#*:}
  printf '%-12s %s\n' "$name" "$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "/tmp/tunnel-$p.log" | head -1)"
done
echo
echo 'Set this so the portal cards point at the tunnels:'
printf 'gh variable set FIVEPLAY_URLS -R Mytai20100/fiveplay -b %s\n' "$(
  for e in $P; do
    p=${e%%:*}
    [ "$p" = 8105 ] && continue
    printf '"%s":"%s",' "$p" "$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "/tmp/tunnel-$p.log" | head -1)"
  done | sed 's/,$//;s/^/{/;s/$/}/')"
echo 'gh workflow run pages.yml -R Mytai20100/fiveplay'
