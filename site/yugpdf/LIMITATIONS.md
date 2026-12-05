# YugPDF v3 — Honest limitations

This build does **not** pretend every ChatGPT-prompt feature works. Below is exactly what's NOT implemented and why.

## Runs in-browser now (ready, 41 tools) — browser/offline behavior not verified in this build

**Organize:** Merge, Split (ZIP download-all), Extract Pages, Delete Pages, Rotate, Reorder (visual drag thumbnails + arrow buttons, range fallback), Duplicate, Insert Blank, Reverse, Insert-from (merge).

**Convert (all text-limited unless stated):** PDF→Word DOCX (text-only), Word→PDF (DOCX paragraphs → PDF), PDF→Excel XLSX (one row per page), Excel→PDF (XLSX cells → PDF), PowerPoint→PDF (PPTX slide text → PDF), PDF→HTML (text-only), HTML→PDF (HTML text → PDF), PDF→Text, Text→PDF (Latin + Hindi with embedded Devanagari font), JPG/PNG/Multiple Images→PDF, PDF→JPG/PNG (ZIP download-all).

**Edit:** Overlay Edit (text/image/draw/highlight/line/rect/signature) — this is NOT a DOCX roundtrip editor and does NOT erase content.

**Optimize:** Compress (smaller of metadata-strip vs lossy re-render, before/after shown), Grayscale/B&W (lossy re-render), Remove Metadata.

**Security:** Inspect Metadata, Edit Metadata (full fields), Remove Metadata, Add Watermark (incl. Hindi watermark via embedded font).

**Utilities:** Page Counter/Info, Reader (PDF.js), Print, Search Text, Extract Images (page renders, ZIP download-all), Add Page Numbers, Compare PDFs (page/metadata/text summary report only), Repair PDF (best-effort load+resave), Fill Form (AcroForm text/check/dropdown), Flatten Form.

**Hindi:** Text→PDF + Watermark embed Noto Sans Devanagari (fontkit) when Devanagari is detected. Basic rendering only — shaping is limited, so complex conjuncts/matra order may look imperfect. Hindi font needs https/WebViewer open; `file://` may block the font fetch (error says so). Non-Devanagari Unicode (e.g. Tamil, Bengali, emoji) still falls back to the Latin font and may show as boxes.

## NOT implemented (limited, 7) — no fake buttons

- **PDF→PowerPoint (PPTX generation):** Building a valid PPTX needs a presentation master/theme/layout stack. Text-only slide building was not faked because an invalid PPTX breaks PowerPoint. PPTX *text extraction* → PDF *is* ready (see above).
- **Add/Remove Password, Encrypt, Decrypt:** pdf-lib cannot create or remove encrypted PDFs. Needs backend (qpdf/pikepdf). Never upload confidential PDFs for this.
- **True Redaction:** Permanent text removal needs content-stream parsing; black boxes can be bypassed. Overlay Edit does NOT erase.
- **OCR (Hindi/English Tesseract.js):** Engine + language packs are heavy (English ~4 MB, Hindi ~10+ MB) and not bundled. Scanned-PDF OCR is a placeholder with warning. This is a size/accuracy trade-off, not a secret limit — see FEATURES.md for the next-step plan.
- **Faithful layout conversions:** Faithful PDF↔DOCX/XLSX/PPTX/HTML (tables, columns, fonts, images, equations) need LibreOffice/ONLYOFFICE backend or ML layout engine. V3 ships honest text-only versions and labels them.
- **Visual HTML→PDF:** True CSS/DOM rendering (html2canvas+jsPDF or headless Chromium) was not bundled in V3 because it adds ~550 KB and needs a real-browser rendering test that Node cannot provide. V3 ships an honest HTML-text → PDF equivalent instead. See FEATURES.md.
- **ONLYOFFICE DOCX roundtrip (PDF→DOCX→edit→PDF):** Not feasible as a lightweight offline bundle. YugPDF uses an overlay editor and text-only exports instead, stated in UI.
- **APK build:** No Android SDK build was attempted here. Capacitor/Sketchware steps are documented; Sketchware WebViewer is the phone-friendly path.

## file:// vs https

- pdf-lib tools (merge/split/etc.) work from `file://` and WebViewer assets.
- PDF.js rendering (Reader, thumbnails, PDF→JPG/PNG) **and the Hindi font fetch** need http(s) or WebViewer. For full fidelity, open from the https static host.

## Tests

Reported: 35/35 Node logic tests (27 prior + 8 V3), run outside this zip; test script not included. Node tests cover engine/ZIP/DOCX/XLSX/HTML/forms/Hindi-embed, but **no zero-error promise**: phone-browser rendering, Hindi visual output, hosted/WebViewer and offline behavior remain unverified in this build.

## v4 notes
- Hindi / Unicode: Text to PDF and Watermark first try the normal text path. If the text has characters Helvetica cannot encode (Hindi, rupee sign, etc.) the page text is drawn with the browser (bundled Noto Sans Devanagari) as an image so letters and matras join correctly. Result: correct look, but that text is NOT selectable or searchable. (The older embedded-font path crashed on common words like "है" and mis-spaced matras.)
- Service worker is network-first with a versioned cache (yugpdf-v4) and deletes old caches on update. Offline works from the cache after one online visit.
- Encrypted PDFs are rejected with a clear message. Files over 60 MB show a warning.
- Office conversion tools are labeled "(text only)".
