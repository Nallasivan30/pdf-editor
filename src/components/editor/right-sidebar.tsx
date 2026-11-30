"use client";

import * as React from "react";
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  RotateCw,
  CopyPlus,
  FilePlus,
  FormInput,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useEditorStore } from "@/stores/editor-store";
import { useDocumentStore } from "@/stores/document-store";
import type { FontFamilyOption, ImageElement, ShapeElement, StickyNoteElement, TextElement } from "@/types/editor";
import { cn } from "@/lib/utils";

export function RightSidebar() {
  const selectedElementId = useEditorStore((s) => s.selectedElementId);
  const selectedNativeId = useEditorStore((s) => s.selectedNativeId);
  const elements = useEditorStore((s) => s.elements);
  const nativeReplacements = useEditorStore((s) => s.nativeReplacements);
  const updateElement = useEditorStore((s) => s.updateElement);
  const deleteElement = useEditorStore((s) => s.deleteElement);
  const updateNativeReplacement = useEditorStore((s) => s.updateNativeReplacement);
  const removeNativeReplacement = useEditorStore((s) => s.removeNativeReplacement);
  const toolDefaults = useEditorStore((s) => s.toolDefaults);
  const updateToolDefaults = useEditorStore((s) => s.updateToolDefaults);

  const pages = useDocumentStore((s) => s.pages);
  const currentPage = useDocumentStore((s) => s.currentPage);
  const rotatePage = useDocumentStore((s) => s.rotatePage);
  const duplicatePage = useDocumentStore((s) => s.duplicatePage);
  const insertBlankPageAfter = useDocumentStore((s) => s.insertBlankPageAfter);
  const formFields = useDocumentStore((s) => s.formFields);
  const updateFormField = useDocumentStore((s) => s.updateFormField);

  const selectedElement = elements.find((el) => el.id === selectedElementId) ?? null;
  const selectedNative = nativeReplacements.find((r) => r.id === selectedNativeId) ?? null;
  const currentPageMeta = pages[currentPage - 1];
  const formEntries = Object.values(formFields);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs">
      <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-2.5">
        <span className="font-semibold">Properties</span>
        {selectedElement ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => deleteElement(selectedElement.id)}
            className="text-red-500 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        ) : selectedNative ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => removeNativeReplacement(selectedNative.id)}
            className="text-red-500 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Revert
          </Button>
        ) : null}
      </div>

      {/* Mode A edited text properties */}
      {selectedNative ? (
        <div className="space-y-3">
          <Badge variant="accent">Edited Text Properties</Badge>
          <div>
            <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Content</label>
            <Textarea
              value={selectedNative.newText}
              onChange={(e) => {
                const text = e.target.value;
                const lines = Math.max(1, text.split(/\r?\n/).length);
                const pageH = currentPageMeta?.heightPt || 792;
                updateNativeReplacement(selectedNative.id, {
                  newText: text,
                  ...(!selectedNative.customSized
                    ? { height: Math.max(0.008, (selectedNative.fontSize * 1.18 * lines) / pageH) }
                    : {}),
                });
              }}
              className="min-h-[76px] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Font Family</label>
              <Select
                value={
                  selectedNative.fontName.toLowerCase().includes("times")
                    ? "TimesRoman"
                    : selectedNative.fontName.toLowerCase().includes("courier")
                      ? "Courier"
                      : "Helvetica"
                }
                onChange={(e) => updateNativeReplacement(selectedNative.id, { fontName: e.target.value })}
                className="h-8 text-xs"
              >
                <option value="Helvetica">Helvetica</option>
                <option value="TimesRoman">Times Roman</option>
                <option value="Courier">Courier</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
                Size (pt)
              </label>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => {
                    const nextSize = Math.max(6, Math.round((selectedNative.fontSize - 1) * 10) / 10);
                    const lines = Math.max(1, selectedNative.newText.split(/\r?\n/).length);
                    const pageH = currentPageMeta?.heightPt || 792;
                    updateNativeReplacement(selectedNative.id, {
                      fontSize: nextSize,
                      ...(!selectedNative.customSized
                        ? { height: Math.max(0.008, (nextSize * 1.18 * lines) / pageH) }
                        : {}),
                    });
                  }}
                  aria-label="Decrease font size"
                >
                  -
                </Button>
                <Input
                  type="number"
                  min={6}
                  max={72}
                  step={0.5}
                  value={selectedNative.fontSize}
                  onChange={(e) => {
                    const nextSize = Math.max(6, Math.min(72, Number(e.target.value) || 12));
                    const lines = Math.max(1, selectedNative.newText.split(/\r?\n/).length);
                    const pageH = currentPageMeta?.heightPt || 792;
                    updateNativeReplacement(selectedNative.id, {
                      fontSize: nextSize,
                      ...(!selectedNative.customSized
                        ? { height: Math.max(0.008, (nextSize * 1.18 * lines) / pageH) }
                        : {}),
                    });
                  }}
                  className="h-8 text-center text-xs"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => {
                    const nextSize = Math.min(72, Math.round((selectedNative.fontSize + 1) * 10) / 10);
                    const lines = Math.max(1, selectedNative.newText.split(/\r?\n/).length);
                    const pageH = currentPageMeta?.heightPt || 792;
                    updateNativeReplacement(selectedNative.id, {
                      fontSize: nextSize,
                      ...(!selectedNative.customSized
                        ? { height: Math.max(0.008, (nextSize * 1.18 * lines) / pageH) }
                        : {}),
                    });
                  }}
                  aria-label="Increase font size"
                >
                  +
                </Button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
              Quick Size Slider ({selectedNative.fontSize} pt)
            </label>
            <input
              type="range"
              min={6}
              max={48}
              step={0.5}
              value={selectedNative.fontSize}
              onChange={(e) => {
                const nextSize = Number(e.target.value);
                const lines = Math.max(1, selectedNative.newText.split(/\r?\n/).length);
                const pageH = currentPageMeta?.heightPt || 792;
                updateNativeReplacement(selectedNative.id, {
                  fontSize: nextSize,
                  ...(!selectedNative.customSized
                    ? { height: Math.max(0.008, (nextSize * 1.18 * lines) / pageH) }
                    : {}),
                });
              }}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Width (%)</label>
              <Input
                type="number"
                min={2}
                max={96}
                value={Math.round(selectedNative.width * 100)}
                onChange={(e) =>
                  updateNativeReplacement(selectedNative.id, {
                    width: Math.max(0.02, Math.min(0.96, (Number(e.target.value) || 10) / 100)),
                    customSized: true,
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Height (%)</label>
              <Input
                type="number"
                min={1}
                max={96}
                value={Math.max(1, Math.round(selectedNative.height * 100))}
                onChange={(e) =>
                  updateNativeReplacement(selectedNative.id, {
                    height: Math.max(0.008, Math.min(0.96, (Number(e.target.value) || 2) / 100)),
                    customSized: true,
                  })
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant={selectedNative.bold ? "primary" : "outline"}
              onClick={() =>
                updateNativeReplacement(selectedNative.id, { bold: !selectedNative.bold })
              }
              aria-label="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant={selectedNative.italic ? "primary" : "outline"}
              onClick={() =>
                updateNativeReplacement(selectedNative.id, { italic: !selectedNative.italic })
              }
              aria-label="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <input
              type="color"
              value={selectedNative.color || "#0f172a"}
              onChange={(e) => updateNativeReplacement(selectedNative.id, { color: e.target.value })}
              aria-label="Text color"
              className="h-8 flex-1 cursor-pointer rounded border border-[var(--border)] p-0.5"
            />
          </div>
        </div>
      ) : selectedElement &&
      (selectedElement.kind === "text" ||
        selectedElement.kind === "overlay-text" ||
        selectedElement.kind === "ocr-text") ? (
        <TextPropertiesForm
          element={selectedElement}
          onChange={(patch) => updateElement(selectedElement.id, patch)}
        />
      ) : selectedElement &&
        (selectedElement.kind === "image" || selectedElement.kind === "signature") ? (
        <ImagePropertiesForm
          element={selectedElement}
          onChange={(patch) => updateElement(selectedElement.id, patch)}
        />
      ) : selectedElement && selectedElement.kind === "note" ? (
        <NotePropertiesForm
          element={selectedElement}
          onChange={(patch) => updateElement(selectedElement.id, patch)}
        />
      ) : selectedElement &&
        "strokeColor" in selectedElement ? (
        <ShapePropertiesForm
          element={selectedElement as ShapeElement}
          onChange={(patch) => updateElement(selectedElement.id, patch)}
        />
      ) : (
        <div className="space-y-4">
          {/* Default tool styling */}
          <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
            <p className="font-semibold">Default Text & Ink Settings</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
                  Font
                </label>
                <Select
                  value={toolDefaults.fontFamily}
                  onChange={(e) =>
                    updateToolDefaults({ fontFamily: e.target.value as FontFamilyOption })
                  }
                  className="h-8 text-xs"
                >
                  <option value="Helvetica">Helvetica</option>
                  <option value="TimesRoman">Times Roman</option>
                  <option value="Courier">Courier</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
                  Size (pt)
                </label>
                <Input
                  type="number"
                  min={6}
                  max={72}
                  value={toolDefaults.fontSize}
                  onChange={(e) =>
                    updateToolDefaults({ fontSize: Number(e.target.value) || 14 })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
                  Text Color
                </label>
                <input
                  type="color"
                  value={toolDefaults.color}
                  onChange={(e) => updateToolDefaults({ color: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-md border border-[var(--border)] bg-transparent p-0.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
                  Stroke / Pen
                </label>
                <input
                  type="color"
                  value={toolDefaults.strokeColor}
                  onChange={(e) => updateToolDefaults({ strokeColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-md border border-[var(--border)] bg-transparent p-0.5"
                />
              </div>
            </div>
          </div>

          {/* Page Properties */}
          {currentPageMeta && (
            <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Page {currentPage} Properties</p>
                <Badge variant="default">
                  {Math.round(currentPageMeta.widthPt)}×{Math.round(currentPageMeta.heightPt)} pt
                </Badge>
              </div>
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Rotation: {currentPageMeta.rotation}°
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => rotatePage(currentPageMeta.uid, 90)}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  90°
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => duplicatePage(currentPageMeta.uid)}
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  Dup
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    insertBlankPageAfter(
                      currentPage - 1,
                      currentPageMeta.widthPt,
                      currentPageMeta.heightPt
                    )
                  }
                >
                  <FilePlus className="h-3.5 w-3.5" />
                  Blank
                </Button>
              </div>
            </div>
          )}

          {/* AcroForm Fields */}
          {formEntries.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
              <div className="flex items-center gap-1.5 font-semibold">
                <FormInput className="h-3.5 w-3.5 text-[var(--primary)]" />
                PDF Form Fields ({formEntries.length})
              </div>
              <div className="space-y-2.5">
                {formEntries.map((field) => (
                  <div key={field.name} className="space-y-1">
                    <label className="block truncate text-[11px] font-medium text-[var(--muted-foreground)]">
                      {field.name}
                    </label>
                    {field.type === "checkbox" ? (
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={Boolean(field.value)}
                          onChange={(e) => updateFormField(field.name, e.target.checked)}
                        />
                        Checked
                      </label>
                    ) : field.options && field.options.length > 0 ? (
                      <Select
                        value={String(field.value)}
                        onChange={(e) => updateFormField(field.name, e.target.value)}
                        className="h-8 text-xs"
                      >
                        <option value="">Select option…</option>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <Input
                        value={String(field.value)}
                        onChange={(e) => updateFormField(field.name, e.target.value)}
                        className="h-8 text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

function TextPropertiesForm({
  element,
  onChange,
}: {
  element: TextElement;
  onChange: (patch: Partial<TextElement>) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Badge variant={element.kind === "overlay-text" ? "warning" : "accent"}>
          {element.kind === "overlay-text"
            ? "Overlay Edit (Mode B)"
            : element.kind === "ocr-text"
              ? "OCR Layer (Mode C)"
              : "Added Text Box"}
        </Badge>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Content</label>
        <Textarea
          value={element.text}
          onChange={(e) => onChange({ text: e.target.value })}
          className="min-h-[76px] text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Font Family</label>
          <Select
            value={element.fontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value as FontFamilyOption })}
            className="h-8 text-xs"
          >
            <option value="Helvetica">Helvetica</option>
            <option value="TimesRoman">Times Roman</option>
            <option value="Courier">Courier</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Size (pt)</label>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="outline"
              onClick={() => onChange({ fontSize: Math.max(6, element.fontSize - 1) })}
              aria-label="Decrease font size"
            >
              -
            </Button>
            <Input
              type="number"
              min={6}
              max={96}
              value={element.fontSize}
              onChange={(e) => onChange({ fontSize: Number(e.target.value) || 12 })}
              className="h-8 text-center text-xs"
            />
            <Button
              size="icon"
              variant="outline"
              onClick={() => onChange({ fontSize: Math.min(96, element.fontSize + 1) })}
              aria-label="Increase font size"
            >
              +
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Width (%)</label>
          <Input
            type="number"
            min={3}
            max={96}
            value={Math.round(element.width * 100)}
            onChange={(e) =>
              onChange({ width: Math.max(0.03, Math.min(0.96, (Number(e.target.value) || 20) / 100)) })
            }
            className="h-8 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Height (%)</label>
          <Input
            type="number"
            min={2}
            max={96}
            value={Math.max(2, Math.round(element.height * 100))}
            onChange={(e) =>
              onChange({ height: Math.max(0.02, Math.min(0.96, (Number(e.target.value) || 8) / 100)) })
            }
            className="h-8 text-xs"
          />
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          size="icon"
          variant={element.bold ? "primary" : "outline"}
          onClick={() => onChange({ bold: !element.bold })}
          aria-label="Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon"
          variant={element.italic ? "primary" : "outline"}
          onClick={() => onChange({ italic: !element.italic })}
          aria-label="Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon"
          variant={element.underline ? "primary" : "outline"}
          onClick={() => onChange({ underline: !element.underline })}
          aria-label="Underline"
        >
          <Underline className="h-3.5 w-3.5" />
        </Button>
        <div className="mx-1 h-5 w-px bg-[var(--border)]" />
        {(["left", "center", "right"] as const).map((al) => {
          const Icon = al === "left" ? AlignLeft : al === "center" ? AlignCenter : AlignRight;
          return (
            <Button
              key={al}
              size="icon"
              variant={element.align === al ? "primary" : "outline"}
              onClick={() => onChange({ align: al })}
              aria-label={`Align ${al}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </Button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Text Color</label>
          <input
            type="color"
            value={element.color}
            onChange={(e) => onChange({ color: e.target.value })}
            className="h-8 w-full cursor-pointer rounded border border-[var(--border)] p-0.5"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Background</label>
          <div className="flex gap-1">
            <input
              type="color"
              value={element.backgroundColor === "transparent" ? "#ffffff" : element.backgroundColor}
              onChange={(e) => onChange({ backgroundColor: e.target.value })}
              className="h-8 flex-1 cursor-pointer rounded border border-[var(--border)] p-0.5"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => onChange({ backgroundColor: "transparent" })}
              className={cn(element.backgroundColor === "transparent" && "border-[var(--primary)]")}
            >
              None
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
            Line Spacing ({element.lineHeight})
          </label>
          <Input
            type="number"
            step={0.1}
            min={0.9}
            max={3}
            value={element.lineHeight}
            onChange={(e) => onChange({ lineHeight: Number(e.target.value) || 1.35 })}
            className="h-8 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
            Letter Spacing ({element.letterSpacing}px)
          </label>
          <Input
            type="number"
            step={0.5}
            min={-2}
            max={12}
            value={element.letterSpacing}
            onChange={(e) => onChange({ letterSpacing: Number(e.target.value) || 0 })}
            className="h-8 text-xs"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
          Opacity ({Math.round(element.opacity * 100)}%)
        </label>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={element.opacity}
          onChange={(e) => onChange({ opacity: Number(e.target.value) })}
          className="w-full"
        />
      </div>
    </div>
  );
}

function ImagePropertiesForm({
  element,
  onChange,
}: {
  element: ImageElement;
  onChange: (patch: Partial<ImageElement>) => void;
}) {
  return (
    <div className="space-y-3">
      <Badge variant="accent">
        {element.kind === "signature" ? "Signature Image" : "Embedded Image"}
      </Badge>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
          Rotation ({element.rotation}°)
        </label>
        <input
          type="range"
          min={-180}
          max={180}
          step={5}
          value={element.rotation}
          onChange={(e) => onChange({ rotation: Number(e.target.value) })}
          className="w-full"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
          Opacity ({Math.round(element.opacity * 100)}%)
        </label>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={element.opacity}
          onChange={(e) => onChange({ opacity: Number(e.target.value) })}
          className="w-full"
        />
      </div>
    </div>
  );
}

function NotePropertiesForm({
  element,
  onChange,
}: {
  element: StickyNoteElement;
  onChange: (patch: Partial<StickyNoteElement>) => void;
}) {
  return (
    <div className="space-y-3">
      <Badge variant="warning">Sticky Note</Badge>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Author</label>
        <Input
          value={element.author}
          onChange={(e) => onChange({ author: e.target.value })}
          className="h-8 text-xs"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Comment</label>
        <Textarea
          value={element.comment}
          onChange={(e) => onChange({ comment: e.target.value })}
          className="min-h-[90px] text-xs"
        />
      </div>
    </div>
  );
}

function ShapePropertiesForm({
  element,
  onChange,
}: {
  element: ShapeElement;
  onChange: (patch: Partial<ShapeElement>) => void;
}) {
  return (
    <div className="space-y-3">
      <Badge variant={element.kind === "redact" ? "destructive" : "accent"}>
        {element.kind === "redact" ? "Redaction Zone (use Redact Tool for permanent removal)" : element.kind}
      </Badge>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Stroke</label>
          <input
            type="color"
            value={element.strokeColor}
            onChange={(e) => onChange({ strokeColor: e.target.value })}
            className="h-8 w-full cursor-pointer rounded border border-[var(--border)] p-0.5"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Fill</label>
          <input
            type="color"
            value={element.fillColor === "transparent" ? "#fde047" : element.fillColor}
            onChange={(e) => onChange({ fillColor: e.target.value })}
            className="h-8 w-full cursor-pointer rounded border border-[var(--border)] p-0.5"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
          Stroke Width ({element.strokeWidth}px)
        </label>
        <input
          type="range"
          min={1}
          max={12}
          value={element.strokeWidth}
          onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
          className="w-full"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">
          Opacity ({Math.round(element.opacity * 100)}%)
        </label>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={element.opacity}
          onChange={(e) => onChange({ opacity: Number(e.target.value) })}
          className="w-full"
        />
      </div>
    </div>
  );
}
