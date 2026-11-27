# QR Code Studio

A small static website for designing a **static** QR code for a portfolio link. The URL is written directly into the code, with no redirect service in between, so the code never expires and never costs anything.

Everything runs in the browser. There is no backend, no database and no build step, and it is hosted for free on GitHub Pages.

## Using it

1. Paste the link into **URL to encode**, or tap one of the quick links. Links should start with `https://`.
2. Pick a colour preset, or set the dot, corner, background and optional gradient colours yourself.
3. Choose the dot style, the corner frame and centre shapes, and the quiet-zone margin.
4. Optionally upload a logo or photo for the centre. Error correction switches to **H** automatically while a logo is present (it is **Q** otherwise).
5. Watch the warnings under the preview: low contrast, light-on-dark codes and logos over 35% can stop some phones from scanning.
6. Download a 2048×2048 PNG or an SVG, or copy the SVG to the clipboard. Files are named after the link's host, for example `qr-behindthereels-co.png`.

Your last link and settings are remembered in the browser through `localStorage`.

Before printing, scan the final file with two different phones and print it at least 2 cm wide on business cards.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup |
| `style.css` | Styles, including light/dark mode and the mobile layout |
| `app.js` | Controls, live preview, warnings and export |
| `vendor/qr-code-styling.js` | [qr-code-styling](https://www.npmjs.com/package/qr-code-styling) v1.9.2, vendored so the site never depends on a CDN |

## Running locally

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Updating

Edit the files and push to `main`. GitHub Pages redeploys automatically within a minute or two.

- **Quick-link buttons:** edit the `.chip` buttons in `index.html`.
- **Default link:** change `DEFAULT_URL` in `app.js`.
- **Colour presets:** edit `PRESETS` in `app.js`.

To upgrade the QR library, install the new version and copy it over the vendored file:

```sh
npm install qr-code-styling@<version> --save-exact
cp node_modules/qr-code-styling/lib/qr-code-styling.js vendor/
```

`node_modules/` is git-ignored, and only the copied file in `vendor/` is committed.
