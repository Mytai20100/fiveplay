# FivePlay portal

Ad-stripped copy of the fiveplay.lol hub. The game payloads (53 GB) live only on
the machine that serves them; this repo ships the portal and its static-host build.

## Static hosts

- **GitHub Pages** — enabled, built by `.github/workflows/pages.yml` on every push to `main`.
- **Cloudflare Pages** — connect this repo in the dashboard:
  build command `node build-public.mjs`, output directory `public`, no env needed.

`build-public.mjs` writes `public/` (8.5 MB): relative asset paths so `/<repo>/`
works, plus `window.FP_DEPLOY` from the `FIVEPLAY_URLS` repo variable:

```
{"8099":"https://gtav.example.com","8100":"https://vc.example.com","8101":"https://gtav1.example.com","8102":"https://gta4.example.com","8103":"https://gtasa.example.com","8104":"https://gta3.example.com"}
```

Without it the cards fall back to `http://<current host>:<port>` (LAN mode).

## Local (LAN) mode

```sh
./serve-all.sh   # portal :8105, GTAV :8099, VC :8100, GTAV1 :8101, GTA4 :8102, GTASA :8103, GTA3 :8104
```
