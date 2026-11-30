# FolioPDF — Full-Featured Online PDF Editor

FolioPDF is a production-oriented online PDF editing, conversion, OCR, and document management application built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **PDF.js**, **`@cantoo/pdf-lib`**, **Tesseract.js**, **Sharp**, **PostgreSQL/Prisma**, **Redis/BullMQ**, and **S3/MinIO-compatible storage**.

---

## Key Capabilities

- **3-Mode Text Editing**:
  - **Mode A (Native Stream)**: Inspects PDF content streams and edits supported WinAnsi text tokens directly; flags subset-locked fonts transparently.
  - **Mode B (Overlay Edit)**: Covers existing content with clean formatted replacement text boxes (explicitly badged as overlay).
  - **Mode C (OCR Reconstruction)**: Runs Tesseract OCR on scanned pages, lets users review and correct text with confidence badges, and places reconstructed text layers.
- **Full PDF Editor Workspace**: Lazy-rendered multi-page PDF.js viewer (`pdf.worker.min.mjs`), continuous & single-page modes, zoom/fit controls, document outline bookmarks, debounced text search, text extraction panel (TXT & DOCX export), annotations (highlight, underline, strikethrough, shapes, freehand pen, sticky notes), PNG/JPEG/WebP image insertion, Draw/Type/Upload signatures, AcroForm field filling, watermarks, full Undo/Redo, and responsive mobile support.
- **Page Organizer**: Drag-and-drop reordering, multi-select, rotate CW/CCW, duplicate, insert blank pages, delete, extract selected pages, and import pages from another PDF.
- **Processing Tools**:
  - Merge (`/tools/merge`) & Split/Extract (`/tools/split`)
  - Ghostscript Compression (`/tools/compress`)
  - Multi-language OCR (`/tools/ocr`)
  - Conversions (`/tools/convert`): PDF to Word/Excel/PowerPoint/JPG/PNG/TXT, Images to PDF (size, orientation, margins, scaling), Office to PDF (`libreoffice --headless`)
  - Verified True Redaction (`/tools/redact`) with post-redaction extraction verification
  - Security & Optimize (`/tools/security`, `/tools/optimize`): password protect, authorized unlock, strip metadata, flatten forms, repair, web optimize
- **Dashboard, History, Auth & Settings**: Guest workflow out of the box plus email registration, login, password recovery, document version history, usage statistics, and configurable limits.

---

## Architecture & Licensing

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design, API contracts, and library license notes:
- `pdfjs-dist` (Apache-2.0), `@cantoo/pdf-lib` (MIT), `tesseract.js` (Apache-2.0), `sharp` (Apache-2.0), `docx` / `exceljs` / `pptxgenjs` (MIT).
- System utilities (`gs` AGPL-3.0, `pdftoppm` GPL-2.0, `libreoffice` MPL-2.0) are invoked strictly as isolated subprocesses behind modular service interfaces.

---

## Local Setup

### 1. Install Dependencies
```bash
pnpm install
```
This automatically copies `pdf.worker.min.mjs` into `public/pdf.worker.min.mjs`.

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string for Prisma | `postgresql://foliopdf:foliopdf@localhost:5432/foliopdf?schema=public` |
| `REDIS_URL` | Redis URL for BullMQ background jobs (falls back to in-process async execution if offline) | `redis://localhost:6379` |
| `STORAGE_DRIVER` | `local` or `s3` | `local` |
| `STORAGE_LOCAL_DIR` | Private local directory for uploaded & exported files | `./storage` |
| `S3_ENDPOINT` / `S3_BUCKET` | MinIO / S3-compatible endpoint & bucket | `http://localhost:9000` / `foliopdf` |
| `AUTH_SECRET` | HMAC secret for signed session cookies | — |
| `DOWNLOAD_TOKEN_SECRET` | HMAC secret for signed private download tokens | — |
| `MAX_UPLOAD_MB` | Upload size limit for signed-in users | `50` |
| `GUEST_MAX_UPLOAD_MB` | Upload size limit for guest sessions | `25` |
| `DOCUMENT_RETENTION_HOURS` | Automatic document expiration window | `24` |

### 3. Run Development Server
```bash
pnpm dev
```

### 4. Testing & Verification
```bash
pnpm typecheck
pnpm test          # Vitest unit + React Testing Library + real PDF processing tests
pnpm test:e2e      # Playwright browser tests
pnpm build         # Production Next.js build
```

---

## Docker Deployment
```bash
docker compose up --build -d
```
Starts PostgreSQL, Redis, MinIO, and the FolioPDF Next.js application with Ghostscript, Poppler, and LibreOffice pre-installed.
