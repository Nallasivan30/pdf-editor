"use client";

import { create } from "zustand";
import type {
  ExtractedPageText,
  FormFieldValue,
  OutlineNode,
  PageStateItem,
  SearchMatch,
  SidebarTab,
  ViewMode,
} from "@/types/editor";
import { APP_LIMITS } from "@/constants/tools";
import { clamp, uid } from "@/lib/utils";

export interface LoadedDocumentMeta {
  id: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  isEncrypted: boolean;
  /** Raw bytes stored in-memory for client-side PDF.js rendering & fast editing */
  bytes: Uint8Array;
  /** Additional imported external PDFs keyed by externalDocKey */
  externalDocs: Record<string, Uint8Array>;
}

interface DocumentState {
  doc: LoadedDocumentMeta | null;
  pages: PageStateItem[];
  selectedPageUids: string[];
  currentPage: number; // 1-based index in `pages`
  zoom: number;
  fitMode: "custom" | "fit-width" | "fit-page";
  viewMode: ViewMode;
  sidebarTab: SidebarTab;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  isFullscreen: boolean;
  outline: OutlineNode[];
  extractedPages: Record<number, ExtractedPageText>;
  searchQuery: string;
  searchMatches: SearchMatch[];
  activeSearchIndex: number;
  formFields: Record<string, FormFieldValue>;
  thumbnails: Record<string, string>; // keyed by page uid

  loadDocument: (
    meta: Omit<LoadedDocumentMeta, "externalDocs">,
    pageDimensions: { widthPt: number; heightPt: number }[]
  ) => void;
  clearDocument: () => void;
  setCurrentPage: (pageNumber: number) => void;
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setFitMode: (mode: "custom" | "fit-width" | "fit-page", computedZoom?: number) => void;
  setViewMode: (mode: ViewMode) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;
  setFullscreen: (fs: boolean) => void;
  setOutline: (outline: OutlineNode[]) => void;
  setExtractedPage: (pageNumber: number, data: ExtractedPageText) => void;
  setSearch: (query: string, matches: SearchMatch[]) => void;
  setActiveSearchIndex: (index: number) => void;
  setFormFields: (fields: Record<string, FormFieldValue>) => void;
  updateFormField: (name: string, value: string | boolean) => void;
  setThumbnail: (pageUid: string, dataUrl: string) => void;

  // Page management operations
  toggleSelectPageUid: (pageUid: string, multi?: boolean) => void;
  selectAllPages: () => void;
  clearPageSelection: () => void;
  reorderPages: (fromIndex: number, toIndex: number) => void;
  rotatePage: (pageUid: string, deltaDeg: 90 | -90) => void;
  rotateSelectedPages: (deltaDeg: 90 | -90) => void;
  deletePage: (pageUid: string) => void;
  deleteSelectedPages: () => void;
  duplicatePage: (pageUid: string) => void;
  insertBlankPageAfter: (index: number, widthPt?: number, heightPt?: number) => void;
  importExternalPages: (
    externalBytes: Uint8Array,
    pageDims: { widthPt: number; heightPt: number }[],
    insertAtIndex?: number
  ) => void;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  doc: null,
  pages: [],
  selectedPageUids: [],
  currentPage: 1,
  zoom: 1,
  fitMode: "fit-width",
  viewMode: "continuous",
  sidebarTab: "thumbnails",
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  isFullscreen: false,
  outline: [],
  extractedPages: {},
  searchQuery: "",
  searchMatches: [],
  activeSearchIndex: 0,
  formFields: {},
  thumbnails: {},

  loadDocument: (meta, pageDimensions) => {
    const pages: PageStateItem[] = pageDimensions.map((dim, idx) => ({
      uid: uid("pg"),
      sourcePageNumber: idx + 1,
      rotation: 0,
      widthPt: dim.widthPt || 612,
      heightPt: dim.heightPt || 792,
    }));
    set({
      doc: { ...meta, externalDocs: {} },
      pages,
      selectedPageUids: pages[0] ? [pages[0].uid] : [],
      currentPage: 1,
      outline: [],
      extractedPages: {},
      searchQuery: "",
      searchMatches: [],
      activeSearchIndex: 0,
      formFields: {},
      thumbnails: {},
    });
  },

  clearDocument: () =>
    set({
      doc: null,
      pages: [],
      selectedPageUids: [],
      currentPage: 1,
      outline: [],
      extractedPages: {},
      searchQuery: "",
      searchMatches: [],
      formFields: {},
      thumbnails: {},
    }),

  setCurrentPage: (pageNumber) => {
    const total = get().pages.length;
    if (total === 0) return;
    set({ currentPage: clamp(pageNumber, 1, total) });
  },

  setZoom: (zoom) =>
    set({
      zoom: clamp(Number(zoom.toFixed(2)), APP_LIMITS.MIN_ZOOM, APP_LIMITS.MAX_ZOOM),
      fitMode: "custom",
    }),

  zoomIn: () => {
    const next = clamp(Number((get().zoom + 0.15).toFixed(2)), APP_LIMITS.MIN_ZOOM, APP_LIMITS.MAX_ZOOM);
    set({ zoom: next, fitMode: "custom" });
  },

  zoomOut: () => {
    const next = clamp(Number((get().zoom - 0.15).toFixed(2)), APP_LIMITS.MIN_ZOOM, APP_LIMITS.MAX_ZOOM);
    set({ zoom: next, fitMode: "custom" });
  },

  setFitMode: (mode, computedZoom) =>
    set((state) => ({
      fitMode: mode,
      zoom: computedZoom ? clamp(computedZoom, APP_LIMITS.MIN_ZOOM, APP_LIMITS.MAX_ZOOM) : state.zoom,
    })),

