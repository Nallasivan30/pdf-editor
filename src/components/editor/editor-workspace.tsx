"use client";

import * as React from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  MousePointer2,
  Type,
  FileEdit,
  Layers,
  Highlighter,
  Underline,
  Strikethrough,
  StickyNote,
  Pen,
  Square,
  Circle,
  Minus,
  ArrowUpRight,
  ImagePlus,
  PenTool,
  ShieldAlert,
  PanelLeft,
  PanelRight,
  Droplets,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { PdfDropzone } from "@/components/upload/pdf-dropzone";
import { TopToolbar } from "@/components/editor/top-toolbar";
import { LeftSidebar } from "@/components/editor/left-sidebar";
import { RightSidebar } from "@/components/editor/right-sidebar";
import { BottomNav } from "@/components/editor/bottom-nav";
import { PdfPageCanvas } from "@/components/editor/pdf-page-canvas";
import { SignatureModal } from "@/features/signatures/signature-modal";
import { useDocumentStore } from "@/stores/document-store";
import { useEditorStore } from "@/stores/editor-store";
import { extractDocumentOutline, openPdfJsDocument } from "@/features/pdf-viewer/pdfjs-client";
import { extractPdfFormFields } from "@/lib/pdf/form-fields";
import { exportEditedPdf } from "@/lib/pdf/export-pdf";
import { useToast } from "@/components/ui/toast";
import type { EditorToolId } from "@/types/editor";
import { cn, formatBytes, uid } from "@/lib/utils";

const TOOL_BUTTONS: {
  id: EditorToolId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
}[] = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "add-text", label: "Add Text", icon: Type },
  {
    id: "edit-native-text",
    label: "Edit Text (Mode A)",
    icon: FileEdit,
    hint: "Inspect & edit supported native PDF text streams",
  },
  {
    id: "overlay-text",
    label: "Overlay Text (Mode B)",
    icon: Layers,
    hint: "Cover existing text and add formatted replacement",
  },
  { id: "highlight", label: "Highlight", icon: Highlighter },
  { id: "underline", label: "Underline", icon: Underline },
  { id: "strikethrough", label: "Strike", icon: Strikethrough },
  { id: "note", label: "Note", icon: StickyNote },
  { id: "pen", label: "Pen", icon: Pen },
  { id: "rect", label: "Rect", icon: Square },
  { id: "circle", label: "Circle", icon: Circle },
  { id: "line", label: "Line", icon: Minus },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight },
  { id: "image", label: "Image", icon: ImagePlus },
  { id: "signature", label: "Sign", icon: PenTool },
  {
    id: "redact",
    label: "Redact",
    icon: ShieldAlert,
    hint: "Mark regions for verified permanent removal on export",
  },
];

