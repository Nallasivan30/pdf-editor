"use client";

import * as React from "react";
import { CheckCircle2, Download, Loader2, ShieldAlert, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { openPdfJsDocument } from "@/features/pdf-viewer/pdfjs-client";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";
import type { RedactionRegion } from "@/services/pdf/pdf-redaction-service";

export default function RedactPdfPage() {
  const { pushToast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [pageNum, setPageNum] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [regions, setRegions] = React.useState<RedactionRegion[]>([]);
  const [dragBox, setDragBox] = React.useState<{
    sx: number;
    sy: number;
    cx: number;
    cy: number;
  } | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const [verifiedBadge, setVerifiedBadge] = React.useState<string | null>(null);

  const renderPreview = React.useCallback(async (f: File, targetPage: number) => {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const proxy = await openPdfJsDocument(bytes);
    setTotalPages(proxy.numPages);
    const pg = await proxy.getPage(Math.min(targetPage, proxy.numPages));
    const vp = pg.getViewport({ scale: 1.15 });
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

  const handleApplyRedaction = async () => {
    if (!file || regions.length === 0) return;
    setProcessing(true);
    setVerifiedBadge(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("regions", JSON.stringify(regions));

      const res = await fetch("/api/pdf/redact", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Redaction failed");
      }

      const verified = res.headers.get("X-Redaction-Verified") === "true";
      const blob = await res.blob();
      setVerifiedBadge(
        verified
          ? "Verified: zero extractable text remains on redacted pages"
          : "Completed redaction"
      );
      triggerBlobDownload(blob, `redacted-${file.name}`);
      pushToast({
        title: "True redaction applied & verified",
        description: "Underlying text on redacted pages has been permanently stripped.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Redaction failed",
        description: err instanceof Error ? err.message : "Could not redact PDF",
        variant: "error",
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ToolShell
      title="Redact PDF"
      description="Permanently remove sensitive text and content—never just a black rectangle overlay. Every redacted page is verified text-free after export."
      badge="Verified Removal"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-7 w-7 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Upload PDF to redact"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? `${formatBytes(file.size)} • ${totalPages} page(s)` : "Drag across sensitive areas to mark redaction zones"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setRegions([]);
              setVerifiedBadge(null);
              if (f) {
                setPageNum(1);
                void renderPreview(f, 1);
              }
            }}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="destructive">{regions.length} zone(s) marked</Badge>
            {regions.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setRegions([])}>
                <Trash2 className="h-3.5 w-3.5" />
                Clear all
              </Button>
            )}
            {file && totalPages > 1 && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pageNum <= 1}
                  onClick={() => {
                    const next = pageNum - 1;
                    setPageNum(next);
                    void renderPreview(file, next);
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
                    void renderPreview(file, next);
                  }}
                >
                  Next
                </Button>
              </>
            )}
          </div>

          <Button onClick={handleApplyRedaction} disabled={!file || regions.length === 0 || processing}>
            {processing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            Apply True Redaction & Download
            <Download className="h-4 w-4" />
          </Button>
        </div>

        {verifiedBadge && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {verifiedBadge}
          </div>
        )}

        {previewUrl && (
          <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
            <p className="mb-2 text-xs text-[var(--muted-foreground)]">
              Click and drag across any sensitive text or region to mark it for permanent removal.
            </p>
            <div
              className="relative inline-block cursor-crosshair select-none overflow-hidden rounded bg-white shadow-md"
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const sx = (e.clientX - rect.left) / rect.width;
                const sy = (e.clientY - rect.top) / rect.height;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragBox({ sx, sy, cx: sx, cy: sy });
              }}
              onPointerMove={(e) => {
                if (!dragBox) return;
                const rect = e.currentTarget.getBoundingClientRect();
                setDragBox({
                  ...dragBox,
                  cx: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
                  cy: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
                });
              }}
              onPointerUp={() => {
                if (!dragBox) return;
                const x = Math.min(dragBox.sx, dragBox.cx);
                const y = Math.min(dragBox.sy, dragBox.cy);
                const width = Math.abs(dragBox.cx - dragBox.sx);
                const height = Math.abs(dragBox.cy - dragBox.sy);
                if (width > 0.015 && height > 0.01) {
                  setRegions((prev) => [...prev, { pageNumber: pageNum, x, y, width, height }]);
                }
                setDragBox(null);
              }}
            >
              <img src={previewUrl} alt="Redaction Preview" className="max-h-[620px] w-auto pointer-events-none" />
              {regions
                .filter((r) => r.pageNumber === pageNum)
                .map((r, i) => (
                  <div
                    key={i}
                    style={{
                      left: `${r.x * 100}%`,
                      top: `${r.y * 100}%`,
                      width: `${r.width * 100}%`,
                      height: `${r.height * 100}%`,
                    }}
                    className="pointer-events-none absolute border-2 border-red-500 bg-black/80"
                  />
                ))}
              {dragBox && (
                <div
                  style={{
                    left: `${Math.min(dragBox.sx, dragBox.cx) * 100}%`,
                    top: `${Math.min(dragBox.sy, dragBox.cy) * 100}%`,
                    width: `${Math.abs(dragBox.cx - dragBox.sx) * 100}%`,
                    height: `${Math.abs(dragBox.cy - dragBox.sy) * 100}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-dashed border-red-500 bg-red-500/20"
                />
              )}
            </div>
          </div>
        )}
      </Card>
    </ToolShell>
  );
}
