# Content sources for a first real pack

Checked on 2026-11-24 by web search. **Verify the licence on each item's own page before
adding it**: collections mix licences.

| Source | What | Licence (as published) | Notes |
|---|---|---|---|
| Kiwix library (library.kiwix.org) | Burmese Wikipedia, Wiktionary etc. as `.zim` | CC BY-SA (Wikipedia) | Use `kind: "zim"`. Take the exact file name from the library page, then run `node scripts/pin-source.js` to pin the checksum. |
| StoryWeaver (storyweaver.org.in) | Children's storybooks, many languages incl. Burmese translations | CC BY 4.0 | Download as PDF/ePub per book; credit author, illustrator, translator and Pratham Books. |
| Let's Read (The Asia Foundation) | Burmese children's books, incl. 15 made with Third Story Project | CC BY-NC 4.0 for those titles | Non-commercial: the builder flags these. Check each title. |
| Kolibri Library (Learning Equality) | Khan Academy Burmese channel and others | Per item; Khan Academy is CC BY-NC-SA | Not directly usable yet: see ROADMAP. CC BY-NC-SA is not in the allow list today. |
| F-Droid | Open-source Android apps (Kiwix reader, a PDF reader, a Unicode keyboard) | Per app (GPL, Apache...) | Use `kind: "apk"`, pin the checksum F-Droid publishes, add `source_code`. |
| Hesperian, WHO, UNICEF Myanmar | Health booklets | **Not open by default** | Needs written permission: use `license: "permission"` with a `proof` note, or leave out. |

## Starter pack

`packs/starter/pack.json` is a real, buildable pack (about 925 MB):

| Item | File | Size | Licence |
|---|---|---|---|
| Wikipedia in Burmese, text only | `wikipedia_my_all_nopic_2026-10.zim` (Kiwix) | 717 MB | CC BY-SA 4.0 |
| Wiktionary in Burmese | `wiktionary_my_all_nopic_2026-10.zim` (Kiwix) | 72 MB | CC BY-SA 4.0 |
| PhET science and maths simulations in Burmese | `phet_my_all_2026-11.zim` (Kiwix) | 19 MB | CC BY 4.0 |
| Kiwix 4.0.1 reader, Android 7.1 and newer | `org.kiwix.kiwixmobile.standalone-4.0.1.apk` | 99 MB | GPL-3.0, source linked |
| Kiwix 3.7.1 reader, Android 5 to 7.0 | `kiwix-3.7.1.apk` | 62 MB | GPL-3.0, source linked |
| The nine survival lessons | built in | small | CC0 |

Every download is pinned to a SHA-256: the `.zim` values are the ones Kiwix publishes next to
the files; the two apps' were computed from downloads whose MD5 matched the ones Kiwix publishes.
The build stops if a file ever differs.

```bash
node bin/openpack.js build packs/starter --key keys/openpack.key   # downloads about 970 MB the first time
```

Things to know:

- Two readers are included because Kiwix 4 needs Android 7.1. Kiwix 3.7.1 is the newest release
  that still installs on Android 5 to 7.0. It has not been tried here against these 2026 files.
  Android 4.4 has no Kiwix that reads today's files; there the encyclopedia can be read in a
  browser from a laptop running the server with kiwix-serve.
- Not included, and why: Burmese children's storybooks on StoryWeaver and Let's Read (40 titles
  found) cannot be downloaded without an account and their licence is set per title, so each needs
  a person to download it and note its licence. No openly licensed Burmese health booklet was
  found; WHO, UNICEF and Hesperian material needs written permission.
- Kiwix replaces these files every few months and removes old ones. When the build reports a
  missing file, look up the new date at download.kiwix.org/zim/wikipedia/, change the two URLs,
  and run `node scripts/pin-source.js packs/starter/pack.json` to take the new published checksums.
- With pictures: `wikipedia_my_all_maxi_2026-10.zim` (1.03 GB,
  sha256 `f1b3db1d41458d3c73f99413d2c221e1a8a9fbdee2852ff951bbbf3f4fc9f573`).
- Do not build this pack into the Android app: it would take its size twice on the phone. Build the
  app with a small pack, and pass this one on as a pack `.zip` or phone to phone.
