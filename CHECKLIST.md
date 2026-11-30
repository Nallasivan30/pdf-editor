# FolioPDF — Implementation & Verification Checklist

This checklist tracks the step-by-step implementation of **FolioPDF**, a full-featured online PDF editor built with Next.js (App Router), TypeScript, Tailwind CSS, PDF.js, `@cantoo/pdf-lib`, Tesseract.js, Sharp, PostgreSQL/Prisma, Redis/BullMQ, and S3/MinIO-compatible storage.

---

## Phase 1: Research and Architecture
- [x] **1.1** Inspect workspace, local runtimes, and system PDF/document utilities (`node v22.18.0`, `python3`, `gs 10.00.0`, `libreoffice 7.4.7.2`, `pdftoppm 22.12.0`, `psql`, `redis-server`)
- [x] **1.2** Evaluate PDF libraries (`pdfjs-dist 6.5.438`, `pdf-lib 1.17.1`, `@cantoo/pdf-lib 2.11.1`, `tesseract.js 7.0.0`, `sharp 0.35.6`, Ghostscript, LibreOffice, Poppler), verify versions, browser compatibility, maintenance status, and licensing
- [x] **1.3** Identify technical limitations (native text stream editing vs. overlay vs. OCR, true redaction vs. visual redaction, PDF-to-Office layout fidelity) and document honest user-facing disclosures
- [x] **1.4** Create `ARCHITECTURE.md` with system architecture, project directory structure, database schema design, and REST API specification
- [x] **1.5** Initialize Next.js 16 App Router + strict TypeScript + Tailwind CSS v4 + core dependencies + Vitest/Playwright setup and verify clean project boot

## Phase 2: Frontend Foundation & Design System
- [x] **2.1** Configure design system tokens (`src/app/globals.css`, light/dark theme toggle with `next-themes`, accessible focus rings, reusable `src/components/ui/` primitives)
- [x] **2.2** Build shared layout components (`Navbar`, `Footer`, theme switcher, responsive mobile drawer, toast notification system)
- [x] **2.3** Build Landing Page (`src/app/page.tsx`) with required Hero headline/subheadline, drag-and-drop PDF upload, Browse Files, Edit PDF CTA, Explore PDF Tools CTA, features, popular tools, how it works, why choose us, privacy & security, FAQ, and working footer links
- [x] **2.4** Build PDF Tools Directory (`src/app/tools/page.tsx`) organized by Edit, Organize, Convert, Optimize, and Security categories with live search and working navigation
- [x] **2.5** Build Upload System (`src/components/upload/pdf-dropzone.tsx`) with drag-and-drop, file browser, MIME/extension/size/magic-bytes/corruption/encryption validation, progress states, and automatic launch into Editor
- [x] **2.6** Build Editor Workspace Shell (`/editor` & `/editor/[id]`) with three-part layout (left sidebar: thumbnails/outline/search/text-extraction; center canvas; right sidebar: properties panel), top toolbar, bottom navigation bar, keyboard shortcuts, and mobile-responsive drawer layout

## Phase 3: Core PDF Rendering & Extraction Engine
- [x] **3.1** Integrate `pdfjs-dist` with local Web Worker (`public/pdf.worker.min.mjs`) for non-blocking rendering, embedded fonts, Unicode, mixed page sizes/orientations
- [x] **3.2** Implement lazy `IntersectionObserver` multi-page rendering, single-page vs. continuous scroll modes, zoom (`fit-to-page`, `fit-to-width`, custom `%`), page rotation view, and fullscreen mode
- [x] **3.3** Implement cached page thumbnail generation and Document Outline (bookmarks) navigation
- [x] **3.4** Implement PDF.js `TextLayer` text selection, copy selected text, debounced document-wide text search with hit highlighting and jump-to-match
- [x] **3.5** Build dedicated Text Extraction service & panel (`src/features/text-extraction/text-extraction-panel.tsx`): extract text items with coordinates, font metadata, page-wise navigation, copy all/selected, export as `.txt` and `.docx`, and scanned-page detection

## Phase 4: PDF Editing Tools & Page Management
- [x] **4.1** Implement Zustand editor store (`src/stores/editor-store.ts`) & document store (`src/stores/document-store.ts`) with Undo/Redo command history and zoom-independent PDF coordinate mapping (`src/lib/pdf/coordinates.ts`)
- [x] **4.2** Implement Text Editing Modes clearly labeled in UI:
  - Mode A: Native PDF content-stream inspection/replacement (`src/lib/pdf/native-text-edit.ts`), flagging subset-locked fonts cleanly
  - Mode B: Overlay editing (cover box + formatted replacement text, explicitly badged as Overlay Edit)
  - Mode C: OCR-based editable text layer reconstruction for scanned pages
- [x] **4.3** Implement Text Formatting controls in Properties Panel (font family, font size, bold, italic, underline, text color, alignment, line spacing, letter spacing, background color, opacity)
- [x] **4.4** Implement Annotation & Drawing Tools (highlight, underline, strikethrough, text box, sticky notes/comments, freehand pen, highlighter pen, rectangle, circle, line, arrow)
- [x] **4.5** Implement Image Insertion Tools (PNG, JPEG, WebP upload, move, resize, rotate, delete, opacity)
- [x] **4.6** Implement Signature Tools (`src/features/signatures/signature-modal.tsx`: draw on canvas, type with signature fonts, upload signature image, position, resize, opt-in local saved signatures)
- [x] **4.7** Implement Page Management Organizer (single & multi-select thumbnails, drag-and-drop reorder, rotate CW/CCW, delete, duplicate, insert blank page, extract selected pages, import pages from another PDF)
- [x] **4.8** Implement Watermark dialog & Form Filling (`src/lib/pdf/form-fields.ts`: detect & fill interactive AcroForm text, checkbox, radio, and dropdown fields)
- [x] **4.9** Implement PDF Export Engine (`src/lib/pdf/export-pdf.ts` using `@cantoo/pdf-lib`): serialize edits, annotations, images, signatures, watermarks, form values, page order/rotations, verify exported PDF parses cleanly, preserve original file

