"use client";

import { create } from "zustand";
import type {
  EditorElement,
  EditorToolId,
  FontFamilyOption,
  NativeTextReplacement,
  SavedSignature,
  TextAlignOption,
  WatermarkConfig,
} from "@/types/editor";

interface HistorySnapshot {
  elements: EditorElement[];
  nativeReplacements: NativeTextReplacement[];
  watermark: WatermarkConfig;
}

export interface ToolDefaults {
  fontFamily: FontFamilyOption;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  backgroundColor: string;
  align: TextAlignOption;
  lineHeight: number;
  letterSpacing: number;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
}

interface EditorState {
  activeTool: EditorToolId;
  selectedElementId: string | null;
  selectedNativeId: string | null;
  elements: EditorElement[];
  nativeReplacements: NativeTextReplacement[];
  watermark: WatermarkConfig;
  toolDefaults: ToolDefaults;
  savedSignatures: SavedSignature[];
  saveStatus: "saved" | "unsaved" | "saving" | "error";

  past: HistorySnapshot[];
  future: HistorySnapshot[];

  setActiveTool: (tool: EditorToolId) => void;
  setSelectedElementId: (id: string | null) => void;
  setSelectedNativeId: (id: string | null) => void;
  updateToolDefaults: (patch: Partial<ToolDefaults>) => void;

  addElement: (element: EditorElement) => void;
  updateElement: (id: string, patch: Partial<EditorElement>, recordHistory?: boolean) => void;
  deleteElement: (id: string) => void;
  upsertNativeReplacement: (item: NativeTextReplacement) => void;
  updateNativeReplacement: (
    id: string,
    patch: Partial<NativeTextReplacement>,
    recordHistory?: boolean
  ) => void;
  removeNativeReplacement: (id: string) => void;
  setWatermark: (patch: Partial<WatermarkConfig>) => void;

  saveSignature: (sig: SavedSignature) => void;
  deleteSavedSignature: (id: string) => void;
  loadSavedSignaturesFromStorage: () => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setSaveStatus: (status: EditorState["saveStatus"]) => void;
  resetEditorElements: () => void;
}

const DEFAULT_WATERMARK: WatermarkConfig = {
  enabled: false,
  type: "text",
  text: "CONFIDENTIAL",
  opacity: 0.2,
  rotation: -35,
  fontSize: 48,
  color: "#64748b",
  position: "center",
  pageScope: "all",
};

const DEFAULT_TOOL_SETTINGS: ToolDefaults = {
  fontFamily: "Helvetica",
  fontSize: 14,
  bold: false,
  italic: false,
  underline: false,
  color: "#0f172a",
  backgroundColor: "transparent",
  align: "left",
  lineHeight: 1.35,
  letterSpacing: 0,
  strokeColor: "#2563eb",
  fillColor: "#fde047",
  strokeWidth: 2,
  opacity: 1,
};

const SIGNATURES_STORAGE_KEY = "foliopdf_saved_signatures_v1";

