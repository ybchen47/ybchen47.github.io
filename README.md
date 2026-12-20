# CHEN Yibo (陳 毅博) — Academic Homepage

Live site: **https://ybchen47.github.io/**

Academic homepage of CHEN Yibo, Ph.D. Student in the Department of Mathematics, The Chinese University of Hong Kong (CUHK).

## Files

- `index.html` — Main public academic homepage (supports LaTeX math via MathJax 3)
- `private.html` — Password-protected Private Links page (client-side PBKDF2-SHA256 + AES-256-GCM encryption)
- `calculator.html` — Standalone calculator page linked from Private Links
- `latiao.html` & `latiao.bundle.js` — Standalone interactive film page linked from Private Links
- `style.css` — Shared stylesheet (responsive academic layout, light/dark theme, print styles)

## Quick Maintenance Guide

- **Edit public homepage:** Open `index.html` on GitHub, click **Edit this file**, and commit to `main`. GitHub Pages redeploys automatically in ~1 minute.
- **Edit Private Links or change passphrase:** Visit `https://ybchen47.github.io/private.html`, unlock with your passphrase, click **Edit & Re-encrypt**, make your edits (and optionally enter a new passphrase), click **Generate Encrypted Block**, and paste the new `ENCRYPTED_PAYLOAD` block into `private.html`.
- **Add CV PDF:** Upload `cv.pdf` to the root of this repository and uncomment the `CV (PDF)` link inside `index.html`.
- **Add Preprints / Publications:** Add a new `<section id="publications" class="section">` block in `index.html` (inline `$...$` and display `$$...$$` LaTeX expressions render automatically via MathJax).
