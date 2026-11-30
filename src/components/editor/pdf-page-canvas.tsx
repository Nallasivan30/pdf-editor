"use client";

import * as React from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { StickyNote, Edit3, Check, X } from "lucide-react";
import { useDocumentStore } from "@/stores/document-store";
import { useEditorStore } from "@/stores/editor-store";
import { extractPageTextContent, getPdfJs } from "@/features/pdf-viewer/pdfjs-client";
import { screenToNormalized } from "@/lib/pdf/coordinates";
import type {
  EditorElement,
  ExtractedTextItem,
  PageStateItem,
  Point2D,
  TextElement,
} from "@/types/editor";
import { cn, uid } from "@/lib/utils";

interface PdfPageCanvasProps {
  pdfProxy: PDFDocumentProxy | null;
  pageItem: PageStateItem;
  pageNumber: number; // 1-based position in document
  zoom: number;
  onRequestImageUpload: (pageNumber: number, x: number, y: number) => void;
  onRequestSignature: (pageNumber: number, x: number, y: number) => void;
}

export function PdfPageCanvas({
  pdfProxy,
  pageItem,
  pageNumber,
  zoom,
  onRequestImageUpload,
  onRequestSignature,
}: PdfPageCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const textLayerRef = React.useRef<HTMLDivElement>(null);

  const [isVisible, setIsVisible] = React.useState(false);
  const [renderError, setRenderError] = React.useState<string | null>(null);
  const [editingTextId, setEditingTextId] = React.useState<string | null>(null);
  const [nativeEditTarget, setNativeEditTarget] = React.useState<ExtractedTextItem | null>(null);
  const [nativeDraft, setNativeDraft] = React.useState("");
  const [nativeFontSize, setNativeFontSize] = React.useState(12);
  const [nativeColor, setNativeColor] = React.useState("#0f172a");
  const [nativeBold, setNativeBold] = React.useState(false);
  const [nativeItalic, setNativeItalic] = React.useState(false);

  // Drawing / Dragging transient states
  const [drawBox, setDrawBox] = React.useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [freehandPoints, setFreehandPoints] = React.useState<Point2D[] | null>(null);
  const dragStateRef = React.useRef<{
    targetKind: "element" | "native";
    mode: "move" | "resize" | "resize-w" | "resize-h";
    elementId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const selectedElementId = useEditorStore((s) => s.selectedElementId);
  const setSelectedElementId = useEditorStore((s) => s.setSelectedElementId);
  const selectedNativeId = useEditorStore((s) => s.selectedNativeId);
  const setSelectedNativeId = useEditorStore((s) => s.setSelectedNativeId);
  const allElements = useEditorStore((s) => s.elements);
  const addElement = useEditorStore((s) => s.addElement);
  const updateElement = useEditorStore((s) => s.updateElement);
  const toolDefaults = useEditorStore((s) => s.toolDefaults);
  const upsertNativeReplacement = useEditorStore((s) => s.upsertNativeReplacement);
  const updateNativeReplacement = useEditorStore((s) => s.updateNativeReplacement);
  const nativeReplacements = useEditorStore((s) => s.nativeReplacements);
  const watermark = useEditorStore((s) => s.watermark);

  const setExtractedPage = useDocumentStore((s) => s.setExtractedPage);
  const searchMatches = useDocumentStore((s) => s.searchMatches);
  const currentPage = useDocumentStore((s) => s.currentPage);
  const extractedPages = useDocumentStore((s) => s.extractedPages);

  const pageElements = React.useMemo(
    () => allElements.filter((el) => el.pageNumber === pageNumber),
    [allElements, pageNumber]
  );

  const pageMatches = React.useMemo(
    () => searchMatches.filter((m) => m.pageNumber === pageNumber),
    [searchMatches, pageNumber]
  );

  const pageNativeReplacements = React.useMemo(
    () => nativeReplacements.filter((r) => r.pageNumber === pageNumber),
    [nativeReplacements, pageNumber]
  );

  // Account for 90/270 rotation swapping width & height
  const isRotatedOdd = pageItem.rotation === 90 || pageItem.rotation === 270;
  const baseWidth = isRotatedOdd ? pageItem.heightPt : pageItem.widthPt;
  const baseHeight = isRotatedOdd ? pageItem.widthPt : pageItem.heightPt;
  const displayWidth = Math.round(baseWidth * zoom);
  const displayHeight = Math.round(baseHeight * zoom);

  // IntersectionObserver for lazy rendering (do not render every page simultaneously)
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setIsVisible(true);
        }
      },
      { rootMargin: "350px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Render PDF.js page + TextLayer when visible
  React.useEffect(() => {
    if (!isVisible || !pdfProxy || pageItem.isBlank || !pageItem.sourcePageNumber) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let textLayerInstance: { cancel: () => void; render: () => Promise<void> } | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfProxy.getPage(pageItem.sourcePageNumber!);
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({
          scale: zoom,
          rotation: pageItem.rotation,
        });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
          ...(dpr !== 1 ? { transform: [dpr, 0, 0, dpr, 0, 0] } : {}),
        });
        await renderTask.promise;
        if (cancelled) return;

        // Render selectable TextLayer
        const textLayerEl = textLayerRef.current;
        if (textLayerEl) {
          textLayerEl.innerHTML = "";
          textLayerEl.style.setProperty("--scale-factor", String(viewport.scale));
          const pdfjs = await getPdfJs();
          const textContent = await page.getTextContent();
          if (cancelled) return;
          textLayerInstance = new pdfjs.TextLayer({
            textContentSource: textContent,
            container: textLayerEl,
            viewport,
          });
          await textLayerInstance.render();
        }

        // Extract & cache structured text items for search, extraction, & Mode A native edit
        if (!useDocumentStore.getState().extractedPages[pageItem.sourcePageNumber!]) {
          const extracted = await extractPageTextContent(page, pageItem.sourcePageNumber!);
          if (!cancelled) {
            setExtractedPage(pageItem.sourcePageNumber!, extracted);
          }
        }
        if (!cancelled) setRenderError(null);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "RenderingCancelledException") return;
        console.error("PDF page render failed:", err);
        setRenderError(err instanceof Error ? err.message : "Failed to render PDF page");
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // ignore
      }
    };
  }, [
    isVisible,
    pdfProxy,
    pageItem.isBlank,
    pageItem.sourcePageNumber,
    pageItem.rotation,
    zoom,
    setExtractedPage,
  ]);

  const getNormalizedPointer = (e: React.PointerEvent): Point2D => {
    const rect = containerRef.current!.getBoundingClientRect();
    return screenToNormalized(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-editor-control]")) return;

    const pt = getNormalizedPointer(e);

    if (activeTool === "select") {
      setSelectedElementId(null);
      setSelectedNativeId(null);
      return;
    }
    if (activeTool === "hand" || activeTool === "edit-native-text") {
      return;
    }

    if (activeTool === "image") {
      onRequestImageUpload(pageNumber, pt.x, pt.y);
      setActiveTool("select");
      return;
    }

    if (activeTool === "signature") {
      onRequestSignature(pageNumber, pt.x, pt.y);
      setActiveTool("select");
      return;
    }

    if (activeTool === "note") {
      addElement({
        id: uid("note"),
        kind: "note",
        pageNumber,
        x: pt.x,
        y: pt.y,
        author: "Reviewer",
        comment: "New review note…",
        color: "#fef08a",
        opacity: 1,
        createdAt: e.timeStamp,
      });
      setActiveTool("select");
      return;
    }

    if (activeTool === "add-text" || activeTool === "overlay-text") {
      const id = uid("txt");
      const newText: TextElement = {
        id,
        kind: activeTool === "overlay-text" ? "overlay-text" : "text",
        pageNumber,
        x: Math.min(0.75, pt.x),
        y: Math.min(0.88, pt.y),
        width: 0.24,
        height: 0.08,
        text: activeTool === "overlay-text" ? "Replacement text" : "New text",
        fontFamily: toolDefaults.fontFamily,
        fontSize: toolDefaults.fontSize,
        bold: toolDefaults.bold,
        italic: toolDefaults.italic,
        underline: toolDefaults.underline,
        color: toolDefaults.color,
        backgroundColor: activeTool === "overlay-text" ? "#ffffff" : toolDefaults.backgroundColor,
        align: toolDefaults.align,
        lineHeight: toolDefaults.lineHeight,
        letterSpacing: toolDefaults.letterSpacing,
        opacity: toolDefaults.opacity,
        createdAt: e.timeStamp,
      };
      addElement(newText);
      setEditingTextId(id);
      setActiveTool("select");
      return;
    }

    if (activeTool === "pen" || activeTool === "highlighter-pen") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setFreehandPoints([pt]);
      return;
    }

    // Shape/Highlight/Redact drag box
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrawBox({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Handle moving/resizing existing element or Mode A replacement
    if (dragStateRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragStateRef.current.startClientX) / rect.width;
      const dy = (e.clientY - dragStateRef.current.startClientY) / rect.height;
      const st = dragStateRef.current;

      const patch =
        st.mode === "move"
          ? {
              x: Math.min(0.95, Math.max(0, st.origX + dx)),
              y: Math.min(0.95, Math.max(0, st.origY + dy)),
            }
          : st.mode === "resize-w"
            ? { width: Math.max(0.015, Math.min(1 - st.origX, st.origW + dx)) }
            : st.mode === "resize-h"
              ? { height: Math.max(0.008, Math.min(1 - st.origY, st.origH + dy)) }
              : {
                  width: Math.max(0.015, Math.min(1 - st.origX, st.origW + dx)),
                  height: Math.max(0.008, Math.min(1 - st.origY, st.origH + dy)),
                };

      if (st.targetKind === "native") {
        updateNativeReplacement(
          st.elementId,
          { ...patch, ...(st.mode !== "move" ? { customSized: true } : {}) },
          false
        );
      } else {
        updateElement(st.elementId, patch, false);
      }
      return;
    }

    if (freehandPoints) {
      const pt = getNormalizedPointer(e);
      setFreehandPoints((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }

    if (drawBox) {
      const pt = getNormalizedPointer(e);
      setDrawBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
    }
  };

  const handlePointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      return;
    }

    if (freehandPoints && freehandPoints.length > 1) {
      addElement({
        id: uid("ink"),
        kind: activeTool === "highlighter-pen" ? "highlighter-pen" : "pen",
        pageNumber,
        points: freehandPoints,
        color: activeTool === "highlighter-pen" ? "#fde047" : toolDefaults.strokeColor,
        strokeWidth: activeTool === "highlighter-pen" ? 12 : toolDefaults.strokeWidth,
        opacity: activeTool === "highlighter-pen" ? 0.4 : 1,
        createdAt: Date.now(),
      });
      setFreehandPoints(null);
      return;
    }
    setFreehandPoints(null);

    if (drawBox) {
      const x = Math.min(drawBox.startX, drawBox.curX);
      const y = Math.min(drawBox.startY, drawBox.curY);
      const width = Math.max(0.02, Math.abs(drawBox.curX - drawBox.startX));
      const height = Math.max(0.015, Math.abs(drawBox.curY - drawBox.startY));

      if (
        activeTool === "highlight" ||
        activeTool === "underline" ||
        activeTool === "strikethrough" ||
        activeTool === "rect" ||
        activeTool === "circle" ||
        activeTool === "line" ||
        activeTool === "arrow" ||
        activeTool === "redact"
      ) {
        addElement({
          id: uid("shp"),
          kind: activeTool,
          pageNumber,
          x: activeTool === "line" || activeTool === "arrow" ? drawBox.startX : x,
          y: activeTool === "line" || activeTool === "arrow" ? drawBox.startY : y,
          width,
          height,
          x2: drawBox.curX,
          y2: drawBox.curY,
          strokeColor: activeTool === "redact" ? "#000000" : toolDefaults.strokeColor,
          fillColor:
            activeTool === "highlight"
              ? "#fde047"
              : activeTool === "redact"
                ? "#000000"
                : "transparent",
          strokeWidth: toolDefaults.strokeWidth,
          opacity: activeTool === "highlight" ? 0.4 : 1,
          createdAt: Date.now(),
        });
      }
      setDrawBox(null);
    }
  };

  const startElementDrag = (
    e: React.PointerEvent,
    el: EditorElement,
    mode: "move" | "resize" | "resize-w" | "resize-h"
  ) => {
    e.stopPropagation();
    if (activeTool !== "select") return;
    setSelectedElementId(el.id);
    if ("x" in el && "y" in el) {
      dragStateRef.current = {
        targetKind: "element",
        mode,
        elementId: el.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: el.x,
        origY: el.y,
        origW: "width" in el ? el.width : 0.1,
        origH: "height" in el ? el.height : 0.05,
      };
    }
  };

  const startNativeDrag = (
    e: React.PointerEvent,
    rep: { id: string; x: number; y: number; width: number; height: number },
    mode: "move" | "resize" | "resize-w" | "resize-h"
  ) => {
    e.stopPropagation();
    if (activeTool !== "select") return;
    setSelectedNativeId(rep.id);
    dragStateRef.current = {
      targetKind: "native",
      mode,
      elementId: rep.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: rep.x,
      origY: rep.y,
      origW: rep.width,
      origH: rep.height,
    };
  };

  const sourceExtracted = pageItem.sourcePageNumber
    ? extractedPages[pageItem.sourcePageNumber]
    : undefined;

  return (
    <div className="flex flex-col items-center">
      <div
        ref={containerRef}
        data-page-number={pageNumber}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ width: displayWidth, height: displayHeight }}
        className={cn(
          "relative select-none overflow-hidden rounded-sm bg-white shadow-md ring-1 ring-slate-300 dark:ring-slate-700",
          activeTool === "select" ? "cursor-default" : "cursor-crosshair"
        )}
      >
        {/* Base PDF Canvas */}
        {pageItem.isBlank ? (
          <div className="flex h-full w-full items-center justify-center bg-white text-xs text-slate-300">
            Blank Page
          </div>
        ) : (
          <canvas ref={canvasRef} className="block h-full w-full" />
        )}

        {renderError && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-50/90 p-4 text-center text-xs text-red-700">
            Unable to render page {pageNumber}: {renderError}
          </div>
        )}

        {/* PDF.js Native Selectable Text Layer (active in select mode) */}
        <div
          ref={textLayerRef}
          className={cn(
            "pdf-text-layer",
            activeTool === "select" ? "pointer-events-auto" : "pointer-events-none"
          )}
        />

        {/* Search Match Highlights */}
        {pageMatches.map((m) =>
          m.rects.map((r, i) => (
            <div
              key={`${m.id}_${i}`}
              className="pointer-events-none absolute rounded-xs bg-amber-300/50 ring-1 ring-amber-500"
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.width * 100}%`,
                height: `${r.height * 100}%`,
              }}
            />
          ))
        )}

        {/* Mode A / Edited Native Text Visible in ALL Modes (including normal Select view) */}
        {pageNativeReplacements.map((rep) => {
          const isNativeSelected = selectedNativeId === rep.id;
          return (
            <div
              key={`rep_${rep.id}`}
              data-editor-control="true"
              onPointerDown={(e) => {
                if (activeTool === "select") {
                  startNativeDrag(e, rep, "move");
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                const matchedItem = sourceExtracted?.items.find((it) => it.id === rep.id);
                if (matchedItem) {
                  setNativeEditTarget(matchedItem);
                  setNativeDraft(rep.newText);
                  setNativeFontSize(rep.fontSize);
                  setNativeColor(rep.color || "#0f172a");
                  setNativeBold(Boolean(rep.bold));
                  setNativeItalic(Boolean(rep.italic));
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedNativeId(rep.id);
                if (activeTool === "edit-native-text") {
                  const matchedItem = sourceExtracted?.items.find((it) => it.id === rep.id);
                  if (matchedItem) {
                    setNativeEditTarget(matchedItem);
                    setNativeDraft(rep.newText);
                    setNativeFontSize(rep.fontSize);
                    setNativeColor(rep.color || "#0f172a");
                    setNativeBold(Boolean(rep.bold));
                    setNativeItalic(Boolean(rep.italic));
                  }
                }
              }}
              title={
                activeTool === "edit-native-text"
                  ? "Click to edit"
                  : "Drag to move or resize handles; double-click to edit text"
              }
              style={{
                left: `${rep.x * 100}%`,
                top: `${rep.y * 100}%`,
                ...(rep.customSized
                  ? {
                      width: `${rep.width * 100}%`,
                      height: `${rep.height * 100}%`,
                    }
                  : {
                      minWidth: `${Math.max(rep.width, 0.02) * 100}%`,
                      maxWidth: `${Math.max(0.1, 0.96 - rep.x) * 100}%`,
                      width: "max-content",
                      height: "auto",
                    }),
                fontSize: `${Math.max(6, rep.fontSize) * zoom}px`,
                color: rep.color || "#0f172a",
                fontWeight: rep.bold ? 700 : 400,
                fontStyle: rep.italic ? "italic" : "normal",
                lineHeight: 1.15,
                fontFamily: rep.fontName.toLowerCase().includes("times")
                  ? "Georgia, serif"
                  : rep.fontName.toLowerCase().includes("courier")
                    ? "monospace"
                    : "Helvetica, Arial, sans-serif",
              }}
              className={cn(
                "absolute z-10 bg-white px-0.5 whitespace-pre-wrap break-words",
                activeTool === "select" ? "cursor-move" : "cursor-pointer",
                isNativeSelected
                  ? "rounded-xs ring-2 ring-[var(--primary)]"
                  : activeTool === "edit-native-text"
                    ? "rounded-xs ring-1 ring-blue-600"
                    : "hover:ring-1 hover:ring-blue-400/70"
              )}
            >
              {rep.newText}
              {isNativeSelected && activeTool === "select" && (
                <ResizeHandles onStart={(e, mode) => startNativeDrag(e, rep, mode)} />
              )}
            </div>
          );
        })}

        {/* Mode A: Native Text Stream Inspector Layer */}
        {activeTool === "edit-native-text" &&
          sourceExtracted?.items.map((item) => {
            const existingRep = pageNativeReplacements.find((r) => r.id === item.id);
            if (existingRep) return null;
            return (
              <button
                key={item.id}
                type="button"
                data-editor-control="true"
                title={item.editabilityReason}
                onClick={(e) => {
                  e.stopPropagation();
                  setNativeEditTarget(item);
                  setNativeDraft(item.str);
                  setNativeFontSize(item.fontSizePt);
                  setNativeColor("#0f172a");
                  setNativeBold(false);
                  setNativeItalic(false);
                }}
                style={{
                  left: `${item.x * 100}%`,
                  top: `${item.y * 100}%`,
                  width: `${Math.max(item.width, 0.02) * 100}%`,
                  height: `${Math.max(item.height, 0.015) * 100}%`,
                }}
                className={cn(
                  "absolute rounded-xs border text-left transition-colors cursor-pointer",
                  item.nativeEditable
                    ? "border-emerald-500/70 bg-emerald-500/10 hover:bg-emerald-500/20"
                    : "border-amber-500/80 bg-amber-500/15 hover:bg-amber-500/25"
                )}
              />
            );
          })}

        {/* Mode A Native Edit Popover */}
        {nativeEditTarget && (
          <div
            data-editor-control="true"
            className="absolute z-30 w-80 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs shadow-xl"
            style={{
              left: `${Math.min(55, nativeEditTarget.x * 100)}%`,
              top: `${Math.min(68, (nativeEditTarget.y + nativeEditTarget.height) * 100 + 1)}%`,
            }}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  nativeEditTarget.nativeEditable
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                )}
              >
                {nativeEditTarget.nativeEditable ? "Mode A: Native Stream" : "Mode B: Overlay Fallback"}
              </span>
              <span className="truncate text-[10px] text-[var(--muted-foreground)]">
                {nativeEditTarget.fontName}
              </span>
            </div>
            <p className="mb-2 text-[10px] text-[var(--muted-foreground)]">
              {nativeEditTarget.editabilityReason}
            </p>
            <textarea
              rows={3}
              value={nativeDraft}
              onChange={(e) => setNativeDraft(e.target.value)}
              className="mb-2 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-xs"
              autoFocus
            />

            {/* Quick Typography Controls (Size, Bold, Italic, Color) */}
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-[var(--muted-foreground)]">Size (pt):</span>
              <button
                type="button"
                onClick={() => setNativeFontSize((s) => Math.max(6, Math.round((s - 1) * 10) / 10))}
                className="h-7 w-7 rounded-md border border-[var(--border)] hover:bg-[var(--muted)] cursor-pointer"
                aria-label="Decrease text size"
              >
                -
              </button>
              <input
                type="number"
                min={6}
                max={72}
                step={0.5}
                value={nativeFontSize}
                onChange={(e) => setNativeFontSize(Math.max(6, Math.min(72, Number(e.target.value) || 12)))}
                className="h-7 w-14 rounded-md border border-[var(--border)] bg-[var(--background)] text-center text-xs tabular-nums"
                aria-label="Font size in points"
              />
              <button
                type="button"
                onClick={() => setNativeFontSize((s) => Math.min(72, Math.round((s + 1) * 10) / 10))}
                className="h-7 w-7 rounded-md border border-[var(--border)] hover:bg-[var(--muted)] cursor-pointer"
                aria-label="Increase text size"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setNativeBold((b) => !b)}
                className={cn(
                  "h-7 w-7 rounded-md border font-bold cursor-pointer",
                  nativeBold
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                    : "border-[var(--border)] hover:bg-[var(--muted)]"
                )}
                aria-label="Bold"
              >
                B
              </button>
              <button
                type="button"
                onClick={() => setNativeItalic((it) => !it)}
                className={cn(
                  "h-7 w-7 rounded-md border italic cursor-pointer",
                  nativeItalic
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                    : "border-[var(--border)] hover:bg-[var(--muted)]"
                )}
                aria-label="Italic"
              >
                I
              </button>
              <input
                type="color"
                value={nativeColor}
                onChange={(e) => setNativeColor(e.target.value)}
                aria-label="Text color"
                className="h-7 w-8 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0.5"
              />
            </div>

            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setNativeEditTarget(null)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 hover:bg-[var(--muted)] cursor-pointer"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const maxAvailW = Math.max(0.1, 0.96 - nativeEditTarget.x);
                  const sizeScale = nativeFontSize / Math.max(1, nativeEditTarget.fontSizePt);
                  const ratio =
                    (Math.max(1, nativeDraft.length) / Math.max(1, nativeEditTarget.str.length)) *
                    sizeScale;
                  const expandedWidth = Math.min(
                    maxAvailW,
                    Math.max(nativeEditTarget.width, nativeEditTarget.width * ratio + 0.02)
                  );
                  const lineCount = Math.max(
                    nativeDraft.split(/\r?\n/).length,
                    Math.ceil((nativeEditTarget.width * ratio) / maxAvailW)
                  );
                  const tightHeight = Math.max(
                    0.008,
                    (nativeFontSize * 1.18 * lineCount) / Math.max(1, baseHeight)
                  );
                  const styleChanged =
                    Math.abs(nativeFontSize - nativeEditTarget.fontSizePt) > 0.1 ||
                    nativeColor !== "#0f172a" ||
                    nativeBold ||
                    nativeItalic;
                  upsertNativeReplacement({
                    id: nativeEditTarget.id,
                    pageNumber,
                    originalText: nativeEditTarget.str,
                    newText: nativeDraft,
                    x: nativeEditTarget.x,
                    y: nativeEditTarget.y,
                    width: expandedWidth,
                    height: tightHeight,
                    fontName: nativeEditTarget.fontName,
                    fontSize: nativeFontSize,
                    color: nativeColor,
                    bold: nativeBold,
                    italic: nativeItalic,
                    styleModified: styleChanged,
                    customSized: false,
                    nativeSupported: nativeEditTarget.nativeEditable,
                  });
                  setNativeEditTarget(null);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--primary)] px-2.5 py-1 text-white hover:bg-[var(--primary-hover)] cursor-pointer"
              >
                <Check className="h-3 w-3" />
                Apply
              </button>
            </div>
          </div>
        )}

        {/* Watermark Live Preview */}
        {watermark.enabled &&
          (watermark.pageScope === "all" || pageNumber === currentPage) &&
          watermark.type === "text" &&
          watermark.text.trim() && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ opacity: watermark.opacity }}
            >
              <span
                className="font-bold tracking-wider select-none"
                style={{
                  color: watermark.color,
                  fontSize: watermark.fontSize * zoom,
                  transform: `rotate(${watermark.rotation}deg)`,
                }}
              >
                {watermark.text}
              </span>
            </div>
          )}

        {/* Interactive Overlay SVG for Freehand & Lines */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {pageElements.map((el) => {
            if (el.kind === "pen" || el.kind === "highlighter-pen") {
              const d = el.points
                .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x * displayWidth} ${p.y * displayHeight}`)
                .join(" ");
              return (
                <path
                  key={el.id}
                  d={d}
                  fill="none"
                  stroke={el.color}
                  strokeWidth={el.strokeWidth * zoom}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={el.opacity}
                />
              );
            }
            if (el.kind === "line" || el.kind === "arrow") {
              const x1 = el.x * displayWidth;
              const y1 = el.y * displayHeight;
              const x2 = (el.x2 ?? el.x + el.width) * displayWidth;
              const y2 = (el.y2 ?? el.y + el.height) * displayHeight;
              return (
                <line
                  key={el.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={el.strokeColor}
                  strokeWidth={el.strokeWidth * zoom}
                  opacity={el.opacity}
                />
              );
            }
            return null;
          })}

          {freehandPoints && freehandPoints.length > 1 && (
            <path
              d={freehandPoints
                .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x * displayWidth} ${p.y * displayHeight}`)
                .join(" ")}
              fill="none"
              stroke={activeTool === "highlighter-pen" ? "#fde047" : toolDefaults.strokeColor}
              strokeWidth={(activeTool === "highlighter-pen" ? 12 : toolDefaults.strokeWidth) * zoom}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={activeTool === "highlighter-pen" ? 0.45 : 1}
            />
          )}
        </svg>

        {/* Interactive Positioned Elements */}
        {pageElements.map((el) => {
          if (el.kind === "pen" || el.kind === "highlighter-pen") return null;
          const isSelected = selectedElementId === el.id;

          if (el.kind === "note") {
            return (
              <div
                key={el.id}
                data-editor-control="true"
                onPointerDown={(e) => startElementDrag(e, el, "move")}
                style={{ left: `${el.x * 100}%`, top: `${el.y * 100}%` }}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border border-amber-400 bg-amber-200 p-1.5 text-slate-900 shadow-md cursor-move",
                  isSelected && "ring-2 ring-[var(--primary)]"
                )}
                title={`${el.author}: ${el.comment}`}
              >
                <StickyNote className="h-4 w-4 text-amber-700" />
              </div>
            );
          }

          if (el.kind === "image" || el.kind === "signature") {
            return (
              <div
                key={el.id}
                data-editor-control="true"
                onPointerDown={(e) => startElementDrag(e, el, "move")}
                style={{
                  left: `${el.x * 100}%`,
                  top: `${el.y * 100}%`,
                  width: `${el.width * 100}%`,
                  height: `${el.height * 100}%`,
                  opacity: el.opacity,
                  transform: `rotate(${el.rotation}deg)`,
                }}
                className={cn(
                  "absolute cursor-move",
                  isSelected && "ring-2 ring-[var(--primary)]"
                )}
              >
                <img src={el.dataUrl} alt={el.kind} className="h-full w-full object-contain pointer-events-none" />
                {isSelected && (
                  <ResizeHandles onStart={(e, mode) => startElementDrag(e, el, mode)} />
                )}
              </div>
            );
          }

          if (el.kind === "text" || el.kind === "overlay-text" || el.kind === "ocr-text") {
            const isEditing = editingTextId === el.id;
            return (
              <div
                key={el.id}
                data-editor-control="true"
                onPointerDown={(e) => {
                  if (!isEditing) startElementDrag(e, el, "move");
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSelectedElementId(el.id);
                  setEditingTextId(el.id);
                }}
                style={{
                  left: `${el.x * 100}%`,
                  top: `${el.y * 100}%`,
                  width: `${el.width * 100}%`,
                  height: `${el.height * 100}%`,
                  backgroundColor: el.backgroundColor,
                  opacity: el.opacity,
                  color: el.color,
                  fontSize: el.fontSize * zoom,
                  fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? "italic" : "normal",
                  textDecoration: el.underline ? "underline" : "none",
                  textAlign: el.align,
                  lineHeight: el.lineHeight,
                  letterSpacing: `${el.letterSpacing}px`,
                  fontFamily:
                    el.fontFamily === "TimesRoman"
                      ? "Georgia, serif"
                      : el.fontFamily === "Courier"
                        ? "monospace"
                        : "Helvetica, Arial, sans-serif",
                }}
                className={cn(
                  "absolute rounded-xs p-1 cursor-move",
                  isSelected
                    ? "ring-2 ring-[var(--primary)]"
                    : "hover:ring-1 hover:ring-blue-400/70"
                )}
              >
                {isEditing ? (
                  <textarea
                    value={el.text}
                    onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                    onBlur={() => setEditingTextId(null)}
                    autoFocus
                    className="h-full w-full resize-none bg-transparent outline-none"
                  />
                ) : (
                  <div className="whitespace-pre-wrap break-words">{el.text}</div>
                )}

                {isSelected && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingTextId(el.id);
                      }}
                      title="Edit text"
                      className="absolute -top-3 right-0 rounded bg-[var(--primary)] px-1 py-0.5 text-[9px] text-white cursor-pointer"
                    >
                      <Edit3 className="h-2.5 w-2.5" />
                    </button>
                    <ResizeHandles onStart={(e, mode) => startElementDrag(e, el, mode)} />
                  </>
                )}
              </div>
            );
          }

          // Shape elements (rect, circle, highlight, underline, strikethrough, redact)
          if (
            el.kind === "highlight" ||
            el.kind === "underline" ||
            el.kind === "strikethrough" ||
            el.kind === "rect" ||
            el.kind === "circle" ||
            el.kind === "redact"
          ) {
            return (
              <div
                key={el.id}
                data-editor-control="true"
                onPointerDown={(e) => startElementDrag(e, el, "move")}
                style={{
                  left: `${el.x * 100}%`,
                  top: `${el.y * 100}%`,
                  width: `${el.width * 100}%`,
                  height: `${el.height * 100}%`,
                  opacity: el.opacity,
                  ...(el.kind === "highlight"
                    ? { backgroundColor: el.fillColor }
                    : el.kind === "redact"
                      ? { backgroundColor: "#000000" }
                      : el.kind === "underline"
                        ? { borderBottom: `${el.strokeWidth}px solid ${el.strokeColor}` }
                        : el.kind === "strikethrough"
                          ? {
                              background: `linear-gradient(to bottom, transparent 46%, ${el.strokeColor} 46%, ${el.strokeColor} 54%, transparent 54%)`,
                            }
                          : {
                              border: `${el.strokeWidth}px solid ${el.strokeColor}`,
                              backgroundColor: el.fillColor,
                              borderRadius: el.kind === "circle" ? "9999px" : "2px",
                            }),
                }}
                className={cn(
                  "absolute cursor-move",
                  isSelected && "ring-2 ring-[var(--primary)]"
                )}
              >
                {isSelected && (
                  <ResizeHandles onStart={(e, mode) => startElementDrag(e, el, mode)} />
                )}
              </div>
            );
          }

          return null;
        })}

        {/* Live Drag Box Preview */}
        {drawBox && (
          <div
            className="pointer-events-none absolute border-2 border-dashed border-[var(--primary)] bg-blue-500/10"
            style={{
              left: `${Math.min(drawBox.startX, drawBox.curX) * 100}%`,
              top: `${Math.min(drawBox.startY, drawBox.curY) * 100}%`,
              width: `${Math.abs(drawBox.curX - drawBox.startX) * 100}%`,
              height: `${Math.abs(drawBox.curY - drawBox.startY) * 100}%`,
            }}
          />
        )}
      </div>

      <span className="mt-1.5 text-[11px] font-medium text-[var(--muted-foreground)]">
        Page {pageNumber}
      </span>
    </div>
  );
}

function ResizeHandles({
  onStart,
}: {
  onStart: (e: React.PointerEvent, mode: "resize" | "resize-w" | "resize-h") => void;
}) {
  return (
    <>
      <div
        onPointerDown={(e) => onStart(e, "resize-w")}
        title="Drag to resize width"
        className="absolute top-1/2 -right-1.5 h-3.5 w-2 -translate-y-1/2 rounded-full border border-white bg-[var(--primary)] cursor-ew-resize"
      />
      <div
        onPointerDown={(e) => onStart(e, "resize-h")}
        title="Drag to resize height"
        className="absolute -bottom-1.5 left-1/2 h-2 w-3.5 -translate-x-1/2 rounded-full border border-white bg-[var(--primary)] cursor-ns-resize"
      />
      <div
        onPointerDown={(e) => onStart(e, "resize")}
        title="Drag to resize width & height"
        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-[var(--primary)] cursor-nwse-resize"
      />
    </>
  );
}