  setViewMode: (viewMode) => set({ viewMode }),
  setSidebarTab: (sidebarTab) => set({ sidebarTab, leftSidebarOpen: true }),
  setLeftSidebarOpen: (leftSidebarOpen) => set({ leftSidebarOpen }),
  setRightSidebarOpen: (rightSidebarOpen) => set({ rightSidebarOpen }),
  setFullscreen: (isFullscreen) => set({ isFullscreen }),
  setOutline: (outline) => set({ outline }),

  setExtractedPage: (pageNumber, data) =>
    set((state) => ({
      extractedPages: { ...state.extractedPages, [pageNumber]: data },
    })),

  setSearch: (searchQuery, searchMatches) =>
    set({
      searchQuery,
      searchMatches,
      activeSearchIndex: 0,
    }),

  setActiveSearchIndex: (activeSearchIndex) => set({ activeSearchIndex }),

  setFormFields: (formFields) => set({ formFields }),

  updateFormField: (name, value) =>
    set((state) => {
      const existing = state.formFields[name];
      if (!existing) return state;
      return {
        formFields: {
          ...state.formFields,
          [name]: { ...existing, value },
        },
      };
    }),

  setThumbnail: (pageUid, dataUrl) =>
    set((state) => ({
      thumbnails: { ...state.thumbnails, [pageUid]: dataUrl },
    })),

  toggleSelectPageUid: (pageUid, multi = false) =>
    set((state) => {
      if (!multi) return { selectedPageUids: [pageUid] };
      const exists = state.selectedPageUids.includes(pageUid);
      if (exists && state.selectedPageUids.length === 1) return state;
      return {
        selectedPageUids: exists
          ? state.selectedPageUids.filter((id) => id !== pageUid)
          : [...state.selectedPageUids, pageUid],
      };
    }),

  selectAllPages: () =>
    set((state) => ({ selectedPageUids: state.pages.map((p) => p.uid) })),

  clearPageSelection: () =>
    set((state) => ({ selectedPageUids: state.pages[0] ? [state.pages[0].uid] : [] })),

  reorderPages: (fromIndex, toIndex) =>
    set((state) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.pages.length ||
        toIndex >= state.pages.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const copy = [...state.pages];
      const [moved] = copy.splice(fromIndex, 1);
      if (!moved) return state;
      copy.splice(toIndex, 0, moved);
      return { pages: copy, currentPage: toIndex + 1 };
    }),

  rotatePage: (pageUid, deltaDeg) =>
    set((state) => ({
      pages: state.pages.map((p) =>
        p.uid === pageUid ? { ...p, rotation: (p.rotation + deltaDeg + 360) % 360 } : p
      ),
    })),

  rotateSelectedPages: (deltaDeg) =>
    set((state) => ({
      pages: state.pages.map((p) =>
        state.selectedPageUids.includes(p.uid)
          ? { ...p, rotation: (p.rotation + deltaDeg + 360) % 360 }
          : p
      ),
    })),

  deletePage: (pageUid) =>
    set((state) => {
      if (state.pages.length <= 1) return state;
      const next = state.pages.filter((p) => p.uid !== pageUid);
      return {
        pages: next,
        currentPage: clamp(state.currentPage, 1, next.length),
        selectedPageUids: state.selectedPageUids.filter((id) => id !== pageUid),
      };
    }),

  deleteSelectedPages: () =>
    set((state) => {
      const remaining = state.pages.filter((p) => !state.selectedPageUids.includes(p.uid));
      if (remaining.length === 0) return state;
      return {
        pages: remaining,
        currentPage: clamp(state.currentPage, 1, remaining.length),
        selectedPageUids: remaining[0] ? [remaining[0].uid] : [],
      };
    }),

  duplicatePage: (pageUid) =>
    set((state) => {
      const idx = state.pages.findIndex((p) => p.uid === pageUid);
      if (idx === -1) return state;
      const source = state.pages[idx];
      if (!source) return state;
      const clone: PageStateItem = { ...source, uid: uid("pg") };
      const copy = [...state.pages];
      copy.splice(idx + 1, 0, clone);
      return { pages: copy, currentPage: idx + 2 };
    }),

  insertBlankPageAfter: (index, widthPt = 612, heightPt = 792) =>
    set((state) => {
      const blank: PageStateItem = {
        uid: uid("pg"),
        sourcePageNumber: null,
        rotation: 0,
        widthPt,
        heightPt,
        isBlank: true,
      };
      const copy = [...state.pages];
      const pos = clamp(index + 1, 0, copy.length);
      copy.splice(pos, 0, blank);
      return { pages: copy, currentPage: pos + 1 };
    }),

  importExternalPages: (externalBytes, pageDims, insertAtIndex) =>
    set((state) => {
      if (!state.doc) return state;
      const key = uid("ext");
      const newPages: PageStateItem[] = pageDims.map((dim, i) => ({
        uid: uid("pg"),
        sourcePageNumber: i + 1,
        externalDocKey: key,
        rotation: 0,
        widthPt: dim.widthPt || 612,
        heightPt: dim.heightPt || 792,
      }));
      const copy = [...state.pages];
      const pos = insertAtIndex !== undefined ? clamp(insertAtIndex, 0, copy.length) : copy.length;
      copy.splice(pos, 0, ...newPages);
      return {
        doc: {
          ...state.doc,
          externalDocs: {
            ...state.doc.externalDocs,
            [key]: externalBytes,
          },
        },
        pages: copy,
      };
    }),
}));
