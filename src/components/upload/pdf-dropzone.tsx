"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  UploadCloud,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatBytes } from "@/lib/utils";
import { validatePdfBytes, validatePdfFileMeta } from "@/lib/pdf/validation";
import { APP_LIMITS } from "@/constants/tools";
import { useDocumentStore } from "@/stores/document-store";
import { useEditorStore } from "@/stores/editor-store";

interface PdfDropzoneProps {
  onLoaded?: (result: { documentId: string; fileName: string; bytes: Uint8Array }) => void;
  autoOpenEditor?: boolean;
  compact?: boolean;
  className?: string;
}

type UploadPhase = "idle" | "validating" | "uploading" | "ready" | "error";

export function PdfDropzone({
  onLoaded,
  autoOpenEditor = true,
  compact = false,
  className,
}: PdfDropzoneProps) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const loadDocument = useDocumentStore((s) => s.loadDocument);
  const resetEditorElements = useEditorStore((s) => s.resetEditorElements);

  const [dragging, setDragging] = React.useState(false);
  const [phase, setPhase] = React.useState<UploadPhase>("idle");
  const [progress, setProgress] = React.useState(0);
  const [fileInfo, setFileInfo] = React.useState<{ name: string; size: number } | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = React.useState(false);
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [passwordInput, setPasswordInput] = React.useState("");

  const processFile = React.useCallback(
    async (file: File, password?: string) => {
      setErrorMsg(null);
      setNeedsPassword(false);
      setFileInfo({ name: file.name, size: file.size });
      setPhase("validating");
      setProgress(20);

      const metaCheck = validatePdfFileMeta(file, APP_LIMITS.MAX_UPLOAD_MB);
      if (!metaCheck.valid) {
        setPhase("error");
        setErrorMsg(metaCheck.message);
        return;
      }

      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      setProgress(45);

      const byteCheck = await validatePdfBytes(bytes, password);
      if (!byteCheck.valid) {
        setPhase("error");
        setErrorMsg(byteCheck.message);
        if (byteCheck.code === "ENCRYPTED_PASSWORD_REQUIRED") {
          setNeedsPassword(true);
          setPendingFile(file);
        }
        return;
      }

      setPhase("uploading");
      setProgress(70);

      // Extract exact page dimensions via @cantoo/pdf-lib
      const { PDFDocument } = await import("@cantoo/pdf-lib");
      const pdfDoc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        ...(password ? { password } : {}),
      });
      const pageDims = pdfDoc.getPages().map((page) => {
        const { width, height } = page.getSize();
        return { widthPt: width, heightPt: height };
      });

      // Best-effort upload registration to backend (never blocks local editing if offline)
      let docId = `local_${Date.now()}`;
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/pdf/upload", { method: "POST", body: form });
        if (res.ok) {
          const json = (await res.json()) as { documentId?: string };
          if (json.documentId) docId = json.documentId;
        }
      } catch {
        // Local browser-only mode continues seamlessly
      }

      setProgress(100);
      setPhase("ready");

      resetEditorElements();
      loadDocument(
        {
          id: docId,
          fileName: file.name,
          fileSize: file.size,
          pageCount: pageDims.length,
          isEncrypted: Boolean(byteCheck.isEncrypted),
          bytes,
        },
        pageDims
      );

      onLoaded?.({ documentId: docId, fileName: file.name, bytes });

      if (autoOpenEditor) {
        router.push(`/editor/${encodeURIComponent(docId)}`);
      }
    },
    [autoOpenEditor, loadDocument, onLoaded, resetEditorElements, router]
  );

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    void processFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "relative rounded-2xl border-2 border-dashed transition-all",
        dragging
          ? "border-[var(--primary)] bg-[var(--accent)]/60 scale-[1.01]"
          : "border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]/60",
        compact ? "p-5" : "p-8 sm:p-10",
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        aria-label="Upload PDF file"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--primary)]">
          {phase === "validating" || phase === "uploading" ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : phase === "ready" ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
          ) : phase === "error" ? (
            <AlertCircle className="h-6 w-6 text-red-500" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <h3 className="text-base font-semibold">
          {phase === "idle" && "Drop your PDF here"}
          {phase === "validating" && "Validating PDF structure…"}
          {phase === "uploading" && "Preparing editor workspace…"}
          {phase === "ready" && "PDF ready — opening editor"}
          {phase === "error" && "Could not open PDF"}
        </h3>

        {fileInfo ? (
          <div className="mt-1.5 flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <FileText className="h-3.5 w-3.5" />
            <span className="max-w-[240px] truncate font-medium text-[var(--foreground)]">
              {fileInfo.name}
            </span>
            <span>({formatBytes(fileInfo.size)})</span>
          </div>
        ) : (
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Supports PDF documents up to {APP_LIMITS.MAX_UPLOAD_MB} MB. Processed locally first for speed & privacy.
          </p>
        )}

        {(phase === "validating" || phase === "uploading" || phase === "ready") && (
          <div className="mt-4 w-full max-w-xs">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{progress}% complete</p>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 max-w-md rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {needsPassword && pendingFile && (
          <form
            className="mt-3 flex w-full max-w-xs items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void processFile(pendingFile, passwordInput);
            }}
          >
            <div className="relative flex-1">
              <Lock className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter PDF password"
                className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-xs"
              />
            </div>
            <Button type="submit" size="sm">
              Unlock
            </Button>
          </form>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            size={compact ? "sm" : "md"}
            onClick={() => inputRef.current?.click()}
            disabled={phase === "validating" || phase === "uploading"}
          >
            Browse Files
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Badge variant="default">No account required</Badge>
        </div>
      </div>
    </div>
  );
}
