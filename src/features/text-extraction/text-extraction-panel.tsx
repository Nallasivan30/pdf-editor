"use client";

import * as React from "react";
import { Copy, Download, FileText, ScanText, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, Textarea } from "@/components/ui/input";
import { useDocumentStore } from "@/stores/document-store";
import { useEditorStore } from "@/stores/editor-store";
import { useToast } from "@/components/ui/toast";
import { OCR_LANGUAGES } from "@/constants/tools";
import { uid } from "@/lib/utils";
import type { PDFDocumentProxy } from "pdfjs-dist";

interface TextExtractionPanelProps {
  pdfProxy: PDFDocumentProxy | null;
}

export function TextExtractionPanel({ pdfProxy }: TextExtractionPanelProps) {
  const { pushToast } = useToast();
  const currentPage = useDocumentStore((s) => s.currentPage);
  const pages = useDocumentStore((s) => s.pages);
  const extractedPages = useDocumentStore((s) => s.extractedPages);
  const setExtractedPage = useDocumentStore((s) => s.setExtractedPage);
  const setCurrentPage = useDocumentStore((s) => s.setCurrentPage);
  const addElement = useEditorStore((s) => s.addElement);

  const [ocrLang, setOcrLang] = React.useState("eng");
  const [ocrRunning, setOcrRunning] = React.useState(false);
  const [ocrProgress, setOcrProgress] = React.useState(0);
  const [ocrDrafts, setOcrDrafts] = React.useState<Record<number, string>>({});

  const currentPageMeta = pages[currentPage - 1];
  const sourcePageNum = currentPageMeta?.sourcePageNumber ?? currentPage;
  const pageData = extractedPages[sourcePageNum];
  const editableOcrText = ocrDrafts[sourcePageNum] ?? pageData?.text ?? "";
  const setEditableOcrText = (val: string) => {
    setOcrDrafts((prev) => ({ ...prev, [sourcePageNum]: val }));
  };

  const allExtractedText = React.useMemo(() => {
    return Object.keys(extractedPages)
      .map(Number)
      .sort((a, b) => a - b)
      .map((num) => `--- Page ${num} ---\n${extractedPages[num]?.text ?? ""}`)
      .join("\n\n");
  }, [extractedPages]);

  const handleCopyCurrent = async () => {
    const text = editableOcrText || pageData?.text || "";
    if (!text) return;
    await navigator.clipboard.writeText(text);
    pushToast({ title: `Copied page ${currentPage} text`, variant: "success" });
  };

  const handleCopyAll = async () => {
    if (!allExtractedText) return;
    await navigator.clipboard.writeText(allExtractedText);
    pushToast({ title: "Copied all extracted text", variant: "success" });
  };

  const handleDownloadTxt = () => {
    const content = allExtractedText || editableOcrText;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted-text.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = async () => {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const content = allExtractedText || editableOcrText;
    const paragraphs = content.split(/\r?\n/).map(
      (line) =>
        new Paragraph({
          children: [new TextRun(line)],
        })
    );
    const doc = new Document({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted-text.docx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const runOcrOnCurrentPage = async () => {
    if (!pdfProxy || !sourcePageNum) return;
    setOcrRunning(true);
    setOcrProgress(0);
    try {
      const page = await pdfProxy.getPage(sourcePageNum);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(ocrLang, 1, {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      const { data } = await worker.recognize(canvas);
      await worker.terminate();

      const confidence = Math.round(data.confidence);
      const text = data.text.trim();
      setEditableOcrText(text);
      setExtractedPage(sourcePageNum, {
        pageNumber: sourcePageNum,
        text,
        items: pageData?.items ?? [],
        hasTextLayer: Boolean(text),
        likelyScanned: true,
        ocrConfidence: confidence,
      });
      pushToast({
        title: "OCR complete",
        description: `Confidence: ${confidence}%. Review and edit text below before inserting.`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "OCR failed",
        description: err instanceof Error ? err.message : "Could not run OCR",
        variant: "error",
      });
    } finally {
      setOcrRunning(false);
    }
  };

  const handleApplyOcrToPage = () => {
    if (!editableOcrText.trim()) return;
    addElement({
      id: uid("ocr"),
      kind: "ocr-text",
      pageNumber: currentPage,
      x: 0.08,
      y: 0.1,
      width: 0.84,
      height: 0.35,
      text: editableOcrText,
      fontFamily: "Helvetica",
      fontSize: 12,
      bold: false,
      italic: false,
      underline: false,
      color: "#0f172a",
      backgroundColor: "#ffffff",
      align: "left",
      lineHeight: 1.35,
      letterSpacing: 0,
      opacity: 0.96,
      createdAt: Date.now(),
    });
    pushToast({
      title: "Inserted OCR text layer on page",
      description: "Drag or resize the reconstructed block in the workspace.",
      variant: "success",
    });
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Page {currentPage} Text</span>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(currentPage + 1)}
            disabled={currentPage >= pages.length}
          >
            Next
          </Button>
        </div>
      </div>

      {pageData?.likelyScanned && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
          <div className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Low or missing text layer (scanned page)
          </div>
          <p className="mt-1 text-[11px] opacity-90">
            Run Tesseract OCR to recognize text, then review and correct any errors below.
          </p>
        </div>
      )}

      {pageData?.ocrConfidence !== undefined && (
        <div className="flex items-center justify-between">
          <span className="text-[var(--muted-foreground)]">OCR Confidence:</span>
          <Badge variant={pageData.ocrConfidence >= 75 ? "success" : "warning"}>
            {pageData.ocrConfidence}% (verify output)
          </Badge>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <Select
          value={ocrLang}
          onChange={(e) => setOcrLang(e.target.value)}
          aria-label="OCR language"
          className="h-8 text-xs"
        >
          {OCR_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </Select>
        <Button
          size="sm"
          variant="secondary"
          onClick={runOcrOnCurrentPage}
          disabled={ocrRunning || !pdfProxy}
          className="shrink-0"
        >
          {ocrRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {ocrProgress}%
            </>
          ) : (
            <>
              <ScanText className="h-3.5 w-3.5" />
              Run OCR
            </>
          )}
        </Button>
      </div>

      <Textarea
        value={editableOcrText}
        onChange={(e) => setEditableOcrText(e.target.value)}
        placeholder="Extracted or OCR text for this page will appear here. You can review and edit it directly."
        className="min-h-[220px] flex-1 resize-none font-mono text-[11px] leading-relaxed"
        aria-label="Extracted page text"
      />

      {pageData?.likelyScanned && editableOcrText.trim() && (
        <Button size="sm" variant="outline" onClick={handleApplyOcrToPage}>
          Place Corrected OCR Text on Page (Mode C)
        </Button>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <Button size="sm" variant="outline" onClick={handleCopyCurrent} disabled={!editableOcrText}>
          <Copy className="h-3.5 w-3.5" />
          Copy Page
        </Button>
        <Button size="sm" variant="outline" onClick={handleCopyAll} disabled={!allExtractedText}>
          <Copy className="h-3.5 w-3.5" />
          Copy All
        </Button>
        <Button size="sm" variant="outline" onClick={handleDownloadTxt}>
          <Download className="h-3.5 w-3.5" />
          Export TXT
        </Button>
        <Button size="sm" variant="outline" onClick={handleDownloadDocx}>
          <FileText className="h-3.5 w-3.5" />
          Export DOCX
        </Button>
      </div>
    </div>
  );
}
