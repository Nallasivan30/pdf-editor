"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Download, Files, Loader2, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";
import { APP_LIMITS } from "@/constants/tools";

export default function MergePdfPage() {
  const { pushToast } = useToast();
  const [files, setFiles] = React.useState<File[]>([]);
  const [merging, setMerging] = React.useState(false);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const pdfs = Array.from(list).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (pdfs.length === 0) {
      pushToast({ title: "Please select valid .pdf files", variant: "error" });
      return;
    }
    setFiles((prev) => [...prev, ...pdfs].slice(0, APP_LIMITS.MAX_MERGE_FILES));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    const [item] = copy.splice(idx, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setFiles(copy);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      pushToast({ title: "Select at least 2 PDFs to merge", variant: "error" });
      return;
    }
    setMerging(true);
    try {
      const form = new FormData();
      files.forEach((f) => form.append("files", f));
      const res = await fetch("/api/pdf/merge", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Merge failed");
      }
      const totalPages = res.headers.get("X-Total-Pages");
      const blob = await res.blob();
      triggerBlobDownload(blob, "merged-foliopdf.pdf");
      pushToast({
        title: "PDFs merged successfully",
        description: totalPages ? `${totalPages} total pages` : undefined,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Merge error",
        description: err instanceof Error ? err.message : "Could not merge files",
        variant: "error",
      });
    } finally {
      setMerging(false);
    }
  };

  return (
    <ToolShell
      title="Merge PDF"
      description="Combine multiple PDF documents in the exact order you want."
      badge="Organize"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">Click to add PDF files</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            Up to {APP_LIMITS.MAX_MERGE_FILES} PDFs per merge
          </span>
          <input
            type="file"
            multiple
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((file, idx) => (
              <div
                key={`${file.name}_${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--accent)] text-xs font-semibold text-[var(--primary)]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{file.name}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">{formatBytes(file.size)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => move(idx, -1)} disabled={idx === 0}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => move(idx, 1)}
                    disabled={idx === files.length - 1}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={handleMerge} disabled={files.length < 2 || merging} size="lg">
            {merging ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Merging…
              </>
            ) : (
              <>
                <Files className="h-4 w-4" />
                Merge {files.length} PDFs & Download
                <Download className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}
