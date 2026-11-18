/**
 * WPC — presenting requests to the committee.
 * presentHTML: a full-screen, one-item-per-screen view the requester can talk through.
 * buildPdf: the same content as a PDF "meeting pack" (cover + one page per item), or one request sheet.
 * jsPDF (js/vendor) is loaded only when a PDF is asked for.
 */
import { esc, icon, fmtDate } from "./ui.js";
import { itemStage } from "./domain.js";
import { fileUrl } from "./store.js";
import { slideKind, requestDocs, pageCount } from "./slides.js";

const fmtOMR = n => (n == null || n === "" ? "" : `OMR ${Number(n).toLocaleString("en-GB")}`);
const gradeTxt = g => (!g ? "" : /^grade\b/i.test(g) ? g : `Grade ${g}`);
const earlier = (ctx, m, it) => Object.values(ctx.d.meetings)
  .filter(x => x.id !== m?.id && x.agenda.includes(it.id) && (!m || (x.date || "") < (m.date || "")))
  .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
  .map(x => ({ m: x, mn: ctx.d.minutes[`${x.id}__${it.id}`] || {} }))
  .filter(x => x.mn.decision || x.mn.outcome);

function tiles(it) {
  const t = [
    ["Positions requested", it.hcRequested != null && it.hcRequested !== "" ? String(it.hcRequested) : ""],
    ["Grade", gradeTxt(it.grade)],
    ["Budget", it.budgeted || ""],
    ["Effective date", it.effectiveDate ? fmtDate(it.effectiveDate) : ""],
  ].filter(([, v]) => v);
  return t;
}

const TONE = { Approved: "ok", Rejected: "bad", "Re-evaluation": "warn", "On hold": "warn" };
const longDate = iso => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "");

