"use client";

import * as React from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  FileText,
  ListTree,
  Search,
  TextSelect,
  RotateCw,
  RotateCcw,
  Trash2,
  CopyPlus,
  FilePlus,
  Download,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDocumentStore } from "@/stores/document-store";
import { TextExtractionPanel } from "@/features/text-extraction/text-extraction-panel";
import { searchExtractedPages } from "@/features/pdf-viewer/pdfjs-client";
import { cn } from "@/lib/utils";
import type { OutlineNode } from "@/types/editor";

interface LeftSidebarProps {
  pdfProxy: PDFDocumentProxy | null;
  onExportSelectedPages: () => void;
}

export function LeftSidebar({ pdfProxy, onExportSelectedPages }: LeftSidebarProps) {
  const sidebarTab = useDocumentStore((s) => s.sidebarTab);
  const setSidebarTab = useDocumentStore((s) => s.setSidebarTab);
  const pages = useDocumentStore((s) => s.pages);
  const currentPage = useDocumentStore((s) => s.currentPage);
  const setCurrentPage = useDocumentStore((s) => s.setCurrentPage);
  const selectedPageUids = useDocumentStore((s) => s.selectedPageUids);
  const toggleSelectPageUid = useDocumentStore((s) => s.toggleSelectPageUid);
  const reorderPages = useDocumentStore((s) => s.reorderPages);
  const rotatePage = useDocumentStore((s) => s.rotatePage);
  const rotateSelectedPages = useDocumentStore((s) => s.rotateSelectedPages);
  const deletePage = useDocumentStore((s) => s.deletePage);
  const deleteSelectedPages = useDocumentStore((s) => s.deleteSelectedPages);
  const duplicatePage = useDocumentStore((s) => s.duplicatePage);
  const insertBlankPageAfter = useDocumentStore((s) => s.insertBlankPageAfter);
  const thumbnails = useDocumentStore((s) => s.thumbnails);
  const setThumbnail = useDocumentStore((s) => s.setThumbnail);
  const outline = useDocumentStore((s) => s.outline);
  const extractedPages = useDocumentStore((s) => s.extractedPages);
  const searchQuery = useDocumentStore((s) => s.searchQuery);
  const searchMatches = useDocumentStore((s) => s.searchMatches);
  const activeSearchIndex = useDocumentStore((s) => s.activeSearchIndex);
  const setSearch = useDocumentStore((s) => s.setSearch);
  const setActiveSearchIndex = useDocumentStore((s) => s.setActiveSearchIndex);

  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [localQuery, setLocalQuery] = React.useState(searchQuery);

  // Debounced document-wide search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const matches = searchExtractedPages(extractedPages, localQuery);
      setSearch(localQuery, matches);
    }, 220);
    return () => clearTimeout(timer);
  }, [localQuery, extractedPages, setSearch]);

  // Lazy-render thumbnails in batches so large PDFs stay responsive
  React.useEffect(() => {
    if (!pdfProxy || sidebarTab !== "thumbnails") return;
    let cancelled = false;

    const generateMissing = async () => {
      for (const pageItem of pages) {
        if (cancelled) return;
        if (thumbnails[pageItem.uid] || pageItem.isBlank || !pageItem.sourcePageNumber) continue;
        try {
          const page = await pdfProxy.getPage(pageItem.sourcePageNumber);
          const vp = page.getViewport({ scale: 0.28, rotation: pageItem.rotation });
          const canvas = document.createElement("canvas");
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          if (!cancelled) {
            setThumbnail(pageItem.uid, canvas.toDataURL("image/jpeg", 0.75));
          }
        } catch {
          // Ignore thumbnail errors
        }
      }
    };

    void generateMissing();
    return () => {
      cancelled = true;
    };
  }, [pdfProxy, pages, sidebarTab, thumbnails, setThumbnail]);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-[var(--border)] bg-[var(--surface-elevated)] p-1">
        {[
          { id: "thumbnails" as const, label: "Pages", icon: FileText },
          { id: "outline" as const, label: "Outline", icon: ListTree },
          { id: "search" as const, label: "Search", icon: Search },
          { id: "extract" as const, label: "Text", icon: TextSelect },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSidebarTab(t.id)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
              sidebarTab === t.id
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {sidebarTab === "thumbnails" && (
          <div className="space-y-3 p-3">
            {/* Bulk Page Actions */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5">
              <Button
                variant="ghost"
                size="icon"
                title="Rotate selected CCW"
                aria-label="Rotate selected counterclockwise"
                onClick={() => rotateSelectedPages(-90)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Rotate selected CW"
                aria-label="Rotate selected clockwise"
                onClick={() => rotateSelectedPages(90)}
              >
                <RotateCw className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Insert blank page"
                aria-label="Insert blank page"
                onClick={() => insertBlankPageAfter(currentPage - 1)}
              >
                <FilePlus className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Extract selected pages"
                aria-label="Extract selected pages"
                onClick={onExportSelectedPages}
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Delete selected pages"
                aria-label="Delete selected pages"
                onClick={deleteSelectedPages}
                disabled={pages.length <= 1}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-500" />
              </Button>
              <span className="ml-auto pr-1 text-[10px] text-[var(--muted-foreground)]">
                {selectedPageUids.length} sel
              </span>
            </div>

            <div className="space-y-2.5">
              {pages.map((pageItem, idx) => {
                const pageNum = idx + 1;
                const isSelected = selectedPageUids.includes(pageItem.uid);
                const isCurrent = currentPage === pageNum;
                const thumb = thumbnails[pageItem.uid];

                return (
                  <div
                    key={pageItem.uid}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        reorderPages(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    onClick={(e) => {
                      toggleSelectPageUid(pageItem.uid, e.ctrlKey || e.metaKey || e.shiftKey);
                      setCurrentPage(pageNum);
                    }}
                    className={cn(
                      "group rounded-xl border p-2 transition-all cursor-pointer",
                      isCurrent
                        ? "border-[var(--primary)] bg-[var(--accent)]/50 ring-1 ring-[var(--primary)]"
                        : isSelected
                          ? "border-blue-400 bg-[var(--surface-elevated)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]/50"
                    )}
                  >
                    <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-white shadow-xs">
                      {pageItem.isBlank ? (
                        <span className="text-[11px] text-slate-400">Blank Page</span>
                      ) : thumb ? (
                        <img
                          src={thumb}
                          alt={`Page ${pageNum}`}
                          className="max-h-full max-w-full object-contain"
                          style={{ transform: `rotate(${pageItem.rotation}deg)` }}
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400">Page {pageNum}</span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="font-medium">Page {pageNum}</span>
                      <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          title="Rotate 90°"
                          onClick={(e) => {
                            e.stopPropagation();
                            rotatePage(pageItem.uid, 90);
                          }}
                          className="rounded p-1 hover:bg-[var(--muted)] cursor-pointer"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Duplicate page"
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicatePage(pageItem.uid);
                          }}
                          className="rounded p-1 hover:bg-[var(--muted)] cursor-pointer"
                        >
                          <CopyPlus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Delete page"
                          disabled={pages.length <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePage(pageItem.uid);
                          }}
                          className="rounded p-1 hover:bg-[var(--muted)] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3 text-red-500" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {sidebarTab === "outline" && (
          <div className="p-3 text-xs">
            {outline.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-center text-[var(--muted-foreground)]">
                This PDF has no embedded outline bookmarks.
              </div>
            ) : (
              <OutlineTree nodes={outline} onNavigate={setCurrentPage} />
            )}
          </div>
        )}

        {sidebarTab === "search" && (
          <div className="space-y-3 p-3 text-xs">
            <Input
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Search text in document…"
              aria-label="Search document text"
            />
            <p className="text-[11px] text-[var(--muted-foreground)]">
              {localQuery.trim()
                ? `${searchMatches.length} match${searchMatches.length === 1 ? "" : "es"} found`
                : "Type a keyword to search extracted text across pages."}
            </p>
            <div className="space-y-1.5">
              {searchMatches.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveSearchIndex(idx);
                    setCurrentPage(m.pageNumber);
                  }}
                  className={cn(
                    "w-full rounded-lg border p-2 text-left transition-colors cursor-pointer",
                    activeSearchIndex === idx
                      ? "border-[var(--primary)] bg-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] hover:bg-[var(--muted)]"
                  )}
                >
                  <div className="font-semibold text-[var(--primary)]">Page {m.pageNumber}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[var(--muted-foreground)]">
                    {m.snippet}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {sidebarTab === "extract" && <TextExtractionPanel pdfProxy={pdfProxy} />}
      </div>
    </aside>
  );
}

function OutlineTree({
  nodes,
  onNavigate,
  depth = 0,
}: {
  nodes: OutlineNode[];
  onNavigate: (page: number) => void;
  depth?: number;
}) {
  return (
    <ul className="space-y-1" style={{ paddingLeft: depth * 12 }}>
      {nodes.map((node, i) => (
        <li key={`${node.title}_${i}`}>
          <button
            type="button"
            onClick={() => {
              if (node.pageNumber) onNavigate(node.pageNumber);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-[var(--muted)] cursor-pointer"
          >
            <span className="flex items-center gap-1 truncate">
              <ChevronRight className="h-3 w-3 shrink-0 text-[var(--muted-foreground)]" />
              <span className="truncate">{node.title}</span>
            </span>
            {node.pageNumber && (
              <span className="ml-2 shrink-0 text-[10px] text-[var(--muted-foreground)]">
                p.{node.pageNumber}
              </span>
            )}
          </button>
          {node.items.length > 0 && (
            <OutlineTree nodes={node.items} onNavigate={onNavigate} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}
