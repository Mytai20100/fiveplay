# fiveplay / games — hướng dẫn nhanh

`games/` chứa 6 bản clone FivePlay đã bỏ quảng cáo, tổng ~49 GB. **Không nằm trong git**
(GitHub chặn file >100 MiB, repo giới hạn ~5 GB) — chỉ nằm trên máy chủ này.

```
games/GTAV/          GTA V (WebGPU)        17.0 GiB   12 221 file
games/GTAV_legacy/   GTA V v1               19.6 GiB    5 889 file
games/GTA4/          GTA IV                  7.4 GiB      335 file  (gồm iso 7.8 GB)
games/GTASA/         GTA San Andreas         4.2 GiB       39 file  (gồm iso 4.5 GB)
games/Vicecity/      GTA Vice City           0.5 GiB   10 850 file
games/GTAIII/        GTA III                 0.3 GiB      207 file
```

`games.manifest.json` ghi số file/byte/port của từng bản (kiểm tra: `du -sb games/*`).

## Khôi phục / dựng lại dữ liệu

Repo dữ liệu: **https://gitlab.com/Mytai20100/fiveplay_data**

```sh
git clone https://gitlab.com/Mytai20100/fiveplay_data.git && cd fiveplay_data
sha256sum -c payload.sha256
cat payload/GTAIII.tar.part-*   | tar -C /mnt/hdd/fiveplay/games -xf -
cat payload/Vicecity.tar.part-* | tar -C /mnt/hdd/fiveplay/games -xf -
node clone-games.mjs GTA4 GTASA GTAV GTAV_legacy   # 4 bản lớn: crawl lại từ upstream rồi strip ads
```

Kiểm tra đủ file: `cd games/GTA4 && find . -type f -printf '%s %P\n' | sort -k2 | diff - ../../fiveplay_data/GTA4.files.txt`

## Chạy

```sh
./serve-all.sh
```
| port | nội dung |
|---|---|
| 8105 | portal (`index.html`) |
| 8099 | GTAV |
| 8100 | Vicecity |
| 8101 | GTAV_legacy |
| 8102 | GTA4 |
| 8103 | GTASA |
| 8104 | GTAIII |

Truy cập LAN: `http://<ip-máy-này>:8105/`. Mỗi game cần port riêng vì engine gọi
đường dẫn tuyệt đối (`/build/package/...`).

## Public ra internet

Portal tĩnh đã deploy: <https://mytai20100.github.io/fiveplay/>.
Game không đưa lên static host được, nên expose bằng tunnel có sẵn trên máy:

```sh
./tunnel.sh            # in ra URL công khai cho cả 7 cổng
```

## Ghi chú

- Ads đã bỏ khỏi mọi trang HTML (`monetag`, `quge5.com`, `alwingulla.com` + loader inline).
  Kiểm tra: `grep -rE 'monetag|quge5|alwingulla' games/*/index.html games/*/game.html`.
- 2 file 404 là của upstream, không phải clone: `GTA4/wgsl/0000000000000000.wgsl`,
  `GTASA/audio-tap.js`; `Vicecity` thiếu `infurnus.dff` / `infernus.txd` (upstream cũng 404).
- `Vicecity/serve.mjs` tự tải bù asset `/vcsky/*` từ `vc.fiveplay.lol` rồi cache lại —
  lần đầu chơi cần mạng, sau đó chạy offline.
- Ổ `/mnt/hdd` là exfat: phải mount bằng `uid=1000` thì node mới ghi được cache
  (`sudo mount -o remount,uid=1000,gid=1000 /mnt/hdd`).
