# FolioPDF — Architecture & Technical Design

## 1. Product Identity & Architectural Goals
**FolioPDF** is a production-oriented online PDF editor and document workflow suite built on Next.js App Router, TypeScript, Tailwind CSS, PDF.js, `@cantoo/pdf-lib`, Tesseract.js, Sharp, PostgreSQL/Prisma, Redis/BullMQ, and S3/MinIO-compatible storage.

Key engineering principles:
1. **Honest PDF Capabilities**: Clearly separate native PDF content-stream editing, overlay editing, and OCR-based editing. Never claim visual cover-ups are native text deletion or true redaction.
2. **Client-Side Privacy & Responsiveness**: Viewing, zoom, text extraction, annotations, signatures, overlays, and light page edits run locally in the browser using Web Workers (`pdfjs-dist` & `tesseract.js`), keeping bytes on-device until server-side processing or saving is requested.
3. **Resilient Server-Side Processing**: Heavy operations (Ghostscript compression, true content redaction, LibreOffice document conversion, multi-document server workflows) execute via modular backend services with BullMQ/Redis queuing (and safe in-process fallback when Redis is unavailable in local dev).
4. **Immutable Originals**: Original uploaded PDFs are stored separately from edited versions (`DocumentVersion`), ensuring non-destructive history and rollback.

---

## 2. PDF Engine & Library Evaluation (Verified Versions & Licenses)

| Responsibility | Selected Library / Engine | Version | License | Trade-offs & Rationale |
|---|---|---|---|---|
| **PDF Rendering & Viewing** | `pdfjs-dist` | `6.5.438` | Apache-2.0 | Industry-standard browser renderer via Canvas + TextLayer + Web Worker (`pdf.worker.min.mjs`). Supports embedded fonts, Unicode, mixed page sizes/orientations, outlines, and form annotations. Cannot mutate/save PDFs. |
| **PDF Manipulation & Serialization** | `@cantoo/pdf-lib` | `2.11.1` | MIT | Actively maintained fork of `pdf-lib` (`1.17.1`, stalled since 2021). Adds PDF encryption/decryption (`password`), better AcroForm handling, incremental updates, font embedding (`@pdf-lib/fontkit`), and low-level `PDFContentStream` inspection. |
| **OCR Engine** | `tesseract.js` | `7.0.0` | Apache-2.0 | Runs Tesseract WASM inside Web Workers (browser) or Node worker threads without native C++ build friction. Multi-language traineddata packs, word/line bounding boxes, per-word confidence scores. |
| **Server Image Processing** | `sharp` | `0.35.6` | Apache-2.0 | High-performance libvips image pipeline for image-to-PDF normalization, thumbnails, WebP/PNG/JPEG transcoding, and DPI resizing. |
| **PDF Compression, Flattening & Repair** | Ghostscript (`gs`) | `10.00.0` | AGPL-3.0 (CLI subprocess) | Unmatched PDF re-distillation (`/screen`, `/ebook`, `/printer`), font subsetting, stream repair, and flattening. *Licensing note*: Invoked as an isolated CLI subprocess (`gs`), keeping application code decoupled; for proprietary commercial SaaS without AGPL obligations, swap with Artifex commercial license, PDFium, or Apache PDFBox. |
| **Rasterization / Page Export** | Poppler (`pdftoppm`) / PDF.js | `22.12.0` | GPL-2.0 (CLI) / Apache-2.0 | `pdftoppm` provides fast server-side page-to-image rendering for true raster redaction verification and high-DPI exports; browser uses PDF.js offscreen canvas. |
| **Office <-> PDF Conversion** | `docx`, `exceljs`, `pptxgenjs`, LibreOffice (`soffice`) | `9.16.2` / `4.x` / `4.0.1` / `7.4.7` | MIT / MIT / MIT / MPL-2.0 | Pure-JS generators (`docx`, `exceljs`, `pptxgenjs`) reconstruct structured text, paragraphs, detected tables, and slide previews from PDF.js coordinates. `soffice --headless` handles Office-to-PDF conversion cleanly on server. |
| **Evaluated Alternatives** | PyMuPDF (`fitz`), PDFium, PDFBox | — | AGPL-3.0 / BSD-3 / Apache-2.0 | PyMuPDF is not installed in the host Python environment and carries AGPL-3.0; PDFium requires native C++ bindings; PDFBox requires JVM cold starts (`java`). Combining `@cantoo/pdf-lib` + `pdfjs-dist` + `gs`/`pdftoppm`/`soffice` maximizes reliability in Node.js while keeping engines modular behind service interfaces. |

