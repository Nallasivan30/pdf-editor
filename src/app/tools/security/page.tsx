"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Download, Eraser, Loader2, Lock, Unlock, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ToolShell, triggerBlobDownload } from "@/components/pdf-tools/tool-shell";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";

type SecurityMode = "protect" | "unlock" | "strip-metadata";

function SecurityPdfInner() {
  const { pushToast } = useToast();
  const searchParams = useSearchParams();
  const m = searchParams.get("mode") as SecurityMode | null;
  const initialMode: SecurityMode =
    m === "protect" || m === "unlock" || m === "strip-metadata" ? m : "protect";
  const [mode, setMode] = React.useState<SecurityMode>(initialMode);
  const [file, setFile] = React.useState<File | null>(null);
  const [password, setPassword] = React.useState("");
  const [allowPrinting, setAllowPrinting] = React.useState(true);
  const [allowCopying, setAllowCopying] = React.useState(false);
  const [running, setRunning] = React.useState(false);

  const handleSubmit = async () => {
    if (!file) return;
    setRunning(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("action", mode);
      form.append("password", password);
      form.append("allowPrinting", String(allowPrinting));
      form.append("allowCopying", String(allowCopying));

      const res = await fetch("/api/pdf/security", { method: "POST", body: form });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Operation failed");
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, `${mode}-${file.name}`);
      pushToast({ title: "Security operation complete", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Security error",
        description: err instanceof Error ? err.message : "Could not process PDF",
        variant: "error",
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <ToolShell
      title="PDF Security & Privacy"
      description="Password-protect PDFs with permissions, unlock authorized PDFs, or scrub document metadata."
      badge="Security"
    >
      <Card className="space-y-5 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium">Security Action</label>
          <Select value={mode} onChange={(e) => setMode(e.target.value as SecurityMode)}>
            <option value="protect">Protect PDF with Password & Permissions</option>
            <option value="unlock">Unlock PDF (Authorized Password Required)</option>
            <option value="strip-metadata">Remove Metadata (Author, Title, Producer)</option>
          </Select>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center hover:border-[var(--primary)]">
          <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
          <span className="mt-2 text-sm font-semibold">{file ? file.name : "Select PDF file"}</span>
          <span className="mt-1 text-xs text-[var(--muted-foreground)]">
            {file ? formatBytes(file.size) : "Encrypted or unencrypted PDF"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {mode !== "strip-metadata" && (
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                {mode === "protect" ? "Set Document Password" : "Enter Authorized Password"}
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            {mode === "protect" && (
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowPrinting}
                    onChange={(e) => setAllowPrinting(e.target.checked)}
                  />
                  Allow Printing
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowCopying}
                    onChange={(e) => setAllowCopying(e.target.checked)}
                  />
                  Allow Text Copying
                </label>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            onClick={handleSubmit}
            disabled={!file || running || (mode !== "strip-metadata" && !password)}
            size="lg"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === "protect" ? (
              <Lock className="h-4 w-4" />
            ) : mode === "unlock" ? (
              <Unlock className="h-4 w-4" />
            ) : (
              <Eraser className="h-4 w-4" />
            )}
            Run & Download
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </ToolShell>
  );
}

export default function SecurityPdfPage() {
  return (
    <React.Suspense fallback={null}>
      <SecurityPdfInner />
    </React.Suspense>
  );
}
