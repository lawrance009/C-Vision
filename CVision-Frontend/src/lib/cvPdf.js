/**
 * PDF = the preview (docs/decisions/0009-pdf-from-the-preview.md).
 *
 * The browser draws the CV with the same CVDocument component and the same cv.css used by
 * the live preview, turns it into static HTML, and the server prints that HTML in headless
 * Chromium. There is no second template to drift out of sync.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import cvCss from "../components/cv/cv.css?raw";
import { CVDocument } from "../components/cv/CVDocument";
import { api } from "./api";
import { PAGE, PAGE1_CONTENT } from "./page";

// Same families and weights as index.html.
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Schibsted+Grotesk:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=block";

const PRINT_CSS = `
@page { size: A4; margin: ${PAGE.top}px 0 ${PAGE.bottom}px; }
@page :first { margin-top: ${PAGE.firstTop}px; }
html, body { margin: 0; padding: 0; background: #fff; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* A screen preview is one fixed page; on paper the CV flows onto as many pages as it needs. */
.cvd { height: auto !important; min-height: ${PAGE1_CONTENT}px; overflow: visible !important; padding-bottom: 0 !important; }
.cvd-item, .cvd-row, .cvd-bullets li { break-inside: avoid; }
.cvd-h { break-after: avoid; }
`;

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** A complete, static HTML document for one CV. React escapes all CV text, so `<` and `&` are safe. */
export function buildPrintHtml(cv, layout, title = "CV") {
  const body = renderToStaticMarkup(createElement(CVDocument, { cv, layout }));
  const vars = `:root{--font-ui:${cssVar("--font-ui", "sans-serif")};--font-doc:${cssVar("--font-doc", "serif")};}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="${FONTS_URL}">
<style>${vars}${cvCss}${PRINT_CSS}</style></head><body>${body}</body></html>`;
}

export function fileNameFor(name) {
  return (name || "CV").trim() || "CV";
}

/** Render on the server and start the download. Throws ApiError on failure. */
export async function downloadCvPdf({ cv, layout, name, token }) {
  const fileName = fileNameFor(name);
  const blob = await api("/api/cv/pdf", {
    method: "POST",
    body: { html: buildPrintHtml(cv, layout, fileName), file_name: fileName },
    token,
    as: "blob",
    timeout: 60000,
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName.replace(/[^\w\- ]+/g, "").replace(/\s+/g, "_") || "CV"}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
