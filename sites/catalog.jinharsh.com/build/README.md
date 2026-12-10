# Joining the hub's files (build/)

The catalogue pages load **joined copies** of the scripts and styles from `dist/`, not the files in `js/` and `css/`.
A phone far from the server waits for each file in turn. Twenty-five small files made a scanned QR code take
several seconds longer than one big file does.

**After you change anything in `js/`, `css/app.css|view.css|hub.css`, `vendor/jinharsh-ui.css|js` or `js/theme-boot.js`:**

```
cd sites/catalog.jinharsh.com/build
npm install          # once
node bundle.mjs      # makes dist/ again and fills in index.html's "bundle" parts
```

Commit `dist/` and `index.html` together with your change. `node bundle.mjs --check` says whether they are up to date.

- Keep editing `js/` and `css/`. The Team Portal (`team.html`, `team/`) still loads some of them directly.
- `index.html`: only the parts between `bundle:` markers are written by the script. Everything else is edited by hand.
- The PDF reader's library (`vendor/pdfjs/`) is not joined. It is big and only fetched when someone reads.
