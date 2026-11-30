import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

// Use the legacy build so Firefox ESR, Safari, and older browsers receive full ES polyfills
// (e.g. Map.prototype.getOrInsertComputed, WeakMap.prototype.getOrInsertComputed, Promise.withResolvers)
const workerSrc = resolve("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");
const workerDest = resolve("public/pdf.worker.min.mjs");

if (existsSync(workerSrc)) {
  mkdirSync(dirname(workerDest), { recursive: true });
  copyFileSync(workerSrc, workerDest);
  console.log("Copied legacy pdf.worker.min.mjs to public/pdf.worker.min.mjs");
} else {
  console.warn("pdfjs-dist legacy worker not found at", workerSrc);
}

const fontsSrc = resolve("node_modules/pdfjs-dist/standard_fonts");
const fontsDest = resolve("public/pdfjs/standard_fonts");
if (existsSync(fontsSrc)) {
  mkdirSync(fontsDest, { recursive: true });
  cpSync(fontsSrc, fontsDest, { recursive: true });
}

const cmapsSrc = resolve("node_modules/pdfjs-dist/cmaps");
const cmapsDest = resolve("public/pdfjs/cmaps");
if (existsSync(cmapsSrc)) {
  mkdirSync(cmapsDest, { recursive: true });
  cpSync(cmapsSrc, cmapsDest, { recursive: true });
}
