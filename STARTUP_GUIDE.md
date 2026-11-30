# FolioPDF — Developer Startup Guide

Welcome to **FolioPDF**! This guide walks you step-by-step from zero to running the full application on your machine—even if this is your first Next.js or PDF project.

---

## 1. What You Are Running

FolioPDF is a full-stack online PDF editor built with:
- **Frontend & UI**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide icons, and Zustand (`src/stores/`) for editor/document state.
- **Browser PDF Viewer & OCR**: PDF.js (`pdfjs-dist`, running locally via `/public/pdf.worker.min.mjs`) and Tesseract.js (`tesseract.js`) for client-side OCR.
- **PDF Manipulation**: `@cantoo/pdf-lib` (handles merging, splitting, annotations, text/image/signature placement, form filling, encryption/unlocking, and page management).
- **Server-Side Engines** *(system CLI tools)*:
  - **Ghostscript (`gs`)**: PDF compression, repair, and web optimization.
  - **Poppler (`pdftoppm` / `pdftotext`)**: Rendering PDFs to images and verifying true redactions.
  - **LibreOffice (`libreoffice` / `soffice`)**: Converting Word/Excel/PowerPoint files to PDF.
- **Backend & Storage**: Next.js API routes (`src/app/api/`), Prisma ORM (`prisma/schema.prisma`), BullMQ/Redis for background jobs, and S3/MinIO or local `./storage` folder for files.

> **Good news for quick local development:**  
> You do **not** need PostgreSQL, Redis, or MinIO running just to try the app! If they are offline, FolioPDF automatically falls back to:
> - Local private file storage in `./storage`
> - Persistent metadata in `./storage/.foliopdf-meta.json`
> - In-process async background jobs

---

## 2. Prerequisites (What to Install First)

1. **Node.js 22+** and **pnpm**  
   Check your versions:
   ```bash
   node -v    # Should be v22.x or higher
   pnpm -v    # Package manager used by this project
   ```
   If `pnpm` is missing, enable it with Node:
   ```bash
   corepack enable
   ```

2. **System PDF Utilities (Optional for basic editing, required for Compress / Redact / Office-to-PDF / Server OCR)**  
   On **Ubuntu / Debian**:
   ```bash
   sudo apt-get update
   sudo apt-get install -y ghostscript poppler-utils libreoffice
   ```
   On **macOS (Homebrew)**:
   ```bash
   brew install ghostscript poppler
   brew install --cask libreoffice
   ```

---

## 3. First-Time Setup (4 Simple Steps)

### Step 1: Go to the project folder
```bash
cd /home/nallasivan/Desktop/projects/Next-projects/seperate/stared/pdf-editor
```

### Step 2: Install Node dependencies
```bash
pnpm install
```
This automatically runs `scripts/copy-pdf-worker.mjs`, which copies `pdf.worker.min.mjs` into `public/pdf.worker.min.mjs` so the PDF viewer works completely offline without any external CDN.

### Step 3: Create your environment file
Copy the example environment file:
```bash
cp .env.example .env
```
The defaults in `.env.example` already work out of the box for local development!  
*(If you deploy to production, make sure to replace `AUTH_SECRET` and `DOWNLOAD_TOKEN_SECRET` with long random strings.)*

### Step 4: Generate the Prisma Client
```bash
pnpm exec prisma generate
```

---

## 4. Starting the App

### Option A: Quick Local Development Mode (No Docker Required)
Start the development server:
```bash
pnpm dev
```
Open your browser and visit:
- **Landing Page**: http://localhost:3000
- **PDF Editor**: http://localhost:3000/editor
- **All PDF Tools**: http://localhost:3000/tools
- **Dashboard**: http://localhost:3000/dashboard

### Option B: Production Mode Locally
Build and start the optimized production server:
```bash
pnpm build
pnpm start
```

