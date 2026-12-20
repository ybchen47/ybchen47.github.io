# CHEN Yibo (陳毅博)

[Academic homepage](https://ybchen47.github.io/) · [Curriculum vitae](https://ybchen47.github.io/cv.pdf)

## Repository layout

The HTML entry points, CV and browser icon stay at the root to preserve existing URLs.

| Path | Contents |
| --- | --- |
| `index.html` | Academic profile, research, education, theses, teaching and skills |
| `private.html` | Private Links and Private Files |
| `calculator.html`, `latiao.html` | Calculator and interactive film |
| `assets/css/` | Shared homepage styles, page-specific styles and the unused original stylesheet in `legacy.css` |
| `assets/js/` | Page scripts and the film bundle |
| `assets/images/` | Site icon and calculator artwork |
| `files/cuhk-math/` | Chinese qualifying examination handbook and English handbook with solutions |

## File access

This repository and all files served by GitHub Pages are public. The Private Links page requests that search engines skip it. Anyone with a link can view the page and download its files. Keep confidential documents out of this repository.

## Maintenance

- Add a PDF under `files/` in a subject folder. In `private.html`, update both the preview and download links in the `#private-files` section, along with the language, page count and size.
- Replace `cv.pdf` in place to keep existing links working.
- Preview locally with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/).
- GitHub Pages publishes the root of `main` after each push.
