"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentStore } from "@/stores/document-store";

export function BottomNav() {
  const pages = useDocumentStore((s) => s.pages);
  const currentPage = useDocumentStore((s) => s.currentPage);
  const setCurrentPage = useDocumentStore((s) => s.setCurrentPage);
  const zoom = useDocumentStore((s) => s.zoom);
  const zoomIn = useDocumentStore((s) => s.zoomIn);
  const zoomOut = useDocumentStore((s) => s.zoomOut);

  const [draftPage, setDraftPage] = React.useState<string | null>(null);

  const totalPages = pages.length;

  return (
    <footer className="flex h-11 shrink-0 items-center justify-between border-t border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs">
      <div className="hidden text-[var(--muted-foreground)] sm:block">
        FolioPDF Workspace
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setDraftPage(null);
            setCurrentPage(currentPage - 1);
          }}
          disabled={currentPage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draftPage !== null) {
              const parsed = Number(draftPage);
              if (!Number.isNaN(parsed)) setCurrentPage(parsed);
              setDraftPage(null);
            }
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            inputMode="numeric"
            value={draftPage ?? String(currentPage)}
            onChange={(e) => setDraftPage(e.target.value)}
            onBlur={() => setDraftPage(null)}
            aria-label="Current page number"
            className="h-7 w-11 rounded-md border border-[var(--border)] bg-[var(--background)] text-center text-xs tabular-nums"
          />
          <span className="text-[var(--muted-foreground)]">/ {totalPages || 0}</span>
        </form>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setDraftPage(null);
            setCurrentPage(currentPage + 1);
          }}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={zoomOut} aria-label="Zoom out">
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" onClick={zoomIn} aria-label="Zoom in">
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
      </div>
    </footer>
  );
}
