#!/bin/sh
# Serves the portal (:8105) and every clone in games/ — one port each, because the
# engines request absolute paths like /build/package/... and would collide.
cd "$(dirname "$0")" || exit 1
start() {
  fuser -k "$2/tcp" 2>/dev/null
  log="/tmp/$(echo "$1" | tr / _).log"
  ( cd "$1" && setsid node serve.mjs "$2" >"$log" 2>&1 & )
  printf '%s -> http://localhost:%s/\n' "$1" "$2"
}
start .              8105
start games/GTAV     8099
start games/Vicecity 8100
start games/GTAV_legacy 8101
start games/GTA4     8102
start games/GTASA    8103
start games/GTAIII   8104
start /mnt/idk/GTAV_v4  8106