---

## 3. Technical Limitations & Honest Architecture

1. **Mode A — Native PDF Text Editing**:
   - PDFs store text inside compressed content streams (`Tj` / `TJ` operators) tied to subsetted font encodings (`CIDFont` / `ToUnicode` maps).
   - **What is natively supported**: Unencrypted text operators using WinAnsi/standard or simple single-byte encoding inside uncompressed/Flate streams where replacement characters exist in the font map. Our native text engine inspects PDF content streams via `@cantoo/pdf-lib`, flags editable vs. subset-locked text objects, and performs exact stream replacement when safe.
   - **What is not safely editable natively**: Subsetted CID fonts missing glyphs, complex ligatures, or heavily kerned vector text. These are clearly marked as *"Subset font locked — use Overlay Edit"* instead of silently corrupting the PDF.
2. **Mode B — Overlay Editing**:
   - Draws an opaque background mask matching page/fill color over the target bounding box and embeds clean Unicode replacement text (`Helvetica`/`Times`/`Courier` or embedded font). Explicitly badged as **Overlay Edit** in the UI and properties panel.
3. **Mode C — OCR-Based Editing**:
   - For scanned/image-only pages, `tesseract.js` extracts words/lines with bounding boxes and confidence scores, allowing user review/correction and generating an invisible searchable text layer or replacement overlay box.
4. **True Redaction**:
   - Drawing a black rectangle on top of text is **not** redaction. Our `/api/pdf/redact` service burns redaction boxes into the affected page region (removing underlying vector/text operators on redacted pages via server raster-burn or stream stripping + re-embedding), and **verifies** by running text extraction on the output to confirm zero redacted strings remain.
5. **PDF to Office Conversions**:
   - PDF is a fixed-layout print format, not a flow-document format. PDF-to-DOCX reconstructs paragraphs, headings, and page breaks; PDF-to-Excel detects tabular X/Y grid alignments; PDF-to-PPTX creates editable text boxes + slide backgrounds. Limitations are surfaced clearly on every conversion page.

---

## 4. Modular Project Structure

```text
src/
  app/
    (marketing)/          # Landing page (/), pricing/privacy (/privacy, /terms)
    (auth)/               # /login, /register, /forgot-password
    (dashboard)/          # /dashboard, /history, /settings
    editor/               # /editor, /editor/[id]
    tools/                # /tools directory + /tools/merge, /split, /compress, /convert, /ocr, /sign, /redact, /security, /optimize
    api/
      auth/               # login, register, logout, me, forgot-password
      documents/          # list, versions, delete
      settings/           # user settings & usage stats
      pdf/                # upload, extract-text, ocr, edit, merge, split, compress, convert, redact, security, [id], [id]/status, [id]/download
  components/
    ui/                   # Reusable accessible primitives (Button, Card, Input, Dialog, Tabs, Badge, Slider, Select, Toast)
    layout/               # Navbar, Footer, ThemeProvider, ThemeToggle
    upload/               # Dropzone, FileValidator, UploadQueue
    editor/               # TopToolbar, LeftSidebar, CenterWorkspace, RightSidebar, BottomNav, MobileBar, CanvasPage
    pdf-tools/            # Shared tool layout, job progress tracker, result download card
  features/
    pdf-viewer/           # PDF.js worker loader, virtualized viewer, text layer, search, outline, thumbnails
    text-extraction/      # Native text extractor, scanned detector, TXT/DOCX exporter
    text-editing/         # Native stream inspector, overlay text editor, OCR text correction
    annotations/          # Highlight, underline, strikethrough, shapes, freehand, sticky notes
    signatures/           # Draw/Type/Upload signature modal & saved signature manager
    page-management/      # Reorder, rotate, duplicate, blank page, delete, extract, import PDF
    conversions/          # Client/server conversion orchestration UI
  lib/
    pdf/                  # Coordinate transforms, pdf-lib helpers, validation (magic bytes, encryption check)
    storage/              # S3/MinIO + local scoped filesystem storage driver & signed URL tokens
    auth/                 # Session cookies, scrypt hashing, guest quota middleware
    validation/           # Zod schemas for all API & form payloads
    rate-limit/           # Sliding-window rate limiter (Redis + in-memory fallback)
    utils.ts              # Shared helpers
  services/
    pdf/                  # upload, render, text-extraction, edit, merge, split, compression, conversion, redaction, security
    ocr/                  # Tesseract OCR service
    processing/           # BullMQ queue + local worker fallback
  stores/
    editor-store.ts       # Annotations, text edits, images, signatures, undo/redo stacks, tool selection
    document-store.ts     # Loaded PDF metadata, pages order/rotation, search state, zoom, view mode
  hooks/                  # Keyboard shortcuts, virtualization, debounced search
  types/                  # Strict TypeScript interfaces across editor & API
  constants/              # Tool registry, page sizes, OCR languages, limits
prisma/
  schema.prisma           # User, Document, DocumentVersion, ProcessingJob, UserSettings, UsageStatistics
```

