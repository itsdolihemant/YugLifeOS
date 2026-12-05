# YugPDF — v4 (v3 + Hindi/rupee fix, SW update fix, form checkbox fix)

Every PDF Tool. Completely Free. Forever. — Made by YugTools (Developer: Hemant)

Privacy-first PDF suite. All PDF processing happens **in the browser**. No file is uploaded to any server by this app. First load needs internet (to fetch the static files). The PWA/service worker shell code is included and is designed for offline use after first load; browser and offline behavior were not verified in this build environment. Reported Node logic tests: 35/35 (test script not included in this zip).

## What's in this zip (single zip, flat entry)

```
index.html          ← open this file (entry, relative paths only)
logo.svg
manifest.json
sw.js
assets/
  style.css
  i18n.js           (centralized translations; English complete, Hindi partial)
  pdf-engine.js     (pdf-lib helpers + ZIP / DOCX / XLSX / HTML / forms / Hindi font)
  tools.js          (tool registry — 41 ready, 7 limited)
  app.js            (UI + workspace)
  fonts/
    NotoSansDevanagari-Regular.ttf  (SIL OFL, bundled locally for Hindi)
  vendor/
    pdf-lib.min.js  (MIT)
    pdf.min.js      (PDF.js, Apache 2.0)
    pdf.worker.min.js
    fflate.min.js   (MIT, ZIP unzip for DOCX/PPTX/XLSX)
    fontkit.min.js  (MIT, TrueType embed for Hindi)
    regenerator-runtime.js  (MIT, needed by fontkit shaping)
README.md
LIMITATIONS.md
FEATURES.md         (long categorized PDF-features list: working / feasible-next / not reliable offline)
THIRD-PARTY-NOTICES.md + LICENSES/ (bundled library licenses)
```

No CDN, no build step, no absolute `/assets/` links. Unzip → upload → works.

## v3 additions (this zip) — all text-limited unless stated

- **Word to PDF (DOCX → PDF, text-only):** Reads `word/document.xml` paragraphs via fflate and rebuilds a clean PDF. Formatting, tables, images and original fonts are NOT preserved.
- **PowerPoint to PDF (PPTX → PDF, text-only):** Reads `ppt/slides/slide*.xml` text in slide order and rebuilds a PDF. Slide design, images and layout are NOT preserved.
- **Excel to PDF (XLSX → PDF, table-text limited):** Reads shared strings + first worksheet cells and rebuilds a PDF with ` | ` column separators. Grid lines, widths and number formats are NOT preserved.
- **PDF to Excel (XLSX, text-only):** Each PDF page becomes one XLSX row (one cell with the page text). Table/cell layout is NOT reconstructed. Generated file opens in Excel/LibreOffice (verified with openpyxl).
- **HTML to PDF (text-only):** Strips tags and rebuilds a PDF from HTML text. CSS, layout, images and scripts are NOT preserved. This is an honest offline equivalent, not a visual HTML renderer.
- **Compare PDFs (report, no download):** Page-count + metadata diffs + embedded-text word/char summary for 2 PDFs. This is not a visual/pixel diff.
- **Repair PDF (best-effort):** Load + resave. If the PDF cannot be read, a clear error is shown instead of a fake file. Truly corrupt or locked files still need a backend parser.
- **Fill Form:** Fill AcroForm text fields, checkboxes and dropdowns via `FieldName=Value` lines.
- **Flatten Form:** Bakes form values into the page (no longer editable).
- **Hindi / Devanagari:** `Text to PDF` and `Watermark` auto-embed Noto Sans Devanagari when Devanagari text is detected. Rendering is basic and shaping-limited (complex conjuncts/matras may look imperfect). English tools are unchanged. Hindi font needs the hosted (https) or WebViewer open; `file://` may block the font fetch — an error says so instead of faking success.
- **PDF→Word / PDF→HTML (text-only)** and **Compress (smaller-of-strip-vs-rerender)** from v2 are unchanged.
- Service-worker cache bumped to `yugpdf-v4`.

## Quick test on phone browser

1. Extract the zip (file manager → Extract).
2. Open `index.html` with Chrome — the app should load; core pdf-lib tools work from `file://`.
3. Note: PDF.js rendering (Reader, PDF→JPG/PNG, thumbnails) **and the Hindi font fetch** need an http(s) or WebViewer context. Some browsers block workers/font `fetch` from `file://`. If rendering or Hindi fails, open via the https host below (recommended) or Sketchware WebViewer. Core pdf-lib tools still work.

## Option A — Static hosting (yugtools.in / InfinityFree / any static host)

1. Create the folder (e.g. `yugpdf/`) on your host.
2. Upload `index.html`, `logo.svg`, `manifest.json`, `sw.js` and the whole `assets/` folder (keep folders, including `assets/fonts/`).
3. Visit your hosted `/yugpdf/` path — the app loads online first. PWA cache code is included; offline behavior was not verified in a phone browser in this build.

## Option B — Sketchware Pro WebViewer (APK)

1. In Sketchware Pro, create a WebViewer activity.
2. Put all files (index.html + assets/ + logo.svg) into the WebViewer assets (keep the `assets/vendor/` and `assets/fonts/` paths).
3. Set WebViewer URL to `index.html` (asset load).
4. Enable JavaScript + DOM storage; enable file access if your file picker needs it.
5. This HTML has no ad code. If you add ads, do it in your own separate native shell/activity, not in this core HTML package.

## Option C — Capacitor APK (for a full native build later)

This zip has no Android SDK build — steps only, for a machine with Android Studio:

```bash
npm init -y
npm i @capacitor/core @capacitor/cli @capacitor/filesystem @capacitor/share
cp -r <this-zip-extracted> www   # make web assets the web dir
npx cap init YugPDF com.yugtools.yugpdf
npx cap add android
npx cap sync
# Build APK in Android Studio: app/build/outputs/apk/debug/app-debug.apk
```

The packaged version processes files in-browser with no server uploads by this app. PWA offline behavior was not verified in a phone browser in this build (see PWA note above).

## Modules / structure

- `assets/pdf-engine.js` — pdf-lib operations (merge, split, extract, rotate, watermark, images→PDF, metadata) + v3 unzip/Office-text/HTML/forms/Hindi.
- `assets/tools.js` — registry; `ready` = works now, `limited` = explains why (never fakes a download).
- `assets/app.js` — UI, drag-drop, thumbnails, Reader, PDF→image rendering, overlay editor, downloads.

## Settings to set before publishing

- Contact email and GitHub/Open Source URL are configurable in `YUGPDF_CONFIG` at the top of `assets/app.js`. They are left empty in this package (no invented contact). Set `contactEmail` and `githubUrl` before publishing if you want the Contact/Open Source pages to show a real email/link.

## License note

pdf-lib (MIT), PDF.js (Apache 2.0), fflate (MIT), fontkit (MIT), regenerator-runtime (MIT) and Noto Sans Devanagari (SIL OFL 1.1) are bundled under `assets/vendor/` and `assets/fonts/`. Full license texts are in `LICENSES/` with a summary in `THIRD-PARTY-NOTICES.md`. Keep both when forking or redistributing.
