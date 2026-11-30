"use client";

import * as React from "react";
import { Download, Loader2, PenTool, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { SignatureModal } from "@/features/signatures/signature-modal";
import { openPdfJsDocument } from "@/features/pdf-viewer/pdfjs-client";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";
import { PDFDocument } from "@cantoo/pdf-lib";

export default function SignPdfPage() {
  const { pushToast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [bytes, setBytes] = React.useState<Uint8Array | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [pageNum, setPageNum] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [sigDataUrl, setSigDataUrl] = React.useState<string | null>(null);
  const [sigPos, setSigPos] = React.useState({ x: 0.58, y: 0.78, w: 0.28, h: 0.1 });
  const [modalOpen, setModalOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  const renderPreview = React.useCallback(async (pdfBytes: Uint8Array, targetPage: number) => {
    const proxy = await openPdfJsDocument(pdfBytes);
    setTotalPages(proxy.numPages);
    const pg = await proxy.getPage(Math.min(targetPage, proxy.numPages));
    const vp = pg.getViewport({ scale: 1.1 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      setPreviewUrl(canvas.toDataURL("image/png"));
    }
    await proxy.cleanup();
  }, []);

  const handleFile = async (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    const b = new Uint8Array(await f.arrayBuffer());
    setBytes(b);
    setPageNum(1);
    await renderPreview(b, 1);
  };

  const handleExportSigned = async () => {
    if (!bytes || !sigDataUrl) return;
    setExporting(true);
    try {
      const doc = await PDFDocument.load(bytes);
      const page = doc.getPage(pageNum - 1);
      const { width, height } = page.getSize();
      const b64 = sigDataUrl.split(",")[1] ?? "";
      const bin = atob(b64);
      const sigBytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) sigBytes[i] = bin.charCodeAt(i);
      const embedded = await doc.embedPng(sigBytes);
      page.drawImage(embedded, {
        x: sigPos.x * width,
        y: height - (sigPos.y + sigPos.h) * height,
        width: sigPos.w * width,
        height: sigPos.h * height,
      });
      const out = await doc.save();
      triggerBlobDownload(
        new Blob([new Uint8Array(out)], { type: "application/pdf" }),
        `signed-${file?.name || "document.pdf"}`
      );
      pushToast({ title: "Signed PDF exported", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Signing failed",
        description: err instanceof Error ? err.message : "Could not sign PDF",
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <ToolShell
      title="Sign PDF"
      description="Draw, type, or upload a signature, click anywhere on the page preview to place it, and download your signed PDF."
      badge="Edit"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-7 w-7 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Upload PDF to sign"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? `${formatBytes(file.size)} • ${totalPages} page(s)` : "Local browser signing"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setModalOpen(true)}>
              <PenTool className="h-4 w-4" />
              {sigDataUrl ? "Change Signature" : "Create Signature"}
            </Button>
            {bytes && totalPages > 1 && (
              <div className="flex items-center gap-1.5 text-xs">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pageNum <= 1}
                  onClick={() => {
                    const next = pageNum - 1;
                    setPageNum(next);
                    void renderPreview(bytes, next);
                  }}
                >
                  Prev
                </Button>
                <span>
                  Page {pageNum}/{totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pageNum >= totalPages}
                  onClick={() => {
                    const next = pageNum + 1;
                    setPageNum(next);
                    void renderPreview(bytes, next);
                  }}
                >
                  Next
                </Button>
              </div>
            )}
          </div>

          <Button onClick={handleExportSigned} disabled={!bytes || !sigDataUrl || exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download Signed PDF
          </Button>
        </div>

        {previewUrl && (
          <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
            <p className="mb-2 text-xs text-[var(--muted-foreground)]">
              Click anywhere on the page below to position your signature
            </p>
            <div
              className="relative inline-block cursor-crosshair overflow-hidden rounded bg-white shadow-md"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = Math.min(0.7, Math.max(0, (e.clientX - rect.left) / rect.width - sigPos.w / 2));
                const ny = Math.min(0.88, Math.max(0, (e.clientY - rect.top) / rect.height - sigPos.h / 2));
                setSigPos((p) => ({ ...p, x: nx, y: ny }));
              }}
            >
              <img src={previewUrl} alt="PDF Page Preview" className="max-h-[620px] w-auto" />
              {sigDataUrl && (
                <img
                  src={sigDataUrl}
                  alt="Signature Placement"
                  style={{
                    left: `${sigPos.x * 100}%`,
                    top: `${sigPos.y * 100}%`,
                    width: `${sigPos.w * 100}%`,
                    height: `${sigPos.h * 100}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-dashed border-[var(--primary)] bg-white/50 object-contain"
                />
              )}
            </div>
          </div>
        )}
      </Card>

      <SignatureModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSelectSignature={(url) => setSigDataUrl(url)}
      />
    </ToolShell>
  );
}
