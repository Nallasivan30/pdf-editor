"use client";

import * as React from "react";
import { PenTool, Type, Upload, Trash2, Check } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditorStore } from "@/stores/editor-store";
import { cn, uid } from "@/lib/utils";

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onSelectSignature: (dataUrl: string) => void;
}

const SIGNATURE_FONTS = [
  { name: "Classic Script", css: "'Brush Script MT', 'Segoe Script', cursive" },
  { name: "Formal Serif", css: "Georgia, 'Times New Roman', serif" },
  { name: "Clean Sans", css: "'Trebuchet MS', system-ui, sans-serif" },
];

export function SignatureModal({ open, onClose, onSelectSignature }: SignatureModalProps) {
  const [tab, setTab] = React.useState<"draw" | "type" | "upload">("draw");
  const [penColor, setPenColor] = React.useState("#0f172a");
  const [typedText, setTypedText] = React.useState("Alex Morgan");
  const [selectedFontIdx, setSelectedFontIdx] = React.useState(0);
  const [saveConsent, setSaveConsent] = React.useState(false);

  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const drawingRef = React.useRef(false);
  const hasDrawnRef = React.useRef(false);

  const savedSignatures = useEditorStore((s) => s.savedSignatures);
  const saveSignature = useEditorStore((s) => s.saveSignature);
  const deleteSavedSignature = useEditorStore((s) => s.deleteSavedSignature);
  const loadSavedSignatures = useEditorStore((s) => s.loadSavedSignaturesFromStorage);

  React.useEffect(() => {
    if (open) {
      loadSavedSignatures();
      hasDrawnRef.current = false;
    }
  }, [open, loadSavedSignatures]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    hasDrawnRef.current = true;
    const pos = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const pos = getPointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const emitSignature = (dataUrl: string, label: string) => {
    if (saveConsent) {
      saveSignature({
        id: uid("sig"),
        label,
        dataUrl,
        createdAt: Date.now(),
      });
    }
    onSelectSignature(dataUrl);
    onClose();
  };

  const handleApplyDraw = () => {
    if (!canvasRef.current || !hasDrawnRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    emitSignature(dataUrl, "Drawn signature");
  };

  const handleApplyTyped = () => {
    if (!typedText.trim()) return;
    const offscreen = document.createElement("canvas");
    offscreen.width = 520;
    offscreen.height = 160;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, offscreen.width, offscreen.height);
    const font = SIGNATURE_FONTS[selectedFontIdx] ?? SIGNATURE_FONTS[0]!;
    ctx.fillStyle = penColor;
    ctx.font = `italic 56px ${font.css}`;
    ctx.textBaseline = "middle";
    ctx.fillText(typedText.trim(), 24, 84);
    emitSignature(offscreen.toDataURL("image/png"), typedText.trim());
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        emitSignature(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create or Insert Signature"
      description="Draw, type, or upload a signature image to place onto your PDF."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex gap-1.5 rounded-xl bg-[var(--muted)] p-1">
          {[
            { id: "draw" as const, label: "Draw", icon: PenTool },
            { id: "type" as const, label: "Type", icon: Type },
            { id: "upload" as const, label: "Upload", icon: Upload },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer",
                tab === item.id
                  ? "bg-[var(--surface-elevated)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--muted-foreground)]">Ink color:</span>
          <div className="flex items-center gap-2">
            {["#0f172a", "#1d4ed8", "#b91c1c"].map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Select ink color ${c}`}
                onClick={() => setPenColor(c)}
                className={cn(
                  "h-5 w-5 rounded-full border-2 cursor-pointer",
                  penColor === c ? "border-[var(--primary)] scale-110" : "border-transparent"
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        {tab === "draw" && (
          <div className="space-y-3">
            <canvas
              ref={canvasRef}
              width={520}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full touch-none rounded-xl border border-[var(--border)] bg-white cursor-crosshair"
            />
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={clearCanvas}>
                Clear pad
              </Button>
              <Button size="sm" onClick={handleApplyDraw}>
                <Check className="h-3.5 w-3.5" />
                Insert Signature
              </Button>
            </div>
          </div>
        )}

        {tab === "type" && (
          <div className="space-y-3">
            <Input
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder="Type your full name"
              aria-label="Signature text"
            />
            <div className="grid gap-2 sm:grid-cols-3">
              {SIGNATURE_FONTS.map((font, idx) => (
                <button
                  key={font.name}
                  type="button"
                  onClick={() => setSelectedFontIdx(idx)}
                  className={cn(
                    "rounded-xl border p-3 text-center transition-colors cursor-pointer bg-white text-slate-900",
                    selectedFontIdx === idx
                      ? "border-[var(--primary)] ring-2 ring-[var(--primary)]/20"
                      : "border-[var(--border)]"
                  )}
                >
                  <div className="truncate text-xl italic" style={{ fontFamily: font.css, color: penColor }}>
                    {typedText || "Signature"}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-500">{font.name}</div>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={handleApplyTyped}>
                <Check className="h-3.5 w-3.5" />
                Insert Typed Signature
              </Button>
            </div>
          </div>
        )}

        {tab === "upload" && (
          <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center">
            <p className="text-xs text-[var(--muted-foreground)]">
              Upload a transparent PNG or JPEG signature image.
            </p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--primary-hover)]">
              <Upload className="h-3.5 w-3.5" />
              Choose Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleUploadImage}
              />
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={saveConsent}
            onChange={(e) => setSaveConsent(e.target.checked)}
            className="rounded border-[var(--border)]"
          />
          Save this signature in my browser for reuse (with your consent)
        </label>

        {savedSignatures.length > 0 && (
          <div className="border-t border-[var(--border)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--muted-foreground)]">
              Saved Signatures
            </p>
            <div className="grid grid-cols-2 gap-2">
              {savedSignatures.map((sig) => (
                <div
                  key={sig.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-white p-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSignature(sig.dataUrl);
                      onClose();
                    }}
                    className="flex-1 text-left cursor-pointer"
                  >
                    <img src={sig.dataUrl} alt={sig.label} className="h-8 object-contain" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedSignature(sig.id)}
                    aria-label="Delete saved signature"
                    className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
