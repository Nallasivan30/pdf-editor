export type EditorToolId =
  | "select"
  | "hand"
  | "add-text"
  | "edit-native-text"
  | "overlay-text"
  | "highlight"
  | "underline"
  | "strikethrough"
  | "note"
  | "pen"
  | "highlighter-pen"
  | "rect"
  | "circle"
  | "line"
  | "arrow"
  | "image"
  | "signature"
  | "redact"
  | "watermark";

export type ViewMode = "continuous" | "single";
export type SidebarTab = "thumbnails" | "outline" | "search" | "extract";

export type FontFamilyOption = "Helvetica" | "TimesRoman" | "Courier";
export type TextAlignOption = "left" | "center" | "right";

export interface NormalizedRect {
  /** Normalized 0..1 coordinates relative to page top-left */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point2D {
  /** Normalized 0..1 coordinates relative to page top-left */
  x: number;
  y: number;
}

export interface BasePageElement {
  id: string;
  pageNumber: number;
  opacity: number;
  locked?: boolean;
  createdAt: number;
}

export interface TextElement extends BasePageElement {
  kind: "text" | "overlay-text" | "ocr-text";
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontFamily: FontFamilyOption;
  fontSize: number; // in PDF points (1/72 in)
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  backgroundColor: string; // "transparent" or hex
  align: TextAlignOption;
  lineHeight: number;
  letterSpacing: number;
}

export interface NativeTextReplacement {
  id: string;
  pageNumber: number;
  originalText: string;
  newText: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName: string;
  fontSize: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  styleModified?: boolean;
  customSized?: boolean;
  /** True if the PDF content stream supports direct WinAnsi token replacement */
  nativeSupported: boolean;
  fallbackOverlayId?: string;
}

export interface ShapeElement extends BasePageElement {
  kind: "highlight" | "underline" | "strikethrough" | "rect" | "circle" | "line" | "arrow" | "redact";
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  /** Normalized end points for line/arrow */
  x2?: number;
  y2?: number;
}

export interface FreehandElement extends BasePageElement {
  kind: "pen" | "highlighter-pen";
  points: Point2D[];
  color: string;
  strokeWidth: number;
}

export interface ImageElement extends BasePageElement {
  kind: "image" | "signature";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  dataUrl: string; // base64 PNG/JPEG/WebP
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  aspectRatio: number;
}

export interface StickyNoteElement extends BasePageElement {
  kind: "note";
  x: number;
  y: number;
  author: string;
  comment: string;
  color: string;
  resolved?: boolean;
}

export type EditorElement =
  | TextElement
  | ShapeElement
  | FreehandElement
  | ImageElement
  | StickyNoteElement;

export interface WatermarkConfig {
  enabled: boolean;
  type: "text" | "image";
  text: string;
  imageDataUrl?: string;
  opacity: number;
  rotation: number;
  fontSize: number;
  color: string;
  position: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "tile";
  pageScope: "all" | "selected";
}

export interface PageStateItem {
  /** Unique client key for page ordering */
  uid: string;
  /** Original 1-based source PDF page index (null for blank page or imported doc page) */
  sourcePageNumber: number | null;
  /** Optional external source PDF identifier when pages were imported */
  externalDocKey?: string;
  /** Additional rotation in degrees (0, 90, 180, 270) */
  rotation: number;
  widthPt: number;
  heightPt: number;
  isBlank?: boolean;
}

export interface ExtractedTextItem {
  id: string;
  pageNumber: number;
  str: string;
  x: number; // normalized 0..1 from left
  y: number; // normalized 0..1 from top
  width: number;
  height: number;
  fontName: string;
  fontSizePt: number;
  dir: "ltr" | "rtl" | "ttb";
  nativeEditable: boolean;
  editabilityReason: string;
}

export interface ExtractedPageText {
  pageNumber: number;
  text: string;
  items: ExtractedTextItem[];
  hasTextLayer: boolean;
  likelyScanned: boolean;
  ocrConfidence?: number;
}

export interface FormFieldValue {
  name: string;
  type: "text" | "checkbox" | "radio" | "dropdown";
  value: string | boolean;
  options?: string[];
  pageNumber?: number;
}

export interface SearchMatch {
  id: string;
  pageNumber: number;
  snippet: string;
  matchIndexInPage: number;
  rects: NormalizedRect[];
}

export interface OutlineNode {
  title: string;
  pageNumber: number | null;
  items: OutlineNode[];
}

export interface SavedSignature {
  id: string;
  label: string;
  dataUrl: string;
  createdAt: number;
}
