"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRightLeft, Download, Info, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";
import type { ConversionMode } from "@/services/pdf/pdf-conversion-service";

const MODE_META: Record<
  ConversionMode,
  { label: string; accept: string; multiple?: boolean; limitation: string }
> = {
  "pdf-to-docx": {
    label: "PDF to Word (.docx)",
    accept: ".pdf,application/pdf",
    limitation:
      "Reconstructs text lines and paragraphs from selectable PDF text. Complex multi-column illustrations are simplified; scanned PDFs require OCR first.",
  },
  "pdf-to-xlsx": {
    label: "PDF to Excel (.xlsx)",
    accept: ".pdf,application/pdf",
    limitation:
      "Infers spreadsheet columns from horizontal coordinate gaps. Merged cells or borderless tables may need column tuning.",
  },
  "pdf-to-pptx": {
    label: "PDF to PowerPoint (.pptx)",
    accept: ".pdf,application/pdf",
    limitation:
      "Creates one slide per PDF page with editable extracted text boxes. Complex vector art is not converted to PowerPoint shapes.",
  },
  "pdf-to-jpg": {
    label: "PDF to JPG",
    accept: ".pdf,application/pdf",
    limitation: "Renders pages at 150 DPI. Multi-page PDFs download as a ZIP archive.",
  },
  "pdf-to-png": {
    label: "PDF to PNG",
    accept: ".pdf,application/pdf",
    limitation: "Lossless 150 DPI page rendering. Multi-page PDFs download as a ZIP archive.",
  },
  "pdf-to-txt": {
    label: "PDF to Plain Text (.txt)",
    accept: ".pdf,application/pdf",
    limitation: "Extracts selectable text layer. Image-only scans require OCR.",
  },
  "images-to-pdf": {
    label: "Images (JPG / PNG / WebP) to PDF",
    accept: "image/png,image/jpeg,image/webp",
    multiple: true,
    limitation: "Supports page size, orientation, margins, and image scaling.",
  },
  "office-to-pdf": {
    label: "Word / Excel / PowerPoint to PDF",
    accept: ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.csv",
    limitation: "Uses server headless LibreOffice rendering for accurate Office-to-PDF output.",
  },
};

function ConvertPdfInner() {
  const { pushToast } = useToast();
  const searchParams = useSearchParams();
  const param = searchParams.get("mode") as ConversionMode | null;
  const initialMode: ConversionMode = param && param in MODE_META ? param : "pdf-to-docx";

  const [mode, setMode] = React.useState<ConversionMode>(initialMode);
  const [files, setFiles] = React.useState<File[]>([]);
  const [pageSize, setPageSize] = React.useState<"a4" | "letter" | "fit">("a4");
  const [orientation, setOrientation] = React.useState<"portrait" | "landscape">("portrait");
  const [marginPt, setMarginPt] = React.useState(24);
  const [scaleMode, setScaleMode] = React.useState<"contain" | "fill">("contain");
  const [converting, setConverting] = React.useState(false);

  const meta = MODE_META[mode];

  const handleConvert = async () => {
    if (files.length === 0) return;
    setConverting(true);
    try {
      const form = new FormData();
      form.append("mode", mode);
      if (mode === "images-to-pdf") {
        files.forEach((f) => form.append("files", f));
        form.append("pageSize", pageSize);
        form.append("orientation", orientation);
        form.append("marginPt", String(marginPt));
        form.append("scaleMode", scaleMode);
      } else {
        form.append("file", files[0]!);
      }

      const res = await fetch("/api/pdf/convert", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Conversion failed");
      }

      const disp = res.headers.get("Content-Disposition") || "";
      const match = disp.match(/filename="([^"]+)"/);
      const fileName = match?.[1] || "converted-output";
      const notes = res.headers.get("X-Conversion-Notes");
      const blob = await res.blob();
      triggerBlobDownload(blob, fileName);

      pushToast({
        title: "Conversion complete",
        description: notes ? decodeURIComponent(notes) : fileName,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Conversion failed",
        description: err instanceof Error ? err.message : "Could not convert file",
        variant: "error",
      });
    } finally {
      setConverting(false);
    }
  };

  return (
    <ToolShell
      title="Convert PDF & Documents"
      description="Convert PDFs to Word, Excel, PowerPoint, JPG, PNG, TXT—or convert images and Office files to PDF."
      badge="Convert"
    >
      <Card className="space-y-5 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium">Conversion Format</label>
          <Select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as ConversionMode);
              setFiles([]);
            }}
          >
            {Object.entries(MODE_META).map(([key, info]) => (
              <option key={key} value={key}>
                {info.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{meta.limitation}</span>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">
            {files.length > 0
              ? `${files.length} file(s) selected (${files.map((f) => f.name).join(", ")})`
              : `Upload file${meta.multiple ? "s" : ""} for ${meta.label}`}
          </span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {files[0] ? formatBytes(files.reduce((a, f) => a + f.size, 0)) : `Accepted: ${meta.accept}`}
          </span>
          <input
            type="file"
            multiple={Boolean(meta.multiple)}
            accept={meta.accept}
            className="hidden"
            onChange={(e) => {
              const list = e.target.files ? Array.from(e.target.files) : [];
              setFiles(list);
            }}
          />
        </label>

        {mode === "images-to-pdf" && (
          <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Page Size</label>
              <Select value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)}>
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
                <option value="fit">Fit to Image</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Orientation</label>
              <Select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as typeof orientation)}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Margins (pt)</label>
              <Input
                type="number"
                min={0}
                max={72}
                value={marginPt}
                onChange={(e) => setMarginPt(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Image Scaling</label>
              <Select value={scaleMode} onChange={(e) => setScaleMode(e.target.value as typeof scaleMode)}>
                <option value="contain">Contain (no crop)</option>
                <option value="fill">Fill page</option>
              </Select>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={handleConvert} disabled={files.length === 0 || converting} size="lg">
            {converting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Converting…
              </>
            ) : (
              <>
                <ArrowRightLeft className="h-4 w-4" />
                Convert & Download
                <Download className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}

export default function ConvertPdfPage() {
  return (
    <React.Suspense fallback={null}>
      <ConvertPdfInner />
    </React.Suspense>
  );
}
