"use client";

import * as React from "react";
import { Download, Loader2, Minimize2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { cn, formatBytes } from "@/lib/utils";

const PRESETS = [
  { id: "screen" as const, label: "Extreme Compression", desc: "72 DPI images — smallest file size for web/email" },
  { id: "ebook" as const, label: "Balanced (Recommended)", desc: "150 DPI images — sharp screen reading & compact size" },
  { id: "printer" as const, label: "High Quality", desc: "300 DPI images — print-ready clarity with stream optimization" },
];

export default function CompressPdfPage() {
  const { pushToast } = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [preset, setPreset] = React.useState<"screen" | "ebook" | "printer">("ebook");
  const [running, setRunning] = React.useState(false);
  const [stats, setStats] = React.useState<{
    originalSize: number;
    compressedSize: number;
    reductionPercent: number;
    engine: string;
  } | null>(null);

  const handleCompress = async () => {
    if (!file) return;
    setRunning(true);
    setStats(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("preset", preset);
      const res = await fetch("/api/pdf/compress", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Compression failed");
      }

      const originalSize = Number(res.headers.get("X-Original-Size") || file.size);
      const compressedSize = Number(res.headers.get("X-Compressed-Size") || 0);
      const reductionPercent = Number(res.headers.get("X-Reduction-Percent") || 0);
      const engine = res.headers.get("X-Compression-Engine") || "ghostscript";

      const blob = await res.blob();
      setStats({
        originalSize,
        compressedSize: compressedSize || blob.size,
        reductionPercent,
        engine,
      });
      triggerBlobDownload(blob, `compressed-${file.name}`);
      pushToast({
        title: `Compressed by ${reductionPercent}%`,
        description: `${formatBytes(originalSize)} → ${formatBytes(compressedSize || blob.size)}`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Compression error",
        description: err instanceof Error ? err.message : "Could not compress PDF",
        variant: "error",
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <ToolShell
      title="Compress PDF"
      description="Reduce PDF file size using Ghostscript optimization presets while preserving readability."
      badge="Optimize"
    >
      <Card className="space-y-5 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Select PDF to compress"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? formatBytes(file.size) : "Original document remains untouched"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setStats(null);
            }}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                preset === p.id
                  ? "border-[var(--primary)] bg-[var(--accent)]/60"
                  : "border-[var(--border)] bg-[var(--surface-elevated)] hover:bg-[var(--muted)]"
              )}
            >
              <p className="text-xs font-semibold">{p.label}</p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{p.desc}</p>
            </button>
          ))}
        </div>

        {stats && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div>
              <strong>{formatBytes(stats.originalSize)}</strong> →{" "}
              <strong>{formatBytes(stats.compressedSize)}</strong> ({stats.reductionPercent}% smaller)
            </div>
            <Badge variant="success">Engine: {stats.engine}</Badge>
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={handleCompress} disabled={!file || running} size="lg">
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Compressing…
              </>
            ) : (
              <>
                <Minimize2 className="h-4 w-4" />
                Compress & Download
                <Download className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}
