import { Footer } from "@/components/layout/footer";
import { Card } from "@/components/ui/card";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          Last updated: November 2026
        </p>

        <Card className="mt-8 space-y-5 p-6 text-sm leading-relaxed text-[var(--muted-foreground)]">
          <section>
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              1. Authorized Document Use
            </h2>
            <p className="mt-1">
              You retain all rights and ownership over documents you upload or edit. You agree to only
              unlock, edit, or redact documents for which you hold legal authorization.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              2. Service Accuracy Disclosures
            </h2>
            <p className="mt-1">
              OCR results and PDF-to-Office format conversions are best-effort reconstructions and should
              be reviewed before legal or regulatory filing. Always verify redacted documents with the
              built-in post-redaction extraction check.
            </p>
          </section>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
