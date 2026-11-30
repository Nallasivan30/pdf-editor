import { beforeEach, describe, expect, it } from "vitest";
import { useEditorStore } from "@/stores/editor-store";
import { useDocumentStore } from "@/stores/document-store";

describe("Zustand editor & document stores", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditorElements();
    useDocumentStore.getState().clearDocument();
  });

  it("supports undo and redo when adding and deleting elements", () => {
    const store = useEditorStore.getState();
    store.addElement({
      id: "t1",
      kind: "text",
      pageNumber: 1,
      x: 0.1,
      y: 0.1,
      width: 0.3,
      height: 0.1,
      text: "Hello FolioPDF",
      fontFamily: "Helvetica",
      fontSize: 14,
      bold: false,
      italic: false,
      underline: false,
      color: "#000000",
      backgroundColor: "transparent",
      align: "left",
      lineHeight: 1.35,
      letterSpacing: 0,
      opacity: 1,
      createdAt: Date.now(),
    });

    expect(useEditorStore.getState().elements).toHaveLength(1);
    expect(useEditorStore.getState().canUndo()).toBe(true);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().elements).toHaveLength(0);
    expect(useEditorStore.getState().canRedo()).toBe(true);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().elements).toHaveLength(1);
  });

  it("supports page reordering, rotation, duplication, blank insertion, and deletion", () => {
    const docStore = useDocumentStore.getState();
    docStore.loadDocument(
      {
        id: "doc_test",
        fileName: "sample.pdf",
        fileSize: 2048,
        pageCount: 2,
        isEncrypted: false,
        bytes: new Uint8Array([1, 2, 3]),
      },
      [
        { widthPt: 612, heightPt: 792 },
        { widthPt: 842, heightPt: 595 },
      ]
    );

    expect(useDocumentStore.getState().pages).toHaveLength(2);
    const firstUid = useDocumentStore.getState().pages[0]!.uid;

    useDocumentStore.getState().rotatePage(firstUid, 90);
    expect(useDocumentStore.getState().pages[0]!.rotation).toBe(90);

    useDocumentStore.getState().reorderPages(0, 1);
    expect(useDocumentStore.getState().pages[1]!.uid).toBe(firstUid);

    useDocumentStore.getState().duplicatePage(firstUid);
    expect(useDocumentStore.getState().pages).toHaveLength(3);

    useDocumentStore.getState().insertBlankPageAfter(0);
    expect(useDocumentStore.getState().pages).toHaveLength(4);
    expect(useDocumentStore.getState().pages[1]!.isBlank).toBe(true);

    useDocumentStore.getState().deletePage(firstUid);
    expect(useDocumentStore.getState().pages).toHaveLength(3);
  });
});
