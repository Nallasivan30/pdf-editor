"use client";

import * as React from "react";
import { Copy, Download, FileText, Loader2, ScanText, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, Textarea } from "@/components/ui/input";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { OCR_LANGUAGES } from "@/constants/tools";
import { formatBytes } from "@/lib/utils";

interface OcrPageItem {
  pageNumber: number;
  text: string;
  confidence: number;
}

export default function OcrPdfPage() {
  const { pushToast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [language, setLanguage] = React.useState("eng");
  const [running, setRunning] = React.useState(false);
  const [pages, setPages] = React.useState<OcrPageItem[]>([]);

  const handleRunOcr = async () => {
    if (!file) return;
    setRunning(true);
    setPages([]);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", language);

      const res = await fetch("/api/pdf/ocr", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "OCR failed");
      }
      const data = (await res.json()) as { pages?: OcrPageItem[] };
      setPages(data.pages ?? []);
      pushToast({
        title: `OCR completed (${data.pages?.length ?? 0} page(s))`,
        description: "Review and correct any recognized text below.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "OCR error",
        description: err instanceof Error ? err.message : "Could not run OCR",
        variant: "error",
      });
    } finally {
      setRunning(false);
    }
  };

  const combinedText = pages
    .map((p) => `=== Page ${p.pageNumber} (${p.confidence}% confidence) ===\n${p.text}`)
    .join("\n\n");

  const handleExportDocx = async () => {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const doc = new Document({
      sections: [
        {
          children: combinedText.split(/\r?\n/).map(
            (line) => new Paragraph({ children: [new TextRun(line)] })
          ),
        },
      ],
    });
    const blob = await Packer.toBlob(doc);
    triggerBlobDownload(blob, `${(file?.name || "ocr").replace(/\.pdf$/i, "")}-ocr.docx`);
  };

  return (
    <ToolShell
      title="OCR Scanned PDF"
      description="Extract text from image-based or scanned PDFs with multi-language Tesseract OCR, confidence reporting, and manual review."
      badge="OCR"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Upload scanned PDF"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? formatBytes(file.size) : "Processes up to 15 pages per job with confidence scoring"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPages([]);
            }}
          />
        </label>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label className="mb-1.5 block text-xs font-medium">OCR Language Pack</label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {OCR_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.code})
                </option>
              ))}
            </Select>
          </div>
          <Button onClick={handleRunOcr} disabled={!file || running} size="lg">
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running Tesseract OCR…
              </>
            ) : (
              <>
                <ScanText className="h-4 w-4" />
                Run OCR
              </>
            )}
          </Button>
        </div>

        {pages.length > 0 && (
          <div className="space-y-4 border-t border-[var(--border)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Review & Correct OCR Output</h2>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void navigator.clipboard.writeText(combinedText)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    triggerBlobDownload(
                      new Blob([combinedText], { type: "text/plain;charset=utf-8" }),
                      "ocr-text.txt"
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  TXT
                </Button>
                <Button variant="outline" size="sm" onClick={() => void handleExportDocx()}>
                  <FileText className="h-3.5 w-3.5" />
                  DOCX
                </Button>
              </div>
            </div>

            {pages.map((pg, idx) => (
              <div key={pg.pageNumber} className="space-y-1.5 rounded-xl border border-[var(--border)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Page {pg.pageNumber}</span>
                  <Badge variant={pg.confidence >= 75 ? "success" : "warning"}>
                    {pg.confidence}% confidence
                  </Badge>
                </div>
                <Textarea
                  value={pg.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPages((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: val } : item))
                    );
                  }}
                  className="min-h-[140px] font-mono text-xs"
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </ToolShell>
  );
}
