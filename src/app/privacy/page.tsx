import { Footer } from "@/components/layout/footer";
import { Card } from "@/components/ui/card";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          Last updated: November 2026
        </p>

        <Card className="mt-8 space-y-5 p-6 text-sm leading-relaxed text-[var(--muted-foreground)]">
          <section>
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              1. Local-First Processing
            </h2>
            <p className="mt-1">
              FolioPDF renders pages, extracts text, performs overlays, draws annotations, and reorders
              pages locally in your browser using Web Workers whenever possible. Document bytes remain on
              your device unless you invoke a server-side tool (such as Ghostscript compression, true
              redaction verification, Office conversion, or cloud version saving).
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              2. Private Storage & Expiration
            </h2>
            <p className="mt-1">
              Files sent to server endpoints are stored in private, non-public storage scoped to your
              authenticated user ID or secure guest session token. Temporary files expire automatically
              according to the configured retention window (default 24 hours).
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              3. No Unconsented Third-Party AI or OCR
            </h2>
            <p className="mt-1">
              FolioPDF never forwards your PDF documents to external third-party AI or commercial OCR APIs.
              All OCR runs locally inside our isolated Tesseract engine.
            </p>
          </section>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