/** i = -1 is the cover (the agenda); 0..n-1 are the items. d >= 0 shows the item's attachment d as slides, at page p. */
export function presentHTML(ctx, m, i, d = -1, p = 1) {
  const agenda = m.agenda.map(id => ctx.d.items[id]).filter(Boolean);
  const it = agenda[i];
  const cover = i < 0 || !it;
  const att = !cover && d >= 0 ? requestDocs(it)[d] : null;
  const hc = agenda.reduce((n, x) => n + (Number(x.hcRequested) || 0), 0);
  let slide;
  if (att) {
    const kind = slideKind(att), url = fileUrl(att.id), n = pageCount(att);
    const all = requestDocs(it);
    slide = `<main class="pr-slide pr-docslide" tabindex="-1">
      <div class="pr-dochead"><span class="pr-num">${i + 1}</span><span class="ref">${esc(it.ref)}</span><b class="pr-docname">${esc(att.name)}</b>
        ${all.length > 1 ? `<span class="pr-doctabs">${all.map((x, k) => `<button type="button" class="${k === d ? "on" : ""}" data-action="present.doc" data-d="${k}" aria-label="${esc(x.name)}">${k + 1}</button>`).join("")}</span>` : ""}
        <span class="pr-page" id="pr-page">${kind === "pdf" ? (n ? `${p} / ${n}` : "") : ""}</span>
        <a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${icon("download")}<span>Open file</span></a></div>
      <div class="pr-stage" id="pr-stage" data-kind="${kind}" data-state="loading">${kind === "image" ? `<img src="${esc(url)}" alt="${esc(att.name)}">` : kind === "pdf" ? `<span class="spinner" aria-hidden="true"></span>` : `<div class="pr-stage-msg"><b>${esc(att.name)}</b><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">Open the file</a></div>`}</div>
    </main>`;
  } else if (cover) {
    slide = `<main class="pr-slide pr-cover" tabindex="-1">
      <div class="pr-cover-h"><span class="eyebrow">Workforce Planning Committee · ${esc(m.ref)}</span>
        <h1 class="pr-title">${esc(m.title)}</h1>
        <p class="pr-sub">${esc(longDate(m.date))}${m.time ? ` · ${esc(m.time)}` : ""}${m.location ? ` · ${esc(m.location)}` : ""}</p>
        <div class="pr-tiles"><div class="pr-tile"><span>Items for decision</span><b>${agenda.length}</b></div>${hc ? `<div class="pr-tile"><span>Positions requested</span><b>${hc}</b></div>` : ""}</div></div>
      <section class="pr-body"><h2>Agenda</h2><ol class="pr-agenda">${agenda.map((x, k) => { const o = (ctx.d.minutes[`${m.id}__${x.id}`] || {}).outcome; return `<li><button type="button" data-action="present.go" data-i="${k}"><span class="pa-n">${k + 1}</span><span class="pa-t"><b>${esc(x.title)}</b><span>${esc(x.dept)} · ${esc(x.category)}${x.hcRequested ? ` · ${esc(x.hcRequested)} position${Number(x.hcRequested) === 1 ? "" : "s"}` : ""}</span></span>${o ? `<span class="badge ${TONE[o] || "neutral"}">${esc(o)}</span>` : icon("chevron")}</button></li>`; }).join("")}</ol></section>
    </main>`;
  } else {
    const prev = earlier(ctx, m, it);
    const docs = requestDocs(it);
    const mn = ctx.d.minutes[`${m.id}__${it.id}`] || {};
    const openActs = Object.values(ctx.d.actions).filter(a => a.itemId === it.id && a.meetingId !== m.id && (a.status === "OPEN" || a.status === "IN_PROGRESS"));
    slide = `<main class="pr-slide" tabindex="-1">
      <div class="pr-cols">
        <div class="pr-main">
          <div class="pr-kicker"><span class="pr-num">${i + 1}</span><span class="ref">${esc(it.ref)}</span><span class="badge">${esc(itemStage(it, ctx.d))}</span></div>
          <h1 class="pr-title">${esc(it.title)}</h1>
          <p class="pr-sub">${esc(it.dept)} · ${esc(it.category)}${it.sub ? ` · ${esc(it.sub)}` : ""}</p>
          <section class="pr-body"><h2>Request and justification</h2><p class="pre">${esc(it.request || "—")}</p></section>
          ${docs.length ? `<section class="pr-body"><h2>Presentation and documents</h2><div class="pr-docs">${docs.map((a, k) => `<button type="button" class="btn ${k ? "" : "primary"}" data-action="present.doc" data-d="${k}">${icon("present")}${esc(a.name)}</button>`).join("")}</div></section>` : ""}
          ${prev.length ? `<section class="pr-body"><h2>Earlier decisions</h2><ul class="pr-prev">${prev.map(x => `<li><div><b>${fmtDate(x.m.date)}</b>${x.mn.outcome ? ` <span class="badge ${TONE[x.mn.outcome] || "neutral"}">${esc(x.mn.outcome)}</span>` : ""}</div><span>${esc(x.mn.decision || "")}</span></li>`).join("")}</ul></section>` : ""}
          ${openActs.length ? `<section class="pr-body"><h2>Open follow-up</h2><ul class="pr-prev">${openActs.map(a => `<li><div><b>${esc(a.text)}</b></div><span>${esc(a.owner)} · due ${fmtDate(a.due)}</span></li>`).join("")}</ul></section>` : ""}
        </div>
        <aside class="pr-side" aria-label="Key facts">
          <dl class="pr-facts">${[["Presented by", it.owner || "The department"], ...tiles(it)].map(([l, v], k) => `<div class="${k === 1 && it.hcRequested ? "big" : ""}"><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
          <div class="pr-decision ${mn.outcome ? "set" : ""}"><span>Committee decision</span>${mn.outcome ? `<b><span class="badge ${TONE[mn.outcome] || "neutral"}">${esc(mn.outcome)}</span>${mn.hcApproved != null && mn.hcApproved !== "" ? ` ${esc(mn.hcApproved)} approved` : ""}</b>${mn.decision ? `<p>${esc(mn.decision)}</p>` : ""}` : `<b>To be decided</b>`}</div>
        </aside>
      </div>
    </main>`;
  }
  return `<div class="present" role="dialog" aria-modal="true" aria-label="Presenting ${esc(cover ? m.title : it.ref)}">
    <header class="pr-bar">
      <div class="pr-meta"><span class="brand-mark" aria-hidden="true">WPC</span><span>${esc(m.title)} · ${fmtDate(m.date)}</span></div>
      <div class="pr-tools">
        <span class="pr-count">${cover ? "Agenda" : `Item ${i + 1} of ${agenda.length}`}</span>
        ${att ? `<button class="btn" data-action="present.doc" data-d="-1">${icon("items")}<span>Item</span></button>` : ""}
        ${cover ? "" : `<button class="btn" data-action="present.go" data-i="-1">${icon("items")}<span>Agenda</span></button>`}
        ${ctx.s.downloads ? `<button class="btn" data-action="pdf.pack" data-id="${esc(m.id)}">${icon("download")}<span>Meeting pack (PDF)</span></button>` : ""}
        <button class="btn ghost icon-only" data-action="present.close" aria-label="Close presentation">${icon("close")}</button>
      </div>
    </header>
    ${slide}
    <footer class="pr-foot">
      <button class="btn" data-action="present.step" data-dir="-1" ${i < 0 ? "disabled" : ""}>${icon("back")}<span>${i === 0 && !att ? "Agenda" : "Previous"}</span></button>
      <div class="pr-dots" aria-hidden="true"><span class="${cover ? "on" : ""}"></span>${agenda.map((_, k) => `<span class="${k === i ? "on" : ""}"></span>`).join("")}</div>
      <button class="btn primary" data-action="present.step" data-dir="1" id="pr-next"><span>${cover ? "Start" : "Next"}</span>${icon("next")}</button>
    </footer>
  </div>`;
}

/* ---------- PDF ---------- */
let jsPdfPromise = null;
function loadJsPdf() {
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  if (!jsPdfPromise) jsPdfPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    // Shipped with the app, so PDFs work on networks that block outside script hosts.
    s.src = "js/vendor/jspdf.umd.min.js";
    s.onload = () => (window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : reject(new Error("PDF library did not load")));
    s.onerror = () => { jsPdfPromise = null; reject(new Error("PDF library could not be loaded")); };
    document.head.appendChild(s);
  });
  return jsPdfPromise;
}

