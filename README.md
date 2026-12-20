# CHEN Yibo (陳毅博)

[Academic homepage](https://ybchen47.github.io/) · [Curriculum vitae](https://ybchen47.github.io/cv.pdf)

## Layout

The academic homepage lives in `index.html`. Keep `cv.pdf` and `favicon.ico` at the root so existing URLs remain valid. The homepage scripts, shared styling and site icon live in `assets/`.

[Mathpron](https://ybchen47.github.io/mathpron/) is a public pronunciation dictionary linked from the main navigation and Resources. Its standalone web assets live under `mathpron/`. The sample buttons use audio files from that directory. The original [Mathpron snapshot](https://github.com/ssunqf/mathpron.github.io/tree/7bc4e76a8a00a05b8d2dd45504292e4f198648a7) supplied the dictionary entries and recordings. The redesigned interface includes inline audio, keyboard navigation and a generated Gauss illustration. The dictionary content is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the software is covered by the [MIT license](mathpron/LICENSE).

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
