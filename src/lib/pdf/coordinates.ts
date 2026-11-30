import type { NormalizedRect, Point2D } from "@/types/editor";

/**
 * Coordinate Mapping Utilities
 *
 * Screen / Canvas space: origin at top-left (0, 0), +Y goes downward.
 * Normalized PDF space: 0..1 relative to page width and height, origin top-left.
 * PDF point space (pdf-lib): origin at bottom-left (0, 0), +Y goes upward, units in points (1/72 in).
 */

export function screenToNormalized(
  px: number,
  py: number,
  viewportWidthPx: number,
  viewportHeightPx: number
): Point2D {
  if (viewportWidthPx <= 0 || viewportHeightPx <= 0) return { x: 0, y: 0 };
  return {
    x: Math.min(1, Math.max(0, px / viewportWidthPx)),
    y: Math.min(1, Math.max(0, py / viewportHeightPx)),
  };
}

export function normalizedToScreen(
  nx: number,
  ny: number,
  viewportWidthPx: number,
  viewportHeightPx: number
): { x: number; y: number } {
  return {
    x: nx * viewportWidthPx,
    y: ny * viewportHeightPx,
  };
}

export function normalizedRectToScreen(
  rect: NormalizedRect,
  viewportWidthPx: number,
  viewportHeightPx: number
): { x: number; y: number; width: number; height: number } {
  return {
    x: rect.x * viewportWidthPx,
    y: rect.y * viewportHeightPx,
    width: rect.width * viewportWidthPx,
    height: rect.height * viewportHeightPx,
  };
}

/**
 * Converts a normalized top-left rectangle into PDF point coordinates (bottom-left origin).
 */
export function normalizedRectToPdfPoints(
  rect: NormalizedRect,
  pageWidthPt: number,
  pageHeightPt: number
): { x: number; y: number; width: number; height: number } {
  const width = rect.width * pageWidthPt;
  const height = rect.height * pageHeightPt;
  const x = rect.x * pageWidthPt;
  const y = pageHeightPt - (rect.y + rect.height) * pageHeightPt;
  return { x, y, width, height };
}

/**
 * Converts a normalized top-left point into PDF point coordinates (bottom-left origin).
 */
export function normalizedPointToPdfPoints(
  pt: Point2D,
  pageWidthPt: number,
  pageHeightPt: number
): { x: number; y: number } {
  return {
    x: pt.x * pageWidthPt,
    y: pageHeightPt - pt.y * pageHeightPt,
  };
}

/**
 * Converts PDF.js text transform [a, b, c, d, tx, ty] (bottom-left origin) into
 * normalized top-left coordinates (0..1) relative to page dimensions.
 */
export function pdfJsTransformToNormalizedRect(
  transform: number[],
  itemWidthPt: number,
  itemHeightPt: number,
  pageWidthPt: number,
  pageHeightPt: number
): NormalizedRect {
  const tx = transform[4] ?? 0;
  const ty = transform[5] ?? 0;
  const fontScale = Math.hypot(transform[0] ?? 0, transform[1] ?? 0) || Math.abs(transform[3] ?? 12);
  const heightPt = itemHeightPt > 0 ? itemHeightPt : fontScale;
  const x = Math.min(1, Math.max(0, tx / Math.max(1, pageWidthPt)));
  const topPt = pageHeightPt - ty - heightPt * 0.85;
  const y = Math.min(1, Math.max(0, topPt / Math.max(1, pageHeightPt)));
  const width = Math.min(1 - x, Math.max(0.005, itemWidthPt / Math.max(1, pageWidthPt)));
  const height = Math.min(1 - y, Math.max(0.01, heightPt / Math.max(1, pageHeightPt)));
  return { x, y, width, height };
}