/* Colours follow the app's approved light blue and teal theme. */
const INK = [15, 42, 67], MUTED = [84, 105, 125], TEAL = [14, 124, 140], TEAL_DK = [11, 111, 128], LINE = [213, 228, 238], SOFT = [243, 248, 251], POWDER = [220, 236, 245], ARC = [42, 163, 181];
const TONES = { ok: [[221, 242, 231], [22, 110, 64]], bad: [[251, 228, 228], [165, 32, 32]], warn: [[253, 240, 214], [146, 92, 0]], info: [[222, 238, 248], [20, 88, 140]], neutral: [[236, 241, 245], [84, 105, 125]] };
export const pdfTone = o => ({ Approved: "ok", Signed: "ok", Rejected: "bad", "Re-evaluation": "warn", "On hold": "warn", Pending: "warn", "Correction requested": "bad" }[o] || "neutral");
/** A table cell drawn as a coloured pill. */
export const pill = (text, tone = pdfTone(text)) => ({ pill: String(text ?? ""), tone });

let logoPromise = null;
const loadLogo = () => logoPromise || (logoPromise = fetch("img/logo.png").then(r => (r.ok ? r.blob() : null)).then(b => b && new Promise(res => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => res({ data: fr.result, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res(null); im.src = fr.result; }; fr.readAsDataURL(b); })).catch(() => null));