### Option C: Full Stack with Docker (PostgreSQL + Redis + MinIO + App)
If you want the complete production infrastructure running in containers:
```bash
docker compose up --build -d
```
This starts:
- **FolioPDF App**: http://localhost:3000
- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`
- **MinIO S3 Storage**: http://localhost:9000 (Console at http://localhost:9001, login: `minioadmin` / `minioadmin`)

If using PostgreSQL for the first time outside Docker, push the schema tables:
```bash
pnpm exec prisma db push
```

---

## 5. Folder Map (Where Everything Lives)

If you are new to the codebase, here is a tour of the main folders:

```text
src/
  app/                  # Next.js pages & API routes (each folder = a URL route)
    page.tsx            # Landing page (/)
    editor/             # Main 3-pane PDF Editor (/editor and /editor/[id])
    tools/              # Tools directory (/tools) + /merge, /split, /compress, /convert, /ocr, /sign, /redact, /security, /optimize
    dashboard/          # User dashboard (/dashboard)
    history/            # Document version history (/history)
    settings/           # Workspace settings (/settings)
    login/, register/   # Authentication pages
    api/                # REST API endpoints (/api/pdf/*, /api/auth/*, /api/documents, /api/settings)

  components/
    ui/                 # Reusable buttons, cards, inputs, dialogs, badges, toasts
    layout/             # Navbar, Footer, ThemeProvider (light/dark mode)
    upload/             # Drag-and-drop PDF uploader with validation
    editor/             # TopToolbar, LeftSidebar, RightSidebar, BottomNav, PdfPageCanvas, EditorWorkspace

  features/
    pdf-viewer/         # PDF.js worker loader, text layer, outline, search
    text-extraction/    # Text extraction panel, scanned detection, OCR review, TXT/DOCX export
    signatures/         # Draw / Type / Upload signature modal

  lib/
    pdf/                # Coordinate transforms (coordinates.ts), validation, native text editing, form fields, PDF export
    auth/               # Password hashing, signed session & download tokens
    db.ts               # Local persistent metadata store fallback
    rate-limit.ts       # API rate limiter

  services/
    pdf/                # Backend services (merge, split, compress, convert, redact, security, text extraction)
    ocr/                # Tesseract OCR server pipeline
    processing/         # BullMQ + Redis queue with in-process fallback
    storage-service.ts  # S3/MinIO + local private storage driver

  stores/
    editor-store.ts     # Undo/Redo history, active tool, annotations, text boxes, signatures, watermarks
    document-store.ts   # Loaded PDF bytes, page order/rotations, zoom, search, extracted text, form fields

tests/
  unit/                 # Fast unit & component tests (Vitest + React Testing Library)
  integration/          # Real PDF processing & API route tests
  e2e/                  # End-to-end Playwright browser tests
```

---

## 6. Running Tests & Quality Checks

Run these commands whenever you make changes:

| Command | What It Checks |
|---|---|
| `pnpm lint` | ESLint code quality and React hook/compiler rules |
| `pnpm typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `pnpm test` | Vitest unit, React component, real PDF processing, and API route tests |
| `pnpm build` | Full Next.js production build |

### Running End-to-End Browser Tests (Playwright)
1. Install Chromium once (requires internet):
   ```bash
   npx playwright install chromium
   ```
2. Run the E2E suite (starts production server automatically if `pnpm build` has been run):
   ```bash
   pnpm build
   pnpm test:e2e
   ```

---

## 7. Quick Walkthrough: Try These Features First

1. **Edit a PDF**: Drop any PDF on `/` → it opens in `/editor/[id]`. Try zooming, switching to the **Text** tab in the left sidebar to inspect/export text, clicking **Add Text** or **Edit Text (Mode A)**, drawing a signature via **Sign**, or dragging page thumbnails to reorder/rotate. Click **Download** to export a verified PDF.
2. **Merge & Split**: Visit `/tools/merge` to combine 2+ PDFs, or `/tools/split` to extract specific pages.
3. **Compress & OCR**: Visit `/tools/compress` to shrink a PDF with Ghostscript, or `/tools/ocr` to extract editable text from a scanned image PDF.
4. **Verified Redaction**: Visit `/tools/redact`, drag a redaction box over text, and download—the server burns out the underlying content on that page and verifies no extractable text remains.

---

## 8. Common Troubleshooting

- **Port `3000` is already in use**  
  Start on another port:
  ```bash
  pnpm dev -- -p 3001
  ```
- **PDF viewer shows worker error**  
  Make sure `public/pdf.worker.min.mjs` exists. Re-run:
  ```bash
  node scripts/copy-pdf-worker.mjs
  ```
- **Compress / Redact / Office-to-PDF returns a binary not found error**  
  Install `ghostscript`, `poppler-utils`, and `libreoffice` from Step 2 (or run with `docker compose up`).
- **Need to inspect architecture or task completion?**  
  Read [ARCHITECTURE.md](./ARCHITECTURE.md) and [CHECKLIST.md](./CHECKLIST.md).
