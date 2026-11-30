"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  ZoomOut,
  ZoomIn,
  Maximize2,
  Search,
  Download,
  MoreHorizontal,
  Moon,
  Sun,
  FileCheck2,
  Loader2,
  Layers,
  Droplets,
  FilePlus2,
  Rows3,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDocumentStore } from "@/stores/document-store";
import { useEditorStore } from "@/stores/editor-store";

interface TopToolbarProps {
  onDownload: (mode: "all" | "selected") => void;
  onSaveCopy: () => void;
  onOpenSearch: () => void;
  onOpenWatermark: () => void;
  onImportPdfPages: (file: File) => void;
  exporting: boolean;
}

export function TopToolbar({
  onDownload,
  onSaveCopy,
  onOpenSearch,
  onOpenWatermark,
  onImportPdfPages,
  exporting,
}: TopToolbarProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const importInputRef = React.useRef<HTMLInputElement>(null);

  const doc = useDocumentStore((s) => s.doc);
  const zoom = useDocumentStore((s) => s.zoom);
  const viewMode = useDocumentStore((s) => s.viewMode);
  const isFullscreen = useDocumentStore((s) => s.isFullscreen);
  const zoomIn = useDocumentStore((s) => s.zoomIn);
  const zoomOut = useDocumentStore((s) => s.zoomOut);
  const setFitMode = useDocumentStore((s) => s.setFitMode);
  const setViewMode = useDocumentStore((s) => s.setViewMode);
  const setFullscreen = useDocumentStore((s) => s.setFullscreen);

  const saveStatus = useEditorStore((s) => s.saveStatus);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)] px-3">
      {/* Left: Back, Document name, Save status */}
      <div className="flex min-w-0 items-center gap-2">
        <Link href="/dashboard" title="Back to Dashboard">
          <Button variant="ghost" size="icon" aria-label="Back to dashboard">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="min-w-0">
          <p className="max-w-[140px] truncate text-sm font-semibold sm:max-w-[240px]">
            {doc?.fileName ?? "No Document Loaded"}
          </p>
        </div>
        <Badge
          variant={
            saveStatus === "saved"
              ? "success"
              : saveStatus === "error"
                ? "destructive"
                : "warning"
          }
          className="hidden sm:inline-flex"
        >
          {saveStatus === "saved" && "Saved"}
          {saveStatus === "unsaved" && "Unsaved edits"}
          {saveStatus === "saving" && "Saving…"}
          {saveStatus === "error" && "Error"}
        </Badge>
      </div>

      {/* Center: Undo/Redo & Zoom */}
      <div className="hidden items-center gap-1 md:flex">
        <Button
          variant="ghost"
          size="icon"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
        >
          <Redo2 className="h-4 w-4" />
        </Button>

        <div className="mx-1.5 h-5 w-px bg-[var(--border)]" />

        <Button variant="ghost" size="icon" onClick={zoomOut} title="Zoom Out (-)" aria-label="Zoom out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="w-12 text-center text-xs font-medium tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <Button variant="ghost" size="icon" onClick={zoomIn} title="Zoom In (+)" aria-label="Zoom in">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setFitMode("fit-width", 1.0)}
          className="hidden lg:inline-flex"
        >
          Fit Width
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setFitMode("fit-page", 0.85)}
          className="hidden lg:inline-flex"
        >
          Fit Page
        </Button>
      </div>

      {/* Right: Search, Download, More */}
      <div className="relative flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenSearch}
          title="Search Document (Ctrl+F)"
          aria-label="Search document"
        >
          <Search className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
          className="hidden sm:inline-flex"
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onSaveCopy}
          disabled={!doc || exporting}
          title="Save changes to server"
        >
          <FileCheck2 className="h-4 w-4" />
          <span className="hidden sm:inline">Save</span>
        </Button>

        <Button
          size="sm"
          onClick={() => onDownload("all")}
          disabled={!doc || exporting}
        >
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">Download</span>
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={() => setMoreOpen((p) => !p)}
          aria-label="More options"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>

        <input
          ref={importInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportPdfPages(f);
            e.target.value = "";
          }}
        />

        {moreOpen && (
          <div
            className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5 shadow-xl text-xs"
            onMouseLeave={() => setMoreOpen(false)}
          >
            <button
              type="button"
              onClick={() => {
                setViewMode(viewMode === "continuous" ? "single" : "continuous");
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              {viewMode === "continuous" ? (
                <Square className="h-3.5 w-3.5" />
              ) : (
                <Rows3 className="h-3.5 w-3.5" />
              )}
              {viewMode === "continuous" ? "Switch to Single Page" : "Switch to Continuous Scroll"}
            </button>
            <button
              type="button"
              onClick={() => {
                void toggleFullscreen();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              {isFullscreen ? "Exit Fullscreen" : "Fullscreen Mode"}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenWatermark();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              <Droplets className="h-3.5 w-3.5" />
              Watermark Settings
            </button>
            <button
              type="button"
              onClick={() => {
                importInputRef.current?.click();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Import Pages from PDF
            </button>
            <div className="my-1 border-t border-[var(--border)]" />
            <button
              type="button"
              onClick={() => {
                onSaveCopy();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Save a New Copy (Server)
            </button>
            <button
              type="button"
              onClick={() => {
                onDownload("selected");
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--muted)] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              Export Selected Pages Only
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