/** A small layout kit over jsPDF: running y, page breaks, banner, headings, paragraphs, fact cards, tables. */
async function writer(footerLabel) {
  const [JsPDF, logo] = await Promise.all([loadJsPdf(), loadLogo()]);
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, L = 16, R = W - 16, CW = R - L, BOTTOM = H - 20;
  const k = { doc, W, H, L, R, CW, y: 20 };
  const font = (style, size, color = INK) => { doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color); };
  const lh = size => size * 0.42;             // line height in mm for a font size in pt
  k.ensure = h => { if (k.y + h > BOTTOM) { doc.addPage(); k.y = 20; return true; } return false; };
  k.band = (title, sub, kicker = "WORKFORCE PLANNING COMMITTEE") => {
    font("bold", 18);
    const tl = doc.splitTextToSize(title, CW - 40).slice(0, 2);
    const hgt = 34 + tl.length * 7.5;
    doc.setFillColor(...POWDER); doc.rect(0, 0, W, hgt, "F");
    // teal arc on the right, as on the app's banners
    doc.saveGraphicsState?.(); doc.setDrawColor(...ARC); doc.setLineWidth(9); doc.circle(W + 6, -8, 46, "S"); doc.setLineWidth(0.2); doc.restoreGraphicsState?.();
    doc.setFillColor(...POWDER); doc.rect(0, hgt, W, 0.1, "F");
    doc.setFillColor(...TEAL); doc.rect(0, hgt, W, 1.2, "F");
    let y = 14;
    if (logo) { const h = 9, w = Math.min(46, h * logo.w / logo.h); doc.addImage(logo.data, "PNG", L, y - 6, w, h); y += 8; }
    font("bold", 8.5, TEAL); doc.text(kicker, L, y);
    font("bold", 18, INK); tl.forEach((ln, i) => doc.text(ln, L, y + 9 + i * 7.5));
    font("normal", 10, MUTED); doc.text(doc.splitTextToSize(sub || "", CW - 30)[0] || "", L, y + 9 + tl.length * 7.5 + 1);
    k.y = hgt + (logo ? 20 : 12);
    if (logo) { doc.setFillColor(...POWDER); }
  };
  k.heading = t => {
    k.ensure(18); k.y += 4;
    doc.setFillColor(...TEAL); doc.roundedRect(L, k.y - 4.2, 1.6, 5.6, 0.8, 0.8, "F");
    font("bold", 11.5, INK); doc.text(t, L + 4.5, k.y);
    k.y += 6;
  };
  k.title = (t, size = 13) => { font("bold", size, INK); const ls = doc.splitTextToSize(t, CW); k.ensure(ls.length * lh(size) + 2); doc.text(ls, L, k.y); k.y += ls.length * lh(size) * 1.15 + 2; };
  k.para = (txt, size = 10, color = INK, style = "normal", gap = 2.5, x = L, w = CW) => {
    font(style, size, color);
    const step = lh(size) * 1.25;
    for (const ln of doc.splitTextToSize(String(txt ?? "") || "—", w)) { k.ensure(step); doc.text(ln, x, k.y); k.y += step; }
    k.y += gap;
  };
  k.label = (t, x = L) => { k.ensure(10); font("bold", 7.5, MUTED); doc.text(t.toUpperCase(), x, k.y); k.y += 4.2; };
  /** A soft box around a block of text (used for decisions). */
  k.box = (label, txt, { tone = null, size = 10.5, bold = true } = {}) => {
    font(bold ? "bold" : "normal", size);
    const ls = doc.splitTextToSize(String(txt || "—"), CW - 12);
    const h = 12 + ls.length * lh(size) * 1.25;
    k.ensure(h + 3);
    doc.setFillColor(...(tone ? TONES[tone][0] : SOFT)); doc.setDrawColor(...LINE); doc.roundedRect(L, k.y, CW, h, 2, 2, "F");
    doc.setFillColor(...(tone ? TONES[tone][1] : TEAL)); doc.rect(L, k.y, 1.4, h, "F");
    font("bold", 7.5, MUTED); doc.text(label.toUpperCase(), L + 6, k.y + 6);
    font(bold ? "bold" : "normal", size, INK); doc.text(ls, L + 6, k.y + 11.5, { lineHeightFactor: 1.25 });
    k.y += h + 4;
  };
  /** Fact cards: label over value, `cols` per row, equal height per row. */
  k.facts = (pairs, cols = 3) => {
    pairs = pairs.filter(([, v]) => v !== "" && v != null);
    if (!pairs.length) return;
    if (pairs.length > cols && pairs.length % cols === 1 && cols < 5) cols += 1; // no lone card on the last row
    const gap = 3, cw = (CW - (cols - 1) * gap) / cols;
    for (let r = 0; r < pairs.length; r += cols) {
      const row = pairs.slice(r, r + cols);
      font("bold", 10.5);
      const lines = row.map(([, v]) => doc.splitTextToSize(String(v), cw - 8));
      const h = 11 + Math.max(...lines.map(l => l.length)) * lh(10.5) * 1.25;
      k.ensure(h + gap);
      row.forEach(([l], i) => {
        const x = L + i * (cw + gap);
        doc.setFillColor(...SOFT); doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.roundedRect(x, k.y, cw, h, 2, 2, "FD");
        font("bold", 7, MUTED); doc.text(l.toUpperCase(), x + 4, k.y + 5.5);
        font("bold", 10.5, INK); doc.text(lines[i], x + 4, k.y + 10.8, { lineHeightFactor: 1.25 });
      });
      k.y += h + gap;
    }
    k.y += 2;
  };
  /** Table with wrapped cells, a teal header row and light striping. widths are fractions of the content width. */
  k.table = (head, rows, widths, { num = [] } = {}) => {
    if (!rows.length) { k.para("None.", 9.5, MUTED); return; }
    const ws = widths.map(f => f * CW), PAD = 2.5, SIZE = 9, LH = lh(SIZE) * 1.3;
    const xs = ws.map((_, i) => L + ws.slice(0, i).reduce((s, w) => s + w, 0));
    const drawHead = () => {
      font("bold", 7.5, [255, 255, 255]);
      const hl = head.map((h, i) => doc.splitTextToSize(h.toUpperCase(), ws[i] - 2 * PAD));
      const hh = 4 + Math.max(...hl.map(l => l.length)) * 3.4;
      doc.setFillColor(...TEAL_DK); doc.roundedRect(L, k.y, CW, hh, 1.5, 1.5, "F");
      hl.forEach((l, i) => doc.text(l, num.includes(i) ? xs[i] + ws[i] - PAD : xs[i] + PAD, k.y + 4.6, { align: num.includes(i) ? "right" : "left", lineHeightFactor: 1.15 }));
      k.y += hh;
    };
    k.ensure(20); drawHead();
    rows.forEach((row, ri) => {
      font("normal", SIZE);
      const cells = row.map((c, i) => (c && typeof c === "object" && "pill" in c) ? c : doc.splitTextToSize(String(c ?? "—") || "—", ws[i] - 2 * PAD));
      const h = 2 * PAD + 1 + Math.max(...cells.map(c => (Array.isArray(c) ? c.length : 1))) * LH;
      if (k.ensure(h)) drawHead();
      if (ri % 2) { doc.setFillColor(...SOFT); doc.rect(L, k.y, CW, h, "F"); }
      cells.forEach((c, i) => {
        if (!Array.isArray(c)) {
          const [bg, fg] = TONES[c.tone] || TONES.neutral; font("bold", 8, fg);
          const tw = doc.getTextWidth(c.pill) + 5; doc.setFillColor(...bg); doc.roundedRect(xs[i] + PAD, k.y + PAD - 0.4, tw, 5.2, 2.6, 2.6, "F"); doc.text(c.pill, xs[i] + PAD + 2.5, k.y + PAD + 3.3);
          return;
        }
        font(i === 0 ? "bold" : "normal", SIZE, INK);
        doc.text(c, num.includes(i) ? xs[i] + ws[i] - PAD : xs[i] + PAD, k.y + PAD + 3, { align: num.includes(i) ? "right" : "left", lineHeightFactor: 1.3 });
      });
      k.y += h; doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(L, k.y, R, k.y);
    });
    k.y += 5;
  };
  k.finish = () => {
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) {
      doc.setPage(p);
      doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(L, H - 13, R, H - 13);
      font("normal", 7.5, MUTED);
      doc.text(`${footerLabel} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`, L, H - 8.5);
      doc.text(`Page ${p} of ${n}`, R, H - 8.5, { align: "right" });
    }
    return doc.output("blob");
  };
  return k;
}

