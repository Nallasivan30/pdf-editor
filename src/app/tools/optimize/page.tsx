"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Download, Layers, Loader2, UploadCloud, Wrench, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";

type OptimizeMode = "repair" | "flatten" | "web";

function OptimizePdfInner() {
  const { pushToast } = useToast();
  const searchParams = useSearchParams();
  const m = searchParams.get("mode") as OptimizeMode | null;
  const initialMode: OptimizeMode =
    m === "repair" || m === "flatten" || m === "web" ? m : "flatten";
  const [mode, setMode] = React.useState<OptimizeMode>(initialMode);
  const [file, setFile] = React.useState<File | null>(null);
  const [running, setRunning] = React.useState(false);

  const handleRun = async () => {
    if (!file) return;
    setRunning(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("action", mode);
      const res = await fetch("/api/pdf/security", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Optimization failed");
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, `${mode}-${file.name}`);
      pushToast({ title: "PDF processed successfully", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Processing error",
        description: err instanceof Error ? err.message : "Could not process PDF",
        variant: "error",
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <ToolShell
      title="Repair, Flatten & Web Optimize"
      description="Flatten interactive forms, rebuild damaged PDF cross-reference tables, or optimize for fast web streaming."
      badge="Optimize"
    >
      <Card className="space-y-5 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium">Optimization Operation</label>
          <Select value={mode} onChange={(e) => setMode(e.target.value as OptimizeMode)}>
            <option value="flatten">Flatten PDF (bake interactive form fields into page)</option>
            <option value="repair">Repair PDF (rebuild xref & streams via Ghostscript)</option>
            <option value="web">Optimize PDF for Web (Fast Web View)</option>
          </Select>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Upload PDF"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? formatBytes(file.size) : "Select any PDF document"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="flex justify-end">
          <Button onClick={handleRun} disabled={!file || running} size="lg">
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === "flatten" ? (
              <Layers className="h-4 w-4" />
            ) : mode === "repair" ? (
              <Wrench className="h-4 w-4" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            Process & Download
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}

export default function OptimizePdfPage() {
  return (
    <React.Suspense fallback={null}>
      <OptimizePdfInner />
    </React.Suspense>
  );
}
