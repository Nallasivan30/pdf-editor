import Link from "next/link";
import {
  FilePenLine,
  Files,
  Scissors,
  Minimize2,
  ScanText,
  PenTool,
  ShieldCheck,
  Zap,
  Layers,
  Lock,
  FileText,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Server,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Footer } from "@/components/layout/footer";
import { PdfDropzone } from "@/components/upload/pdf-dropzone";
import { PDF_TOOLS } from "@/constants/tools";

const MAIN_FEATURES = [
  {
    icon: FilePenLine,
    title: "Honest 3-Mode Text Editing",
    description:
      "Inspect native PDF text streams where editable, apply crisp formatted overlays when fonts are subset-locked, or correct OCR text on scanned pages.",
  },
  {
    icon: Layers,
    title: "Visual Page Organizer",
    description:
      "Drag and drop thumbnails to reorder pages, rotate clockwise or counterclockwise, duplicate, insert blank pages, extract, or import from another PDF.",
  },
  {
    icon: ScanText,
    title: "Multi-Language OCR & Extraction",
    description:
      "Extract selectable text with exact page coordinates, or run Tesseract OCR on image-based scans with confidence scores and manual review.",
  },
  {
    icon: EyeOff,
    title: "Verified True Redaction",
    description:
      "Permanently strip sensitive content inside redacted bounding boxes and verify via text re-extraction—never just a black box floating on top.",
  },
  {
    icon: PenTool,
    title: "Signatures, Forms & Annotations",
    description:
      "Draw, type, or upload signatures, fill AcroForm fields, highlight text, draw vector shapes, add sticky notes, and insert watermarks.",
  },
  {
    icon: Lock,
    title: "Convert, Compress & Secure",
    description:
      "Merge, split, compress via Ghostscript, convert to Word/Excel/PowerPoint/Images, password-protect, unlock, and scrub metadata.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Upload or Drop Your PDF",
    detail: "Select a PDF from your device. File signatures, size, and encryption status are validated immediately.",
  },
  {
    step: "02",
    title: "Edit, Annotate & Organize",
    detail: "Work in the three-pane PDF workspace—zoom, search, edit text, sign, add images, or rearrange pages with full undo/redo.",
  },
  {
    step: "03",
    title: "Export & Verify",
    detail: "Download a clean, standards-compliant PDF while keeping your original file untouched.",
  },
];

const FAQS = [
  {
    q: "How does FolioPDF edit existing PDF text?",
    a: "PDFs store text in font-encoded streams. When a text block uses a supported standard/WinAnsi font encoding, FolioPDF lets you modify the stream directly (Mode A). When a font is subset-locked, the editor clearly flags it and lets you apply a clean formatted overlay (Mode B) or OCR replacement (Mode C).",
  },
  {
    q: "Are my uploaded documents private?",
    a: "Yes. Rendering, text extraction, annotations, and page edits execute locally in your browser whenever possible. Server-side jobs store files privately without public URLs and expire automatically according to your retention settings.",
  },
  {
    q: "Can I use FolioPDF without creating an account?",
    a: "Yes. Guest users can edit, merge, split, compress, OCR, and download PDFs immediately without signing up. Creating an account unlocks persistent document history, saved versions, and custom defaults.",
  },
  {
    q: "Is black-box redaction safe?",
    a: "Drawing a black rectangle alone is never safe redaction. FolioPDF's Redact tool permanently removes underlying text and content in the redacted regions and verifies that no text remains extractable.",
  },
];

