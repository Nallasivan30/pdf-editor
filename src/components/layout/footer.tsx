import Link from "next/link";
import { FileText, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
                <FileText className="h-4 w-4" />
              </span>
              <span>FolioPDF</span>
            </Link>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              Fast, transparent online PDF editing, conversion, OCR, and document security. Local-first
              browser processing paired with verifiable server-side tools.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs text-[var(--muted-foreground)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Private by design
            </div>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Editor & Organize
            </h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/editor" className="hover:text-[var(--primary)]">PDF Editor</Link></li>
              <li><Link href="/tools/merge" className="hover:text-[var(--primary)]">Merge PDF</Link></li>
              <li><Link href="/tools/split" className="hover:text-[var(--primary)]">Split PDF</Link></li>
              <li><Link href="/tools/sign" className="hover:text-[var(--primary)]">Sign PDF</Link></li>
              <li><Link href="/tools/redact" className="hover:text-[var(--primary)]">Redact PDF</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Convert & Optimize
            </h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/tools/compress" className="hover:text-[var(--primary)]">Compress PDF</Link></li>
              <li><Link href="/tools/ocr" className="hover:text-[var(--primary)]">OCR Scanned PDF</Link></li>
              <li><Link href="/tools/convert?mode=pdf-to-docx" className="hover:text-[var(--primary)]">PDF to Word</Link></li>
              <li><Link href="/tools/convert?mode=images-to-pdf" className="hover:text-[var(--primary)]">Images to PDF</Link></li>
              <li><Link href="/tools/security" className="hover:text-[var(--primary)]">Protect & Unlock</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Workspace & Legal
            </h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/tools" className="hover:text-[var(--primary)]">All PDF Tools</Link></li>
              <li><Link href="/dashboard" className="hover:text-[var(--primary)]">Dashboard</Link></li>
              <li><Link href="/history" className="hover:text-[var(--primary)]">Document History</Link></li>
              <li><Link href="/settings" className="hover:text-[var(--primary)]">Settings</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--primary)]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--primary)]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row">
          <p>© {new Date().getFullYear()} FolioPDF. Built for reliable document workflows.</p>
          <p>Original uploads remain untouched unless you choose to replace them.</p>
        </div>
      </div>
    </footer>
  );
}
