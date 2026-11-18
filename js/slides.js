/**
 * WPC — the requester's attachments shown as slides while presenting.
 * PDF pages are drawn one at a time with pdf.js (js/vendor, loaded only when a PDF slide is shown),
 * so a department's presentation saved as PDF steps through like PowerPoint. Images fill the slide.
 * The pdf.js worker runs on the main thread (its script is loaded first), which avoids worker
 * restrictions on hosted pages.
 */
import { fileUrl } from "./store.js";

const pages = {};          // attachment id -> number of pages, once known
const docs = new Map();    // url -> Promise<PDFDocumentProxy>
let libPromise = null;

const script = src => new Promise((resolve, reject) => {
  const s = document.createElement("script"); s.src = src; s.async = true;
  s.onload = resolve; s.onerror = () => reject(new Error("The slide viewer could not load"));
  document.head.appendChild(s);
});
function loadPdfJs() {
  if (window.pdfjsLib && window.pdfjsWorker) return Promise.resolve(window.pdfjsLib);
  if (!libPromise) libPromise = script("js/vendor/pdf.worker.min.js").then(() => script("js/vendor/pdf.min.js")).then(() => {
    if (!window.pdfjsLib) throw new Error("The slide viewer could not load");
    return window.pdfjsLib;
  });
  libPromise.catch(() => { libPromise = null; });
  return libPromise;
}

/** "pdf", "image" or "other", from the stored type or the file name. */
export function slideKind(a) {
  const t = String(a.type || a.contentType || "").toLowerCase(), n = String(a.name || "").toLowerCase();
  if (t === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (t.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/.test(n)) return "image";
  return "other";
}
export const requestDocs = it => (it?.attachments || []).filter(a => (a.kind || "request") === "request");
export const pageCount = a => (slideKind(a) === "pdf" ? pages[a.id] || 0 : 1);

function openDoc(url) {
  if (!docs.has(url)) {
    const p = loadPdfJs().then(lib => lib.getDocument({ url, isEvalSupported: false }).promise);
    p.catch(() => docs.delete(url));
    docs.set(url, p);
  }
  return docs.get(url);
}

/**
 * Draw page `n` of attachment `a` into the stage element. Calls onPages(count) when the page count is known.
 * Returns the page actually drawn (clamped), or 0 on failure.
 */
export async function drawPdfPage(stage, a, n, onPages) {
  const url = fileUrl(a.id);
  try {
    const pdf = await openDoc(url);
    pages[a.id] = pdf.numPages;
    onPages?.(pdf.numPages);
    const no = Math.max(1, Math.min(pdf.numPages, n));
    const page = await pdf.getPage(no);
    if (!stage.isConnected) return 0;
    const box = stage.getBoundingClientRect();
    const base = page.getViewport({ scale: 1 });
    const scale = Math.max(0.1, Math.min((box.width - 8) / base.width, (box.height - 8) / base.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const vp = page.getViewport({ scale: scale * dpr });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    canvas.style.width = `${Math.floor(vp.width / dpr)}px`; canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${a.name}, page ${no} of ${pdf.numPages}`);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    if (!stage.isConnected) return 0;
    stage.replaceChildren(canvas);
    stage.dataset.state = "ready";
    // warm the next page so stepping feels instant
    if (no < pdf.numPages) pdf.getPage(no + 1).catch(() => {});
    return no;
  } catch (e) {
    console.warn(e);
    if (stage.isConnected) { stage.dataset.state = "error"; stage.innerHTML = `<div class="pr-stage-msg"><b>This file could not be shown here.</b><a class="btn" href="${url}" target="_blank" rel="noopener">Open the file</a></div>`; }
    return 0;
  }
}
