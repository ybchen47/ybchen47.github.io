# CHEN Yibo (陳毅博)

[Academic homepage](https://ybchen47.github.io/) · [Curriculum vitae](https://ybchen47.github.io/cv.pdf)

## Layout

The academic homepage lives in `index.html`. Keep `cv.pdf` and `favicon.ico` at the root so existing URLs remain valid. The homepage scripts, shared styling and site icon live in `assets/`.

[Mathpron](https://ybchen47.github.io/mathpron/) is a public pronunciation dictionary linked from the main navigation and Resources. Its standalone web assets live under `mathpron/`. The original [Mathpron snapshot](https://github.com/ssunqf/mathpron.github.io/tree/7bc4e76a8a00a05b8d2dd45504292e4f198648a7) supplied the dictionary entries and most synthesized recordings; all 10 original Forvo-sourced clips (and 1 unreferenced legacy recording) have been replaced with newly synthesized audio. The redesigned interface includes inline audio, keyboard navigation and a generated Gauss illustration. The original project’s licensable content and adaptations thereof are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [credits and licenses](https://ybchen47.github.io/mathpron/#About), [software license](mathpron/LICENSE), [font notices](mathpron/fonts/OFL.txt) and [jQuery license](mathpron/jquery-license.txt).

[CUHK 3D Campus Map](https://ybchen47.github.io/cuhk-map/) is an interactive 3D terrain and campus map of The Chinese University of Hong Kong linked from Resources. Its standalone web assets live under `cuhk-map/`. See [cuhk-map/README.md](cuhk-map/README.md) for its performance budgets (initial download ≤ 650 KB gzip, mobile 4G first render ≤ 2.5 s, on-demand feature packs ≤ 100 KB gzip) and CI check (`node cuhk-map/scripts/check-budget.mjs`).

All changes to Private Links and its contents belong in `private/`.

| Path | Contents |
| --- | --- |
| `private/index.html` | Private Links and Private Files |
| `private/private.css`, `private/private.js` | Layout and theme controls |
| `private/calculator/` | Calculator page, styles, script and background image |
| `private/latiao/` | Interactive film, full source files, assets and build tools |
| `private/files/cuhk-math/` | Qualifying examination handbook and solutions |
| `private/redirects/` | Jekyll pages for the original HTML addresses |

## Downloads

The entire site is public, including the contents of `private/`. Only publish material intended for public download.

Add new PDFs to a subject folder in `private/files/`. Edit the preview and download links, language, page count and size in `private/index.html`. The two PDFs in the top-level `files/cuhk-math/` preserve previously shared direct links to the original editions. Keep those snapshots unchanged.

## Preview and publish

Run `python3 -m http.server 8000 --bind 127.0.0.1` at the repository root. Open the [homepage](http://127.0.0.1:8000/) or [Private Links](http://127.0.0.1:8000/private/). GitHub Pages builds the site from `main`. The old HTML addresses are generated from Jekyll permalinks during that build.