const factPairs = it => [
  ["Department", it.dept], ["Category", [it.category, it.sub].filter(Boolean).join(" · ")], ["Responsible", it.owner || ""],
  ["Positions requested", it.hcRequested != null && it.hcRequested !== "" ? String(it.hcRequested) : ""], ["Grade", gradeTxt(it.grade)],
  ["Budget", it.budgeted || ""], ["Effective date", it.effectiveDate ? fmtDate(it.effectiveDate) : ""],
  ["Submitted", it.createdAt ? fmtDate(it.createdAt) : ""],
];

/** Meeting pack (cover + one page per request) or a single request sheet. */
export async function buildPdf({ ctx, meeting = null, items }) {
  const k = await writer(`Workforce Planning Committee${meeting ? ` · ${meeting.ref}` : ""}`);
  if (meeting) {
    k.band(meeting.title, `${meeting.ref} · ${fmtDate(meeting.date)}${meeting.time ? ` · ${meeting.time}` : ""}${meeting.location ? ` · ${meeting.location}` : ""}`, "WORKFORCE PLANNING COMMITTEE · MEETING PACK");
    k.heading("Agenda");
    k.table(["#", "Reference", "Item", "Department", "Positions"], items.map((it, i) => [i + 1, it.ref, it.title, it.dept, it.hcRequested ?? "—"]), [.07, .18, .45, .17, .13], { num: [4] });
  }
  items.forEach((it, i) => {
    if (meeting || i > 0) k.doc.addPage();
    k.band(it.title, `${it.ref} · ${it.dept} · ${it.category}`, meeting ? `AGENDA ITEM ${i + 1} OF ${items.length}` : "WORKFORCE PLANNING COMMITTEE · REQUEST SHEET");
    k.heading("Manpower details"); k.facts(factPairs(it), 3);
    k.heading("Request and justification"); k.para(it.request || "—", 10.5);
    const docs = (it.attachments || []).filter(a => (a.kind || "request") === "request");
    k.heading("Supporting documents"); k.para(docs.length ? docs.map(a => `• ${a.name}`).join("\n") : "None attached in WPC.", 10, docs.length ? INK : MUTED);
    const prev = earlier(ctx, meeting, it);
    k.heading("Earlier committee decisions");
    if (prev.length) k.table(["Meeting", "Outcome", "Decision"], prev.map(x => [`${fmtDate(x.m.date)}\n${x.m.ref}`, x.mn.outcome ? pill(x.mn.outcome) : "—", x.mn.decision || ""]), [.2, .2, .6]);
    else k.para("First time at the committee.", 10, MUTED);
    const open = Object.values(ctx.d.actions).filter(a => a.itemId === it.id && a.status !== "DONE" && a.status !== "CANCELLED");
    if (open.length) { k.heading("Open follow-up actions"); k.table(["Action", "Responsible", "Due"], open.map(a => [a.text, a.owner, a.due ? fmtDate(a.due) : ""]), [.55, .27, .18]); }
    if (meeting) {
      k.heading("Committee decision");
      k.ensure(52);
      k.doc.setDrawColor(...LINE); k.doc.setFillColor(...SOFT); k.doc.setLineWidth(0.25); k.doc.roundedRect(k.L, k.y, k.CW, 48, 2, 2, "FD");
      k.doc.setFont("helvetica", "bold"); k.doc.setFontSize(9); k.doc.setTextColor(...INK);
      ["Approved", "Rejected", "Re-evaluation", "On hold"].forEach((o, n) => { const x = k.L + 6 + n * 42; k.doc.setDrawColor(...MUTED); k.doc.roundedRect(x, k.y + 5, 4, 4, 0.8, 0.8, "S"); k.doc.text(o, x + 6, k.y + 8.3); });
      [["Positions approved", 18], ["Decision", 28], ["Follow-up actions", 40]].forEach(([l, dy]) => { k.doc.setFont("helvetica", "bold"); k.doc.setFontSize(7.5); k.doc.setTextColor(...MUTED); k.doc.text(l.toUpperCase(), k.L + 6, k.y + dy); k.doc.setDrawColor(...LINE); k.doc.line(k.L + 42, k.y + dy + 0.5, k.R - 6, k.y + dy + 0.5); });
      k.y += 52;
    }
  });
  return k.finish();
}