function snapshotOf(state: EditorState): HistorySnapshot {
  return {
    elements: structuredClone(state.elements),
    nativeReplacements: structuredClone(state.nativeReplacements),
    watermark: structuredClone(state.watermark),
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  activeTool: "select",
  selectedElementId: null,
  selectedNativeId: null,
  elements: [],
  nativeReplacements: [],
  watermark: DEFAULT_WATERMARK,
  toolDefaults: DEFAULT_TOOL_SETTINGS,
  savedSignatures: [],
  saveStatus: "saved",
  past: [],
  future: [],

  setActiveTool: (activeTool) => set({ activeTool }),
  setSelectedElementId: (selectedElementId) =>
    set({ selectedElementId, selectedNativeId: selectedElementId ? null : get().selectedNativeId }),
  setSelectedNativeId: (selectedNativeId) =>
    set({ selectedNativeId, ...(selectedNativeId ? { selectedElementId: null } : {}) }),
  updateToolDefaults: (patch) =>
    set((state) => ({ toolDefaults: { ...state.toolDefaults, ...patch } })),

  addElement: (element) =>
    set((state) => ({
      past: [...state.past.slice(-39), snapshotOf(state)],
      future: [],
      elements: [...state.elements, element],
      selectedElementId: element.id,
      saveStatus: "unsaved",
    })),

  updateElement: (id, patch, recordHistory = true) =>
    set((state) => ({
      ...(recordHistory
        ? { past: [...state.past.slice(-39), snapshotOf(state)], future: [] }
        : {}),
      elements: state.elements.map((el) =>
        el.id === id ? ({ ...el, ...patch } as EditorElement) : el
      ),
      saveStatus: "unsaved",
    })),

  deleteElement: (id) =>
    set((state) => ({
      past: [...state.past.slice(-39), snapshotOf(state)],
      future: [],
      elements: state.elements.filter((el) => el.id !== id),
      selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
      saveStatus: "unsaved",
    })),

  upsertNativeReplacement: (item) =>
    set((state) => {
      const exists = state.nativeReplacements.some((r) => r.id === item.id);
      return {
        past: [...state.past.slice(-39), snapshotOf(state)],
        future: [],
        nativeReplacements: exists
          ? state.nativeReplacements.map((r) => (r.id === item.id ? item : r))
          : [...state.nativeReplacements, item],
        selectedNativeId: item.id,
        selectedElementId: null,
        saveStatus: "unsaved",
      };
    }),

  updateNativeReplacement: (id, patch, recordHistory = true) =>
    set((state) => ({
      ...(recordHistory
        ? { past: [...state.past.slice(-39), snapshotOf(state)], future: [] }
        : {}),
      nativeReplacements: state.nativeReplacements.map((r) =>
        r.id === id ? { ...r, ...patch, styleModified: true } : r
      ),
      saveStatus: "unsaved",
    })),

  removeNativeReplacement: (id) =>
    set((state) => ({
      past: [...state.past.slice(-39), snapshotOf(state)],
      future: [],
      nativeReplacements: state.nativeReplacements.filter((r) => r.id !== id),
      selectedNativeId: state.selectedNativeId === id ? null : state.selectedNativeId,
      saveStatus: "unsaved",
    })),

  setWatermark: (patch) =>
    set((state) => ({
      past: [...state.past.slice(-39), snapshotOf(state)],
      future: [],
      watermark: { ...state.watermark, ...patch },
      saveStatus: "unsaved",
    })),

  saveSignature: (sig) =>
    set((state) => {
      const next = [sig, ...state.savedSignatures].slice(0, 10);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return { savedSignatures: next };
    }),

  deleteSavedSignature: (id) =>
    set((state) => {
      const next = state.savedSignatures.filter((s) => s.id !== id);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { savedSignatures: next };
    }),

  loadSavedSignaturesFromStorage: () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(SIGNATURES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSignature[];
        if (Array.isArray(parsed)) {
          set({ savedSignatures: parsed });
        }
      }
    } catch {
      // ignore invalid JSON
    }
  },

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        past: state.past.slice(0, -1),
        future: [snapshotOf(state), ...state.future.slice(0, 39)],
        elements: previous.elements,
        nativeReplacements: previous.nativeReplacements,
        watermark: previous.watermark,
        selectedElementId: null,
        saveStatus: "unsaved",
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      if (!next) return state;
      return {
        past: [...state.past.slice(-39), snapshotOf(state)],
        future: state.future.slice(1),
        elements: next.elements,
        nativeReplacements: next.nativeReplacements,
        watermark: next.watermark,
        selectedElementId: null,
        saveStatus: "unsaved",
      };
    }),

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  resetEditorElements: () =>
    set({
      elements: [],
      nativeReplacements: [],
      watermark: DEFAULT_WATERMARK,
      selectedElementId: null,
      past: [],
      future: [],
      saveStatus: "saved",
    }),
}));