## Phase 5: Specialized Processing Tools (Merge, Split, Compress, OCR, Convert, Redact, Security)
- [x] **5.1** Build Merge PDF page (`/tools/merge`) + `pdf-merge-service.ts` (multi-file upload, reorder, merge & download)
- [x] **5.2** Build Split PDF page (`/tools/split`) + `pdf-split-service.ts` (split by ranges, extract pages, split every N pages, single PDF or ZIP download)
- [x] **5.3** Build Compress PDF page (`/tools/compress`) + `pdf-compression-service.ts` (Ghostscript `/screen`, `/ebook`, `/printer` presets + `@cantoo/pdf-lib` fallback, size savings report)
- [x] **5.4** Build OCR PDF page (`/tools/ocr`) + `ocr-service.ts` (`tesseract.js` Web Worker / server pipeline, multi-language support, confidence display, manual review & correction, TXT / DOCX export)
- [x] **5.5** Build Conversion Suite (`/tools/convert`) + `pdf-conversion-service.ts`:
  - PDF to TXT, PDF to JPG/PNG, Images to PDF (page size, orientation, margins, scaling)
  - PDF to DOCX (`docx`), PDF to Excel (`exceljs`), PDF to PowerPoint (`pptxgenjs`), Office to PDF (`libreoffice --headless`) with honest layout disclosures
- [x] **5.6** Build True Redaction tool (`/tools/redact`) + `pdf-redaction-service.ts` (`pdftoppm` + `sharp` pixel-burn redaction replacing affected page streams + `pdftotext` verification)
- [x] **5.7** Build Security & Optimize Tools (`/tools/security`, `/tools/optimize`) + `pdf-security-service.ts`: password protect, authorized unlock, strip metadata, flatten forms, repair PDF, web optimize

## Phase 6: Backend Architecture, Database, Storage, Auth & Dashboard
- [x] **6.1** Define Prisma schema (`prisma/schema.prisma`: `User`, `Document`, `DocumentVersion`, `ProcessingJob`, `UserSettings`, `UsageStatistics`), generate Prisma Client (`v6.19.3`), and implement persistent local repository fallback (`src/lib/db.ts`) when PostgreSQL is offline
- [x] **6.2** Implement Storage Service (`src/services/storage-service.ts`) supporting S3/MinIO-compatible object storage and scoped local filesystem storage with HMAC-signed short-lived download tokens and auto-expiration cleanup
- [x] **6.3** Implement BullMQ + Redis job queue (`src/services/processing/queue-service.ts`) with async in-process fallback when Redis is offline and job cancellation support
- [x] **6.4** Implement REST API endpoints (`/api/pdf/upload`, `/extract-text`, `/ocr`, `/edit`, `/merge`, `/split`, `/compress`, `/convert`, `/redact`, `/security`, `/api/pdf/[id]`, `/status`, `/download`) with validation, magic-byte inspection, rate limiting, and ownership checks
- [x] **6.5** Implement Authentication (`/login`, `/register`, `/forgot-password`, `/api/auth/*`) with `scrypt` password hashing, HTTP-only signed session cookies, and guest mode
- [x] **6.6** Build User Dashboard (`/dashboard`), Document History (`/history`), Settings (`/settings`), and Legal pages (`/privacy`, `/terms`)

## Phase 7: Testing & Quality Assurance
- [x] **7.1** Configure Vitest + React Testing Library (`vitest.config.ts`) and pass unit & component tests (`tests/unit/coordinates-and-validation.test.ts`, `stores.test.ts`, `components.test.tsx`)
- [x] **7.2** Pass real PDF processing tests (`tests/integration/pdf-processing.test.ts`) covering selectable text, Unicode, mixed page dimensions, scanned PDF detection, merge, split, compress, DOCX/XLSX/TXT conversion, verified true redaction, password protection & unlock, metadata stripping, and flattening
- [x] **7.3** Pass API route integration tests (`tests/integration/api-routes.test.ts`) for upload validation, merge, and split route handlers
- [ ] **7.4** Configure Playwright (`playwright.config.ts`, `tests/e2e/app.spec.ts`) — *spec written and ready; live Chromium browser execution requires installing browser binaries (`npx playwright install chromium`) as no system Chrome is installed on this host*
- [x] **7.5** Fix all discovered bugs (PDF unlock `Encrypt` dictionary removal, ESLint React Compiler rules, `pdfjs-dist` v6 cleanup API, offline font build) and verify `pnpm lint` & `pnpm typecheck` pass with 0 errors

## Phase 8: Production Build & Deployment Readiness
- [x] **8.1** Verify clean `pnpm build` (`next build`, 39/39 routes built with 0 errors) and `next start` HTTP 200 smoke checks across landing, tools, editor, dashboard, and API routes
- [x] **8.2** Add `.env.example`, `docker-compose.yml` (PostgreSQL, Redis, MinIO, App), and `Dockerfile`
- [x] **8.3** Write comprehensive `README.md` (features, architecture, environment variables, testing, deployment instructions, library licensing notes)
- [x] **8.4** Final audit of `CHECKLIST.md` to confirm every checked item matches verified tool output