/** Minutes: draft (live data) or a circulated version (frozen snapshot). */
export async function buildMinutesPdf({ m, snap, draft, name, sigRows = [], chairSig = null }) {
  const k = await writer(`WPC minutes · ${m.ref}${draft ? " · DRAFT" : ` · version ${snap.v}`}`);
  k.band(m.title, `${m.ref} · ${fmtDate(m.date)}${snap.time || m.time ? ` · ${snap.time || m.time}` : ""}${snap.location || m.location ? ` · ${snap.location || m.location}` : ""}`, `MINUTES OF MEETING · ${draft ? "DRAFT, NOT CIRCULATED" : `VERSION ${snap.v}`}`);
  const att = snap.attendance || {};
  const who = s => Object.entries(att).filter(([, x]) => x === s).map(([u]) => name(u)).join(", ");
  k.heading("Meeting");
  k.facts([["Reference", m.ref], ["Date", fmtDate(m.date)], ["Time", snap.time || m.time || ""], ["Location", snap.location || m.location || ""], ["Chairman", m.chairman ? name(m.chairman) : ""], ["Items", String(snap.items.length)]], 3);
  k.heading("Attendance");
  k.facts([["Present", who("Present") || "Not recorded"], ["Apologies", who("Apology") || "—"], ["Absent", who("Absent") || "—"]], 3);
  k.heading("Summary of decisions");
  k.table(["#", "Item", "Outcome", "Positions"], snap.items.map((x, i) => [i + 1, `${x.ref}\n${x.title}`, x.outcome ? pill(x.outcome) : "Not recorded", x.hcApproved ?? "—"]), [.07, .55, .24, .14], { num: [3] });
  snap.items.forEach((x, i) => {
    if (k.y > 120) { k.doc.addPage(); k.y = 20; } else k.y += 4;
    // item header: numbered teal badge, reference, title
    k.doc.setFillColor(...TEAL); k.doc.roundedRect(k.L, k.y - 5, 9, 9, 2, 2, "F");
    k.doc.setFont("helvetica", "bold"); k.doc.setFontSize(10); k.doc.setTextColor(255, 255, 255); k.doc.text(String(i + 1), k.L + 4.5, k.y + 1.2, { align: "center" });
    k.doc.setFontSize(8.5); k.doc.setTextColor(...TEAL); k.doc.text(x.ref, k.L + 13, k.y - 1);
    k.doc.setFontSize(13); k.doc.setTextColor(...INK); const tl = k.doc.splitTextToSize(x.title, k.CW - 13); k.doc.text(tl, k.L + 13, k.y + 4.5); k.y += 6 + tl.length * 5.6;
    k.facts(factPairs(x).filter(([l]) => l !== "Submitted" && l !== "Department" && l !== "Category"), 4);
    k.label("Request"); k.para(x.request, 10);
    k.label("Discussion"); k.para(x.discussion || "—", 10);
    const tone = pdfTone(x.outcome);
    k.box(`Decision · ${x.outcome || "Not recorded"}${x.hcApproved != null && x.hcApproved !== "" ? ` · ${x.hcApproved} position${Number(x.hcApproved) === 1 ? "" : "s"} approved` : ""}`, x.decision || x.outcome || "Not recorded yet", { tone: x.outcome ? tone : null });
    if (x.actions.length) { k.label("Follow-up actions"); k.table(["Action", "Responsible", "Due"], x.actions.map(a => [a.text, a.owner, a.due ? fmtDate(a.due) : ""]), [.55, .27, .18]); }
    k.doc.setDrawColor(...LINE); k.doc.setLineWidth(0.3); k.doc.line(k.L, k.y, k.R, k.y); k.y += 4;
  });
  if (!draft) {
    k.heading(`Signatures on version ${snap.v}`);
    k.table(["Name", "Role", "Status", "Date"], [...sigRows, ...(chairSig ? [chairSig] : [])].map(r => [r[0], r[1], pill(r[2], r[2] === "Signed" || r[2] === "Approved" ? "ok" : pdfTone(r[2])), r[3] || "—"]), [.34, .16, .26, .24]);
  }
  return k.finish();
}