export default function LandingPage() {
  const popularTools = PDF_TOOLS.filter((t) => t.popular);

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border)] bg-gradient-to-b from-[var(--accent)]/40 via-[var(--background)] to-[var(--background)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <Badge variant="accent" className="gap-1.5 px-3 py-1">
                  <Zap className="h-3.5 w-3.5" />
                  Production PDF Workspace
                </Badge>

                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                  Everything You Need to Work With PDF Files
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-[var(--muted-foreground)] sm:text-lg">
                  Edit, convert, organize, sign and manage your PDF documents online. Simple,
                  powerful and secure.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link href="/editor">
                    <Button size="lg">
                      <FilePenLine className="h-4 w-4" />
                      Edit PDF
                    </Button>
                  </Link>
                  <Link href="/tools">
                    <Button variant="outline" size="lg">
                      Explore PDF Tools
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    No watermarks on export
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Browser Web Worker engine
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Light & Dark workspace
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <PdfDropzone />
              </div>
            </div>
          </div>
        </section>

        {/* Main PDF Editing Features */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Built Like Desktop Document Software, Right in Your Browser
            </h2>
            <p className="mt-2.5 text-sm text-[var(--muted-foreground)] sm:text-base">
              Precision coordinate mapping, lazy-loaded high-DPI page canvases, and verifiable server engines.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MAIN_FEATURES.map((feat) => (
              <Card key={feat.title} className="transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--primary)]">
                    <feat.icon className="h-5 w-5" />
                  </div>
                  <CardTitle>{feat.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">{feat.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Popular PDF Tools */}
        <section className="border-y border-[var(--border)] bg-[var(--surface)]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Popular PDF Tools</h2>
                <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                  Jump directly into dedicated workflows for merging, splitting, compression, OCR, and signing.
                </p>
              </div>
              <Link href="/tools">
                <Button variant="outline" size="sm">
                  View all {PDF_TOOLS.length} tools
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {popularTools.map((tool) => {
                const Icon =
                  tool.slug === "merge"
                    ? Files
                    : tool.slug === "split"
                      ? Scissors
                      : tool.slug === "compress"
                        ? Minimize2
                        : tool.slug === "ocr"
                          ? ScanText
                          : tool.slug === "sign"
                            ? PenTool
                            : tool.slug === "pdf-to-word"
                              ? FileText
                              : FilePenLine;
                return (
                  <Link key={tool.id} href={tool.href} className="group">
                    <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]/50 group-hover:shadow-md">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
                            <Icon className="h-4 w-4" />
                          </span>
                          {tool.badge && <Badge variant="accent">{tool.badge}</Badge>}
                        </div>
                        <CardTitle className="mt-3 group-hover:text-[var(--primary)]">
                          {tool.name}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <CardDescription className="text-xs leading-relaxed">
                          {tool.description}
                        </CardDescription>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How FolioPDF Works</h2>
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              Three clean steps from raw document to verified output.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6"
              >
                <span className="text-xs font-bold tracking-widest text-[var(--primary)]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Why Choose & Privacy/Security */}
        <section className="border-y border-[var(--border)] bg-[var(--surface)]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--primary)]">
                  <Server className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Why Professionals Choose FolioPDF</h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Engineered for real document fidelity, not superficial demos.
                  </p>
                </div>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-[var(--muted-foreground)]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">Transparent editing modes:</strong>{" "}
                    clearly distinguishes native stream replacement, overlay boxes, and OCR layers.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">Non-destructive versioning:</strong>{" "}
                    original files remain unchanged; every export creates a clean new artifact.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">Responsive mobile & desktop:</strong>{" "}
                    purpose-built mobile editing bar rather than a shrunken desktop UI.
                  </span>
                </li>
              </ul>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Privacy & Document Security</h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Zero third-party AI sharing and automatic expiration cleanup.
                  </p>
                </div>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-[var(--muted-foreground)]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">Strict file validation:</strong>{" "}
                    verifies `%PDF-` magic bytes, MIME type, structural health, and encryption state.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">Private scoped downloads:</strong>{" "}
                    signed download tokens with ownership checks—never publicly exposed URLs.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    <strong className="text-[var(--foreground)]">True content redaction:</strong>{" "}
                    verifies redacted text is unrecoverable after export.
                  </span>
                </li>
              </ul>
              <div className="mt-5">
                <Link href="/privacy">
                  <Button variant="outline" size="sm">
                    Read Privacy Policy
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-4">
            {FAQS.map((faq) => (
              <Card key={faq.q} className="p-5">
                <h3 className="text-sm font-semibold sm:text-base">{faq.q}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {faq.a}
                </p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
