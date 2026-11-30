"use client";

import * as React from "react";
import { Download, Loader2, Scissors, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";

export default function SplitPdfPage() {
  const { pushToast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [pageCount, setPageCount] = React.useState<number | null>(null);
  const [mode, setMode] = React.useState<"ranges" | "every-n" | "extract">("ranges");
  const [ranges, setRanges] = React.useState("1-2, 3");
  const [everyN, setEveryN] = React.useState(1);
  const [processing, setProcessing] = React.useState(false);

  const handleSelectFile = async (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    try {
      const { PDFDocument } = await import("@cantoo/pdf-lib");
      const doc = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()), {
        ignoreEncryption: true,
      });
      const count = doc.getPageCount();
      setPageCount(count);
      setRanges(count > 1 ? `1-${Math.ceil(count / 2)}, ${Math.ceil(count / 2) + 1}-${count}` : "1");
    } catch {
      setPageCount(null);
    }
  };

  const handleSplit = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", mode);
      form.append("ranges", ranges);
      form.append("everyN", String(everyN));

      const res = await fetch("/api/pdf/split", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Split failed");
      }
      const disp = res.headers.get("Content-Disposition") || "";
      const nameMatch = disp.match(/filename="([^"]+)"/);
      const fileName = nameMatch?.[1] || "split-output.pdf";
      const blob = await res.blob();
      triggerBlobDownload(blob, fileName);
      pushToast({ title: "PDF split complete", description: `Downloaded ${fileName}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: "Split error",
        description: err instanceof Error ? err.message : "Could not split PDF",
        variant: "error",
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ToolShell
      title="Split & Extract PDF"
      description="Split by custom page ranges, extract selected pages into a new PDF, or divide every N pages."
      badge="Organize"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">
            {file ? file.name : "Choose a PDF document to split"}
          </span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file
              ? `${formatBytes(file.size)}${pageCount ? ` • ${pageCount} pages` : ""}`
              : "Supports single PDF documents"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => void handleSelectFile(e.target.files?.[0])}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Split Mode</label>
            <Select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="ranges">Split by ranges (1 PDF or ZIP)</option>
              <option value="extract">Extract into single combined PDF</option>
              <option value="every-n">Split every N pages</option>
            </Select>
          </div>

          {mode === "every-n" ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Pages per split file</label>
              <Input
                type="number"
                min={1}
                max={pageCount || 500}
                value={everyN}
                onChange={(e) => setEveryN(Number(e.target.value) || 1)}
              />
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Page Ranges (comma-separated, e.g. 1-3, 5)
              </label>
              <Input value={ranges} onChange={(e) => setRanges(e.target.value)} />
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSplit} disabled={!file || processing} size="lg">
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Splitting…
              </>
            ) : (
              <>
                <Scissors className="h-4 w-4" />
                Split PDF
                <Download className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}
