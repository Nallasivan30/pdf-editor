export type PdfValidationCode =
  | "OK"
  | "EMPTY_FILE"
  | "INVALID_EXTENSION"
  | "INVALID_MIME"
  | "FILE_TOO_LARGE"
  | "INVALID_MAGIC_BYTES"
  | "CORRUPTED_STRUCTURE"
  | "ENCRYPTED_PASSWORD_REQUIRED";

export interface PdfValidationResult {
  valid: boolean;
  code: PdfValidationCode;
  message: string;
  pageCount?: number;
  isEncrypted?: boolean;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  // Allow up to 1024 leading bytes per PDF spec 1.7
  const limit = Math.min(bytes.byteLength - 5, 1024);
  for (let offset = 0; offset <= limit; offset++) {
    let matched = true;
    for (let i = 0; i < PDF_MAGIC.length; i++) {
      if (bytes[offset + i] !== PDF_MAGIC[i]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

export function validatePdfFileMeta(
  file: { name: string; type: string; size: number },
  maxUploadMb: number
): PdfValidationResult {
  if (file.size <= 0) {
    return { valid: false, code: "EMPTY_FILE", message: "The selected file is empty (0 bytes)." };
  }

  const maxBytes = maxUploadMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      code: "FILE_TOO_LARGE",
      message: `File exceeds the ${maxUploadMb} MB upload limit.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".pdf")) {
    return {
      valid: false,
      code: "INVALID_EXTENSION",
      message: "Only .pdf files are accepted in the PDF editor.",
    };
  }

  const allowedMimes = new Set([
    "application/pdf",
    "application/x-pdf",
    "application/acrobat",
    "applications/vnd.pdf",
    "text/pdf",
    "text/x-pdf",
    "",
  ]);
  if (file.type && !allowedMimes.has(file.type.toLowerCase())) {
    return {
      valid: false,
      code: "INVALID_MIME",
      message: `Unsupported MIME type "${file.type}". Please upload a valid PDF document.`,
    };
  }

  return { valid: true, code: "OK", message: "Metadata valid" };
}

export async function validatePdfBytes(
  bytes: Uint8Array,
  password?: string
): Promise<PdfValidationResult> {
  if (bytes.byteLength === 0) {
    return { valid: false, code: "EMPTY_FILE", message: "The PDF file contains no data." };
  }

  if (!hasPdfMagicBytes(bytes)) {
    return {
      valid: false,
      code: "INVALID_MAGIC_BYTES",
      message: "File header is missing the %PDF- signature. The file is not a valid PDF.",
    };
  }

  try {
    const { PDFDocument } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      ...(password ? { password } : {}),
    });
    const pageCount = doc.getPageCount();
    if (pageCount <= 0) {
      return {
        valid: false,
        code: "CORRUPTED_STRUCTURE",
        message: "The PDF contains zero readable pages.",
      };
    }
    return {
      valid: true,
      code: "OK",
      message: "Valid PDF document",
      pageCount,
      isEncrypted: doc.isEncrypted,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes("encrypted") || lower.includes("password")) {
      return {
        valid: false,
        code: "ENCRYPTED_PASSWORD_REQUIRED",
        message: "This PDF is password-protected. Unlock it via Security Tools or enter the password.",
        isEncrypted: true,
      };
    }
    return {
      valid: false,
      code: "CORRUPTED_STRUCTURE",
      message: `Unable to parse PDF structure: ${msg}`,
    };
  }
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}
