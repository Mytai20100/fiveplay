# fiveplay / games — quick guide

`games/` holds the seven ad-stripped FivePlay clones, ~72 GiB total. **Not in git** (GitHub
rejects files over 100 MiB and caps repo storage around 5 GB) — it only exists on this machine.

```
games/GTAV/          GTA V (WebGPU)        17.0 GiB   12 221 files
games/GTAV_v4/       GTA V v4 (WebRTC MP)  22.3 GiB    5 980 files
games/GTAV_legacy/   GTA V v1              19.6 GiB    5 889 files
games/GTA4/          GTA IV                 7.4 GiB      335 files  (incl. 7.8 GB iso)
games/GTASA/         GTA San Andreas        4.2 GiB       39 files  (incl. 4.5 GB iso)
games/Vicecity/      GTA Vice City          0.5 GiB   10 850 files
games/GTAIII/        GTA III                0.3 GiB      207 files
```

`games.manifest.json` records file count, bytes and port per game (sanity check: `du -sb games/*`).

## Restore / rebuild the payloads

Data repo: **https://gitlab.com/Mytai20100/fiveplay_data**

```sh
git clone https://gitlab.com/Mytai20100/fiveplay_data.git && cd fiveplay_data
sha256sum -c payload.sha256
cat payload/GTAIII.tar.part-*   | tar -C /mnt/hdd/fiveplay/games -xf -
cat payload/Vicecity.tar.part-* | tar -C /mnt/hdd/fiveplay/games -xf -
node clone-games.mjs GTA4 GTASA GTAV GTAV_legacy GTAV_v4   # large five: crawl upstream again, ads stripped
```

Verify nothing is missing: `cd games/GTA4 && find . -type f -printf '%s %P\n' | sort -k2 | diff - ../../fiveplay_data/GTA4.files.txt`

## Run

```sh
./serve-all.sh
```
| port | serves |
|---|---|
| 8105 | portal (`index.html`) |
| 8099 | GTAV |
| 8100 | Vicecity |
| 8101 | GTAV_legacy |
| 8102 | GTA4 |
| 8103 | GTASA |
| 8104 | GTAIII |
| 8106 | GTAV_v4 |

On the LAN: `http://<this-machine-ip>:8105/`. Each game needs its own port because the
engines request absolute paths (`/build/package/...`) and would collide on one root.

## Public access

The static portal is already deployed: <https://mytai20100.github.io/fiveplay/>.
Games cannot go on a static host, so expose them through the tunnel that ships here:

```sh
./tunnel.sh            # prints public URLs for all seven ports
```

## Notes

- Ads are stripped from every HTML page (`monetag`, `quge5.com`, `alwingulla.com` + the inline
  loader). Check: `grep -rE 'monetag|quge5|alwingulla' games/*/index.html games/*/game.html`.
- The two 404s are upstream, not clone defects: `GTA4/wgsl/0000000000000000.wgsl`,
  `GTASA/audio-tap.js`; `Vicecity` misses `infurnus.dff` / `infernus.txd` (404 upstream too).
- `Vicecity/serve.mjs` warms `/vcsky/*` assets from `vc.fiveplay.lol` and caches them —
  first play needs network, after that it runs offline.
- `/mnt/hdd` is exfat: node can only write when the mount says so
  (`sudo mount -o remount,uid=1000,gid=1000 /mnt/hdd`).
- `GTAV_v4/serve.mjs` proxies `/rv` to `https://v4.fiveplay.lol` so the clone joins the real
  multiplayer servers (the rendezvous is PHP on the upstream host, plain HTTP + CORS, no
  WebSocket). It also rewrites the page's `LOCAL_PAGE` to false, because a localhost page would
  otherwise drop the rendezvous URL and look for a dev relay at `ws://127.0.0.1:8787`. Point it
  elsewhere with `V4_UPSTREAM=https://... node serve.mjs 8106`.
