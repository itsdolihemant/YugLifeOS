# YugPDF — Long PDF-features list (v3)

Developer: Hemant · Brand: YugTools · Tagline: Every PDF Tool. Completely Free. Forever.
This file is the complete feature map: what runs in-browser now, what is feasible next, and what is not reliable offline. No fake buttons anywhere — a tool is marked `ready` only if it produces a real file (or a real on-screen report) in-browser. Node logic is reported 35/35 (test script not included in this zip); phone-browser rendering and offline behavior were not verified in this build.

---

## A. WORKING NOW in v3 (41 ready tools)

### A1. Organize PDF (9)
- Merge PDF (combine 2+ PDFs, order = picker order) — pdf-lib copyPages
- Split PDF (one PDF per page, Download All as one stored ZIP)
- Extract Pages (range `1,3,5-8`)
- Delete Pages (range)
- Rotate Pages (90/180/270, selected or all)
- Reorder Pages (drag thumbnails on desktop, arrow buttons on phone, up to 50 thumbnails + manual order field fallback)
- Duplicate Pages (1–10 repeats)
- Insert Blank Pages (A4, position + count up to 50)
- Reverse Page Order; Insert from Another PDF (= merge with order)

### A2. Convert PDF (18)
- PDF → Word (DOCX): **text-only**. Embedded text → DOCX paragraphs (fflate ZIP, `word/document.xml`). Layout/images/fonts NOT preserved.
- Word → PDF: **text-only**. `word/document.xml` paragraphs → PDF. Formatting/tables/images NOT preserved.
- PDF → Excel (XLSX): **text-only**. One row per PDF page (one cell with page text) → minimal valid XLSX (opens in Excel/LibreOffice, verified with openpyxl). Table reconstruction NOT done.
- Excel → PDF: **table-text limited**. First worksheet cells (shared + inline strings, `t=s`/`inlineStr`/`v`) → PDF with ` | ` separators. Grid/widths/number formats NOT preserved. Old `.xls` (OLE) NOT supported.
- PowerPoint → PDF: **text-only**. `ppt/slides/slide*.xml` `<a:t>` in slide order → PDF (one "Slide N" section per slide). Design/images/layout NOT preserved.
- PDF → HTML: **text-only**. Extracted text → page-section HTML. Layout/images NOT preserved.
- HTML → PDF: **text-only**. Strips tags/scripts/styles, keeps headings/paragraphs/lists as line breaks → PDF. CSS/layout/images/scripts NOT preserved. (Visual HTML→PDF is in §B.)
- PDF → Text: embedded text via PDF.js (one line per page in current impl).
- Text → PDF: Latin (Helvetica) + **Hindi/Devanagari** (Noto Sans Devanagari embedded via fontkit, auto-detected). Paragraph-aware wrapping. Non-Devanagari Unicode may box.
- JPG → PDF, PNG → PDF, Multiple Images → PDF (each image = one page at native size). WebP input needs pre-conversion to JPG/PNG in browser (pdf-lib embed is JPG/PNG only).
- PDF → JPG, PDF → PNG: each page rendered via PDF.js (scale 1 / 1.5 / 2), Download All as ZIP.

### A3. Edit PDF (1)
- Edit PDF (Overlay): Add Text, Add Image (JPG/PNG), Draw (curve marker), Highlight, Line, Rect, Signature (pad) on a page preview. Creates image overlays via pdf-lib. **Not** a DOCX editor, **not** a text editor for existing PDF text, does **not** erase underlying text.

### A4. Optimize PDF (3)
- Compress PDF: downloads the **smaller** of (a) metadata-strip (lossless) and (b) lossy re-render (JPEG 40/60/85). Shows original → new size + saved %. If re-render is larger it is discarded. Lossy path makes text an image (not searchable) — labeled.
- Grayscale / B&W: re-render each page in grayscale (lossy).
- Remove Metadata: strip title/author/subject/keywords/creator/producer/dates (lossless path).

### A5. Security & Protection (4)
- Add Watermark: text watermark, every page, size/opacity/angle defaults; **Hindi watermark** via embedded Devanagari font.
- Inspect Metadata: title/author/subject/keywords/creator/producer/dates + page count.
- Edit Metadata: set all six fields in-app (no popups).
- *(Add Password / Encrypt / Decrypt / Redact — see §C, not reliable offline. Shown as limited, no fake download.)*

### A6. PDF Utilities (10)
- PDF Reader (page pager, canvas render, scale selector)
- Page Counter / Info (pages, bytes, title/author/creator/producer)
- Print PDF (opens blob in new tab)
- Search Text in PDF (case-insensitive substring per page → page list)
- Extract Images: embedded-image count (best-effort) + downloads **page renders** as ZIP (labeled as renders, not raw embedded files).
- Add Page Numbers (`{p} / {t}`, top/bottom, left/center/right)
- Compare PDFs: page count + metadata diffs + embedded-text word/char summary (report only, no download). **Not** a visual/pixel diff.
- Repair PDF: best-effort load + resave; readable files download a repaired copy, unreadable files show an error (never a fake file).
- Fill Form: AcroForm text/check/dropdown via `FieldName=Value` lines (exact field names required).
- Flatten Form: `form.flatten()` bakes values into the page (fields 0 after flatten, verified in tests).