export function EditorWorkspace({ initialDocId }: { initialDocId?: string }) {
  const { pushToast } = useToast();

  const doc = useDocumentStore((s) => s.doc);
  const pages = useDocumentStore((s) => s.pages);
  const currentPage = useDocumentStore((s) => s.currentPage);
  const zoom = useDocumentStore((s) => s.zoom);
  const viewMode = useDocumentStore((s) => s.viewMode);
  const leftSidebarOpen = useDocumentStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useDocumentStore((s) => s.rightSidebarOpen);
  const selectedPageUids = useDocumentStore((s) => s.selectedPageUids);
  const formFields = useDocumentStore((s) => s.formFields);

  const loadDocument = useDocumentStore((s) => s.loadDocument);
  const setCurrentPage = useDocumentStore((s) => s.setCurrentPage);
  const setLeftSidebarOpen = useDocumentStore((s) => s.setLeftSidebarOpen);
  const setRightSidebarOpen = useDocumentStore((s) => s.setRightSidebarOpen);
  const setSidebarTab = useDocumentStore((s) => s.setSidebarTab);
  const setOutline = useDocumentStore((s) => s.setOutline);
  const setFormFields = useDocumentStore((s) => s.setFormFields);
  const importExternalPages = useDocumentStore((s) => s.importExternalPages);
  const zoomIn = useDocumentStore((s) => s.zoomIn);
  const zoomOut = useDocumentStore((s) => s.zoomOut);

  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const selectedElementId = useEditorStore((s) => s.selectedElementId);
  const setSelectedElementId = useEditorStore((s) => s.setSelectedElementId);
  const selectedNativeId = useEditorStore((s) => s.selectedNativeId);
  const setSelectedNativeId = useEditorStore((s) => s.setSelectedNativeId);
  const removeNativeReplacement = useEditorStore((s) => s.removeNativeReplacement);
  const elements = useEditorStore((s) => s.elements);
  const nativeReplacements = useEditorStore((s) => s.nativeReplacements);
  const watermark = useEditorStore((s) => s.watermark);
  const setWatermark = useEditorStore((s) => s.setWatermark);
  const addElement = useEditorStore((s) => s.addElement);
  const deleteElement = useEditorStore((s) => s.deleteElement);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const resetEditorElements = useEditorStore((s) => s.resetEditorElements);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);

  const [pdfProxy, setPdfProxy] = React.useState<PDFDocumentProxy | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [signatureModalOpen, setSignatureModalOpen] = React.useState(false);
  const [watermarkModalOpen, setWatermarkModalOpen] = React.useState(false);
  const [pendingPlacement, setPendingPlacement] = React.useState<{
    pageNumber: number;
    x: number;
    y: number;
  }>({ pageNumber: 1, x: 0.15, y: 0.2 });

  const imageInputRef = React.useRef<HTMLInputElement>(null);
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);

  // Load document by ID from server if user opened /editor/[id] directly
  React.useEffect(() => {
    if (!initialDocId || initialDocId.startsWith("local_") || doc?.id === initialDocId) return;
    let cancelled = false;

    const fetchFromServer = async () => {
      try {
        const metaRes = await fetch(`/api/pdf/${encodeURIComponent(initialDocId)}`);
        if (!metaRes.ok) return;
        const meta = (await metaRes.json()) as {
          id: string;
          originalName: string;
          fileSize: number;
          downloadUrl: string;
          isEncrypted: boolean;
        };
        const fileRes = await fetch(meta.downloadUrl);
        if (!fileRes.ok) return;
        const bytes = new Uint8Array(await fileRes.arrayBuffer());
        const { PDFDocument } = await import("@cantoo/pdf-lib");
        const parsed = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const dims = parsed.getPages().map((p) => {
          const { width, height } = p.getSize();
          return { widthPt: width, heightPt: height };
        });
        if (!cancelled) {
          loadDocument(
            {
              id: meta.id,
              fileName: meta.originalName,
              fileSize: meta.fileSize,
              pageCount: dims.length,
              isEncrypted: meta.isEncrypted,
              bytes,
            },
            dims
          );
        }
      } catch {
        // Ignore if document is local-only
      }
    };

    void fetchFromServer();
    return () => {
      cancelled = true;
    };
  }, [initialDocId, doc?.id, loadDocument]);

  // Open PDF.js document proxy + outline + form fields whenever bytes load
  React.useEffect(() => {
    let cancelled = false;
    let proxyRef: PDFDocumentProxy | null = null;

    if (!doc?.bytes) {
      Promise.resolve().then(() => {
        if (!cancelled) setPdfProxy(null);
      });
      return () => {
        cancelled = true;
      };
    }

    const bytes = doc.bytes;
    const init = async () => {
      try {
        const proxy = await openPdfJsDocument(bytes);
        if (cancelled) {
          await proxy.cleanup();
          return;
        }
        proxyRef = proxy;
        setPdfProxy(proxy);
        const outlineNodes = await extractDocumentOutline(proxy);
        if (!cancelled) setOutline(outlineNodes);

        const fields = await extractPdfFormFields(bytes);
        if (!cancelled) setFormFields(fields);
      } catch (err) {
        if (!cancelled) {
          pushToast({
            title: "PDF render error",
            description: err instanceof Error ? err.message : "Could not render document",
            variant: "error",
          });
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
      if (proxyRef) {
        void proxyRef.cleanup();
      }
    };
  }, [doc?.bytes, setOutline, setFormFields, pushToast]);

  // Scroll to page in continuous mode when currentPage changes
  React.useEffect(() => {
    if (viewMode !== "continuous" || !scrollAreaRef.current) return;
    const el = scrollAreaRef.current.querySelector(`[data-page-number="${currentPage}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [currentPage, viewMode]);

  // Global keyboard shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (typing) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (typing) return;
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSidebarTab("search");
        return;
      }
      if (typing) return;

      if ((e.key === "Delete" || e.key === "Backspace") && selectedElementId) {
        e.preventDefault();
        deleteElement(selectedElementId);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedNativeId) {
        e.preventDefault();
        removeNativeReplacement(selectedNativeId);
      } else if (e.key === "Escape") {
        setSelectedElementId(null);
        setSelectedNativeId(null);
        setActiveTool("select");
      } else if (e.key === "ArrowRight") {
        setCurrentPage(currentPage + 1);
      } else if (e.key === "ArrowLeft") {
        setCurrentPage(currentPage - 1);
      } else if (e.key === "=" || e.key === "+") {
        zoomIn();
      } else if (e.key === "-") {
        zoomOut();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    undo,
    redo,
    setSidebarTab,
    selectedElementId,
    selectedNativeId,
    deleteElement,
    removeNativeReplacement,
    setSelectedElementId,
    setSelectedNativeId,
    setActiveTool,
    currentPage,
    setCurrentPage,
    zoomIn,
    zoomOut,
  ]);

  const handleInsertImageFile = (file: File) => {
    const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowed.has(file.type)) {
      pushToast({ title: "Unsupported image format (use PNG, JPEG, or WebP)", variant: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") return;
      const img = new Image();
      img.onload = () => {
        const aspect = (img.naturalWidth || 1) / (img.naturalHeight || 1);
        const w = 0.25;
        const h = Math.min(0.45, w / aspect);
        addElement({
          id: uid("img"),
          kind: "image",
          pageNumber: pendingPlacement.pageNumber,
          x: Math.min(0.7, pendingPlacement.x),
          y: Math.min(0.7, pendingPlacement.y),
          width: w,
          height: h,
          rotation: 0,
          dataUrl,
          mimeType: file.type as "image/png" | "image/jpeg" | "image/webp",
          aspectRatio: aspect,
          opacity: 1,
          createdAt: Date.now(),
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleInsertSignatureUrl = (dataUrl: string) => {
    addElement({
      id: uid("sig"),
      kind: "signature",
      pageNumber: pendingPlacement.pageNumber,
      x: Math.min(0.65, pendingPlacement.x),
      y: Math.min(0.8, pendingPlacement.y),
      width: 0.26,
      height: 0.09,
      rotation: 0,
      dataUrl,
      mimeType: "image/png",
      aspectRatio: 3,
      opacity: 1,
      createdAt: Date.now(),
    });
  };

  const handleImportPdfPages = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { PDFDocument } = await import("@cantoo/pdf-lib");
      const extDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const dims = extDoc.getPages().map((p) => {
        const { width, height } = p.getSize();
        return { widthPt: width, heightPt: height };
      });
      importExternalPages(bytes, dims, currentPage);
      pushToast({
        title: `Imported ${dims.length} page(s) from ${file.name}`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Failed to import PDF pages",
        description: err instanceof Error ? err.message : "Invalid PDF",
        variant: "error",
      });
    }
  };

  const handleExport = async (mode: "all" | "selected", saveToServer = false) => {
    if (!doc) return;
    setExporting(true);
    setSaveStatus("saving");
    try {
      const targetPages =
        mode === "selected"
          ? pages.filter((p) => selectedPageUids.includes(p.uid))
          : pages;

      const redactElements = elements.filter((el) => el.kind === "redact");
      const nonRedactElements =
        redactElements.length > 0 ? elements.filter((el) => el.kind !== "redact") : elements;

      const result = await exportEditedPdf({
        sourceBytes: doc.bytes,
        externalDocs: doc.externalDocs,
        pages: targetPages.length > 0 ? targetPages : pages,
        elements: nonRedactElements,
        nativeReplacements,
        watermark,
        formFields,
        currentPageNumber: currentPage,
      });

      let finalBytes = result.bytes;

      // If user drew redaction regions, invoke server true-redaction engine + verification
      if (redactElements.length > 0) {
        const form = new FormData();
        form.append(
          "file",
          new Blob([new Uint8Array(finalBytes)], { type: "application/pdf" }),
          doc.fileName
        );
        form.append(
          "regions",
          JSON.stringify(
            redactElements.map((r) => ({
              pageNumber: r.pageNumber,
              x: "x" in r ? r.x : 0,
              y: "y" in r ? r.y : 0,
              width: "width" in r ? r.width : 0.1,
              height: "height" in r ? r.height : 0.05,
            }))
          )
        );
        const redactRes = await fetch("/api/pdf/redact", { method: "POST", body: form });
        if (!redactRes.ok) {
          throw new Error("True server redaction failed. Redacted document was not exported unsafely.");
        }
        finalBytes = new Uint8Array(await redactRes.arrayBuffer());
      }

      if (saveToServer) {
        const form = new FormData();
        form.append(
          "file",
          new Blob([new Uint8Array(finalBytes)], { type: "application/pdf" }),
          doc.fileName
        );
        form.append("parentDocumentId", doc.id);
        const saveRes = await fetch("/api/pdf/upload", { method: "POST", body: form });
        if (!saveRes.ok) throw new Error("Failed to save copy on server");

        // Reload the editor with the newly saved PDF bytes so normal view immediately renders the baked PDF
        const { PDFDocument } = await import("@cantoo/pdf-lib");
        const parsed = await PDFDocument.load(finalBytes, { ignoreEncryption: true });
        const newDims = parsed.getPages().map((p) => {
          const { width, height } = p.getSize();
          return { widthPt: width, heightPt: height };
        });
        resetEditorElements();
        loadDocument(
          {
            id: doc.id,
            fileName: doc.fileName,
            fileSize: finalBytes.byteLength,
            pageCount: newDims.length,
            isEncrypted: doc.isEncrypted,
            bytes: finalBytes,
          },
          newDims
        );
        setSaveStatus("saved");
        pushToast({
          title: "Saved changes to server",
          description: `Verified ${result.verifiedPageCount} page(s) (${formatBytes(finalBytes.byteLength)})`,
          variant: "success",
        });
        return;
      }

      const blob = new Blob([new Uint8Array(finalBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = mode === "selected" ? `selected-${doc.fileName}` : `edited-${doc.fileName}`;
      a.click();
      URL.revokeObjectURL(url);

      setSaveStatus("saved");
      pushToast({
        title: "PDF exported successfully",
        description: `${result.verifiedPageCount} page(s) • ${formatBytes(finalBytes.byteLength)}`,
        variant: "success",
      });
    } catch (err) {
      setSaveStatus("error");
      pushToast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Could not generate PDF",
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  if (!doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface)] p-6">
        <div className="w-full max-w-xl space-y-4">
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight">Open a PDF to Start Editing</h1>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Upload any PDF from your computer to view, extract text, annotate, sign, or reorganize pages.
            </p>
          </div>
          <PdfDropzone autoOpenEditor={false} />
        </div>
      </div>
    );
  }

  const hasRedactionBoxes = elements.some((el) => el.kind === "redact");
  const visiblePages =
    viewMode === "single"
      ? pages
          .map((p, idx) => ({ p, num: idx + 1 }))
          .filter(({ num }) => num === currentPage)
      : pages.map((p, idx) => ({ p, num: idx + 1 }));

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--background)]">
      <TopToolbar
        onDownload={(mode) => void handleExport(mode, false)}
        onSaveCopy={() => void handleExport("all", true)}
        onOpenSearch={() => setSidebarTab("search")}
        onOpenWatermark={() => setWatermarkModalOpen(true)}
        onImportPdfPages={(f) => void handleImportPdfPages(f)}
        exporting={exporting}
      />

      {/* Secondary Tool Ribbon */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
        <Button
          variant={leftSidebarOpen ? "secondary" : "ghost"}
          size="icon"
          onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
          title="Toggle Left Panel"
          aria-label="Toggle left sidebar"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        <div className="mx-1 h-5 w-px shrink-0 bg-[var(--border)]" />

        {TOOL_BUTTONS.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              title={tool.hint ?? tool.label}
              onClick={() => {
                if (tool.id === "image") {
                  setPendingPlacement({ pageNumber: currentPage, x: 0.2, y: 0.2 });
                  imageInputRef.current?.click();
                  return;
                }
                if (tool.id === "signature") {
                  setPendingPlacement({ pageNumber: currentPage, x: 0.25, y: 0.72 });
                  setSignatureModalOpen(true);
                  return;
                }
                setActiveTool(tool.id);
              }}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "bg-[var(--primary)] text-white shadow-xs"
                  : "text-[var(--foreground)] hover:bg-[var(--muted)]"
              )}
            >
              <tool.icon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{tool.label}</span>
            </button>
          );
        })}

        <div className="mx-1 h-5 w-px shrink-0 bg-[var(--border)]" />

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setWatermarkModalOpen(true)}
          className="shrink-0 text-xs"
        >
          <Droplets className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Watermark</span>
        </Button>

        <Button
          variant={rightSidebarOpen ? "secondary" : "ghost"}
          size="icon"
          onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
          title="Toggle Properties Panel"
          aria-label="Toggle right properties sidebar"
          className="ml-auto shrink-0"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Contextual Mode Banner */}
      {(activeTool === "edit-native-text" || activeTool === "overlay-text" || hasRedactionBoxes) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--accent)] px-4 py-1.5 text-xs text-[var(--accent-foreground)]">
          {activeTool === "edit-native-text" && (
            <span>
              <strong>Mode A (Native Text Edit):</strong> Green boxes support PDF content-stream
              replacement; Amber boxes use subset-locked fonts and fall back cleanly to Overlay Mode.
            </span>
          )}
          {activeTool === "overlay-text" && (
            <span>
              <strong>Mode B (Overlay Edit):</strong> Click anywhere on a page to cover existing
              text and insert formatted replacement text (original underlying text is masked, not
              redacted).
            </span>
          )}
          {hasRedactionBoxes && activeTool !== "edit-native-text" && activeTool !== "overlay-text" && (
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Redaction zones marked — exporting will run server content removal and text-extraction verification.
            </span>
          )}
        </div>
      )}

      {/* Three-Part Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {leftSidebarOpen && (
          <div className="absolute inset-y-0 left-0 z-30 md:static md:z-auto">
            <LeftSidebar
              pdfProxy={pdfProxy}
              onExportSelectedPages={() => void handleExport("selected", false)}
            />
          </div>
        )}

        <main
          ref={scrollAreaRef}
          className="flex-1 overflow-auto bg-[var(--muted)]/70 p-4 sm:p-8"
        >
          <div className="mx-auto flex flex-col items-center gap-6">
            {visiblePages.map(({ p, num }) => (
              <PdfPageCanvas
                key={p.uid}
                pdfProxy={pdfProxy}
                pageItem={p}
                pageNumber={num}
                zoom={zoom}
                onRequestImageUpload={(pg, x, y) => {
                  setPendingPlacement({ pageNumber: pg, x, y });
                  imageInputRef.current?.click();
                }}
                onRequestSignature={(pg, x, y) => {
                  setPendingPlacement({ pageNumber: pg, x, y });
                  setSignatureModalOpen(true);
                }}
              />
            ))}
          </div>
        </main>

        {rightSidebarOpen && (
          <div className="absolute inset-y-0 right-0 z-30 md:static md:z-auto">
            <RightSidebar />
          </div>
        )}
      </div>

      <BottomNav />

      {/* Hidden Image Picker */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleInsertImageFile(f);
          e.target.value = "";
        }}
      />

      {/* Signature Modal */}
      <SignatureModal
        open={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSelectSignature={handleInsertSignatureUrl}
      />

      {/* Watermark Dialog */}
      <Dialog
        open={watermarkModalOpen}
        onClose={() => setWatermarkModalOpen(false)}
        title="Watermark Settings"
        description="Configure text watermarks across selected or all PDF pages."
      >
        <div className="space-y-3 text-xs">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={watermark.enabled}
              onChange={(e) => setWatermark({ enabled: e.target.checked })}
            />
            Enable Watermark
          </label>
          <div>
            <label className="mb-1 block text-[var(--muted-foreground)]">Watermark Text</label>
            <Input
              value={watermark.text}
              onChange={(e) => setWatermark({ text: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[var(--muted-foreground)]">Position</label>
              <Select
                value={watermark.position}
                onChange={(e) =>
                  setWatermark({
                    position: e.target.value as typeof watermark.position,
                  })
                }
              >
                <option value="center">Center</option>
                <option value="top-left">Top Left</option>
                <option value="top-right">Top Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="tile">Tiled</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[var(--muted-foreground)]">Apply To</label>
              <Select
                value={watermark.pageScope}
                onChange={(e) =>
                  setWatermark({ pageScope: e.target.value as "all" | "selected" })
                }
              >
                <option value="all">All Pages</option>
                <option value="selected">Current Page Only</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[var(--muted-foreground)]">
                Opacity ({Math.round(watermark.opacity * 100)}%)
              </label>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={watermark.opacity}
                onChange={(e) => setWatermark({ opacity: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[var(--muted-foreground)]">
                Rotation ({watermark.rotation}°)
              </label>
              <input
                type="range"
                min={-90}
                max={90}
                step={5}
                value={watermark.rotation}
                onChange={(e) => setWatermark({ rotation: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button size="sm" onClick={() => setWatermarkModalOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