/** Committee report for a period (data from reports.js reportData). */
export async function buildReportPdf({ r, name, secretary = false }) {
  const k = await writer(`WPC report · ${r.from} to ${r.to}`);
  k.band("Committee report", `${fmtDate(r.from)} to ${fmtDate(r.to)}`, "WORKFORCE PLANNING COMMITTEE · REPORT");
  k.heading("Summary");
  k.facts([["Requests received", String(r.received.length)], ["Positions requested", String(r.hcRequested)], ["Meetings held", String(r.meetings.length)],
    ["Decisions recorded", String(r.decisions.length)], ["Final decisions", String(r.finals.length)], ["Positions approved", String(r.hcApproved)],
    ["Request to decision", r.avgCycle == null ? "—" : `${r.avgCycle} days`], ["Items closed", String(r.closed.length)], ["Open items today", String(r.openNow)],
    ["Open actions", String(r.actionsOpen)], ["Overdue actions", String(r.actionsOverdue)], ["Department requests", String(r.requests.length)]], 3);
  k.heading("Decisions by outcome");
  k.table(["Outcome", "Count"], r.outcomes.filter(([, n]) => n).map(([o, n]) => [pill(o), n]), [.8, .2], { num: [1] });
  k.heading("Decision log");
  k.table(["Meeting", "Item", "Department", "Outcome", "Pos.", "Decision"], r.decisions.map(d => [`${fmtDate(d.m.date)}\n${d.m.ref}`, `${d.it.ref}\n${d.it.title}`, d.it.dept, d.mn.outcome ? pill(d.mn.outcome) : "—", d.mn.hcApproved ?? "—", d.mn.decision || ""]), [.13, .26, .13, .16, .07, .25], { num: [4] });
  k.heading("Meetings");
  k.table(["Date", "Meeting", "Items", "Present", "Minutes"], r.meetings.map(m => [fmtDate(m.date), `${m.title}\n${m.ref}`, m.agenda.length, Object.values(m.attendance || {}).filter(s => s === "Present").length || "—", m.status === "archived" ? pill(`Final v${m.version}`, "ok") : m.version ? pill(`v${m.version} under review`, "warn") : pill("Not circulated")]), [.15, .4, .1, .12, .23], { num: [2, 3] });
  if (secretary) {
    k.heading("Follow-up by responsible");
    k.table(["Responsible", "Open", "Overdue", "Done"], r.owners.map(o => [o.owner, o.open, o.overdue, o.done]), [.55, .15, .15, .15], { num: [1, 2, 3] });
  }
  k.heading("Department requests");
  k.table(["Submitted", "Request", "Department", "Positions"], r.requests.map(q => [fmtDate(q.submittedAt), q.title, q.dept, q.hcRequested ?? "—"]), [.16, .5, .2, .14], { num: [3] });
  if (secretary) {
    k.heading(`Activity log (${r.audit.length} entries${r.audit.length > 60 ? ", latest 60" : ""})`);
    k.table(["When", "Who", "Record", "What"], r.audit.slice(0, 60).map(e => [new Date(e.at).toLocaleString("en-GB"), name(e.by), e.ref || e.entity, `${e.action}${e.detail ? `: ${e.detail}` : ""}`]), [.2, .18, .16, .46]);
  }
  return k.finish();
}