### A7. File handling / PWA / UX (working)
- Drag & drop + file picker, multi-select where required, file list with sizes
- Progress bar, cancel flag, success/error messages, safe filenames (never overwrite original)
- Recent tools (localStorage), search tools, light/dark toggle, EN + partial HI via central `i18n.js`
- Hamburger top-left drawer (Home/All Tools/About/Privacy/Contact/Open Source/Settings), `Made by YugTools` footer on every view
- PWA manifest + service worker shell cache (`yugpdf-v3`) code included for offline after first online load (not browser-verified in this build); Settings cleanup revokes object URLs
- About / Privacy (honest: local-first, no false zero-transmission claims) / Contact (configurable placeholder) / Open Source pages

---

## B. FEASIBLE NEXT (needs library size / backend / real-browser test)

1. **Visual HTML → PDF** (html2canvas + jsPDF, ~550 KB extra). Needs a phone-browser render test that Node cannot give. V3 ships the honest text-only version first. Backend alt: headless Chromium.
2. **PDF → PPTX (PPTX generation):** minimal valid presentation (master/layout/theme/slides). Needs careful PowerPoint/LibreOffice open-test; a broken PPTX is worse than a clear limitation, so V3 keeps this limited.
3. **DOCX → PDF faithful / PDF → DOCX faithful:** needs LibreOffice/ONLYOFFICE (Python/LibreOffice backend, or large WASM). Template engine (docx `docx` npm package) helps generation, not parsing Fidelity.
4. **XLSX table reconstruction (PDF → XLSX cells) + multi-column XLSX → PDF layout:** needs table-line/ML segmentation + cell geometry. Text-only rows are the honest offline slice.
5. **OCR:** Tesseract.js (~400 KB engine + English ~4 MB + Hindi ~10 MB language data). Feasible as an opt-in on-demand download (not in the core shell), with confidence warning and English-first, Hindi second. Scanned → searchable PDF needs font embedding + invisible text layer work.
6. **Crop Pages (visual crop boxes):** pdf-lib `setCropBox` is available; needs a thumbnail crop UI + resize math. Doable without new libs.
7. **Header/Footer (custom text + date):** extension of page numbers/watermark — pdf-lib drawText, trivial. Offered as next small build.
8. **PDF metadata XMP / PDF/A / PDF/X, digital signature (PAdES):** needs backend signing (PKCS#7) or large WASM. Certificate + key handling is sensitive; keep backend-only.
9. **Full-text index & bookmarks editor, page thumbnails export, PDF/A validation:** needs XMP parser + validation engine; large surface area.

---

## C. NOT RELIABLE OFFLINE (needs backend or heavy engine — do not fake)

- **Encrypt / Decrypt / Add Password / Remove Password (real AES-256 PDF encryption):** pdf-lib cannot create/remove encryption. Real fix = qpdf/pikepdf backend (never upload confidential PDFs without explicit consent) or a WASM AES implementation (large, unaudited). UI stays `limited`.
- **True Redaction (permanent removal):** needs content-stream parsing + font/glyph removal + image XObject scrubbing. Black boxes are bypassable text underlays; YugPDF never claims overlay edits erase.
- **Faithful Word/Excel/PowerPoint layout:** tables, columns, equations, tracked changes, SmartArt, macros — needs LibreOffice/ONLYOFFICE or cloud API. Text-only versions are labeled as such everywhere.
- **ONLYOFFICE DOCX roundtrip (PDF→DOCX→edit→PDF as a WYSIWYG editor):** the ONLYOFFICE DocumentServer is a server product (Docker); a lightweight offline bundle cannot reproduce it. YugPDF uses overlay + text-only exports and says so.
- **Hindi/Unicode shaping perfect:** even with embedded TTF + fontkit shaping, pdf-lib has no full HarfBuzz shaper. V3 Hindi is **basic, shaping-limited** (conjuncts/matras may look imperfect). Perfect shaping needs a browser-canvas image path (loses selectable text) or a WASM HarfBuzz pass.
- **APK build in this zip:** no Android SDK here. Sketchware WebViewer (phone) and Capacitor (machine) steps are in README. The web app is the shared core for both.

---

## D. Why some items stayed `limited`

- `pdf-to-pptx`, `add-password`, `remove-password`, `encrypt`, `decrypt`, `redact`, `ocr` — each would need a backend/heavy bundle to be *faithful*. Rather than a success message with a broken file, the UI explains the limit and offers the nearest `ready` alternative (e.g. PDF→Text, Overlay Edit, Remove Metadata).
- Reported tests: 35/35 Node logic tests (run outside this zip; test script not included). Node cannot validate phone rendering, Hindi visuals, or WebViewer/service-worker behavior — those remain unverified in this build. No zero-error promise is made.