---

## 5. Database Design (PostgreSQL + Prisma)

- **User**: `id`, `email`, `name`, `passwordHash`, `role`, `createdAt`, `updatedAt`
- **Document**: `id`, `userId` (nullable for guest session token), `guestToken`, `originalName`, `storedKey`, `mimeType`, `fileSize`, `pageCount`, `status` (`READY` | `PROCESSING` | `FAILED`), `isEncrypted`, `expiresAt`, `createdAt`, `updatedAt`
- **DocumentVersion**: `id`, `documentId`, `versionNumber`, `storedKey`, `fileSize`, `operation`, `createdBy`, `createdAt`
- **ProcessingJob**: `id`, `documentId`, `userId`, `type` (`OCR` | `MERGE` | `SPLIT` | `COMPRESS` | `CONVERT` | `REDACT` | `SECURITY` | `EDIT`), `status` (`QUEUED` | `ACTIVE` | `COMPLETED` | `FAILED` | `CANCELLED`), `progress`, `resultKey`, `resultMeta` (JSON), `errorMessage`, `createdAt`, `updatedAt`
- **UserSettings**: `id`, `userId`, `defaultOcrLang`, `maxUploadMb`, `retentionHours`, `theme`, `updatedAt`
- **UsageStatistics**: `id`, `userId`, `documentsUploaded`, `pagesProcessed`, `ocrPagesRun`, `bytesProcessed`, `updatedAt`

---

## 6. API Contract Summary

- `POST /api/pdf/upload` — Validates multipart PDF (magic `%PDF-`, size, structure, encryption detection), stores original in private storage, records metadata, returns `{ documentId, pageCount, isEncrypted, isScannedGuess, downloadUrl }`.
- `POST /api/pdf/extract-text` — Extracts structured text items or delegates OCR guidance.
- `POST /api/pdf/ocr` — Enqueues/executes Tesseract OCR with language pack, returns per-page text, word boxes, confidence.
- `POST /api/pdf/edit` — Applies structured edit payload (overlays, text insertions, native stream replacements, drawings, images, signatures, watermarks, form fields, page reorder/rotate/delete) and produces a new `DocumentVersion`.
- `POST /api/pdf/merge` — Merges 2+ uploaded PDFs in specified order/ranges.
- `POST /api/pdf/split` — Splits by page ranges or chunk size; returns PDF or ZIP.
- `POST /api/pdf/compress` — Compresses using Ghostscript presets (`screen`, `ebook`, `printer`) with before/after byte metrics.
- `POST /api/pdf/convert` — Dispatches `pdf-to-txt`, `pdf-to-images`, `images-to-pdf`, `pdf-to-docx`, `pdf-to-xlsx`, `pdf-to-pptx`, `office-to-pdf`.
- `POST /api/pdf/redact` — Performs verified content removal over normalized bounding boxes; returns verification status.
- `POST /api/pdf/security` — Password protect, authorized unlock, metadata strip, flatten, or repair.
- `GET /api/pdf/[id]` — Returns document metadata & version list (enforcing user/guest ownership).
- `GET /api/pdf/[id]/status` — Polls async `ProcessingJob` status & progress.
- `GET /api/pdf/[id]/download` — Validates signed token & ownership, streams private file with `Content-Disposition: attachment` and `Cache-Control: private, no-store`.
