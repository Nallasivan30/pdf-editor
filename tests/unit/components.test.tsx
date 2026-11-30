import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BottomNav } from "@/components/editor/bottom-nav";
import { useDocumentStore } from "@/stores/document-store";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/editor",
}));

describe("Editor UI components", () => {
  it("renders BottomNav and navigates between pages", () => {
    useDocumentStore.getState().loadDocument(
      {
        id: "doc_ui",
        fileName: "ui.pdf",
        fileSize: 1000,
        pageCount: 3,
        isEncrypted: false,
        bytes: new Uint8Array([1]),
      },
      [
        { widthPt: 612, heightPt: 792 },
        { widthPt: 612, heightPt: 792 },
        { widthPt: 612, heightPt: 792 },
      ]
    );

    render(<BottomNav />);
    expect(screen.getByText("/ 3")).toBeInTheDocument();

    const nextBtn = screen.getByRole("button", { name: /next page/i });
    fireEvent.click(nextBtn);
    expect(useDocumentStore.getState().currentPage).toBe(2);

    const prevBtn = screen.getByRole("button", { name: /previous page/i });
    fireEvent.click(prevBtn);
    expect(useDocumentStore.getState().currentPage).toBe(1);
  });
});
