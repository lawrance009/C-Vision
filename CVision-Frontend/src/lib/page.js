/**
 * A4 page geometry in CSS px (96 dpi), shared by the PDF's @page rules (lib/cvPdf.js)
 * and the preview's page-break markers (PaperPreview `paged`), so the two agree.
 * Page 1 has no top margin (the CV's own 64px padding is its margin); later pages get one.
 */
export const PAGE = { width: 794, height: 1123, firstTop: 0, top: 44, bottom: 52 };
export const PAGE1_CONTENT = PAGE.height - PAGE.firstTop - PAGE.bottom;
export const PAGEN_CONTENT = PAGE.height - PAGE.top - PAGE.bottom;
