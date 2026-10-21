// @ts-nocheck
import type { jsPDF } from "jspdf";
import type autoTable from "jspdf-autotable";
import { setupPdfFonts } from "./pdf-fonts";
import { createUpiQrDataUrl, createUpiQrPayload } from "./upi-qr";
// Dynamic import helpers — defer ~180KB gzipped until user actually generates a PDF
async function loadPdfLibs() {
  const [{ jsPDF: JsPDF }, { default: at }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { JsPDF, autoTable: at };
}
import type { InvoiceDetailDto } from "./api-types";

type PdfCompany = {
  name?: string;
  city?: string;
  upiId?: string | null;
};

function fmtISO(iso?: string | null) {
  if (!iso || iso.length < 10) return iso ?? "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

const inr = (n: number) =>
  "Rs. " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Palette ──────────────────────────────────────────────────────────────────
const INDIGO      = [30, 64, 175]    as [number, number, number]; // primary
const INDIGO_MID  = [55, 97, 210]    as [number, number, number]; // header gradient feel
const INDIGO_DARK = [15, 40, 120]    as [number, number, number]; // deep accent
const INDIGO_SOFT = [224, 231, 255]  as [number, number, number]; // table alt row
const CYAN        = [6, 182, 212]    as [number, number, number]; // accent stripe
const SLATE_900   = [15, 23, 42]     as [number, number, number]; // body text
const SLATE_600   = [71, 85, 105]    as [number, number, number]; // secondary text
const SLATE_400   = [148, 163, 184]  as [number, number, number]; // muted
const SLATE_100   = [241, 245, 249]  as [number, number, number]; // card bg
const SLATE_200   = [226, 232, 240]  as [number, number, number]; // border
const GREEN       = [5, 150, 105]    as [number, number, number]; // paid
const GREEN_SOFT  = [209, 250, 229]  as [number, number, number];
const AMBER       = [180, 110, 0]    as [number, number, number]; // pending
const AMBER_SOFT  = [254, 243, 199]  as [number, number, number];
const RED         = [190, 18, 60]    as [number, number, number]; // overdue / due
const RED_SOFT    = [255, 228, 230]  as [number, number, number];
const WHITE       = [255, 255, 255]  as [number, number, number];

async function renderInvoicePage(
  doc: jsPDF,
  detail: InvoiceDetailDto,
  company: PdfCompany | undefined,
  autoTableFn: typeof autoTable,
) {
  const { invoice, customer, lines } = detail;
  const safeLines = lines ?? [];
  const hasDate = safeLines.some((l) => !!l.date);

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const margin = 14;
  const companyName = company?.name ?? "SipTrack";
  const companyCity = company?.city ?? "";

  const statusText = invoice.status ?? "Pending";
  const isPaid      = statusText === "Paid";
  const isOverdue   = statusText === "Overdue";
  const [sBg, sFg]  = isPaid
    ? [GREEN, GREEN_SOFT]
    : isOverdue
      ? [RED, RED_SOFT]
      : [AMBER, AMBER_SOFT];

  // ── HEADER BAND (44 mm tall) ─────────────────────────────────────────────────
  const headerH = 44;

  // Main blue fill
  doc.setFillColor(...INDIGO);
  doc.rect(0, 0, W, headerH, "F");

  // Diagonal accent stripe (right side decoration)
  doc.setFillColor(...INDIGO_DARK);
  // Draw a parallelogram on the right: top-right corner triangle
  doc.triangle(W - 60, 0, W, 0, W, headerH, "F");

  // Cyan accent bar at bottom of header
  doc.setFillColor(...CYAN);
  doc.rect(0, headerH - 3, W, 3, "F");

  // Logo box — white rounded square with company initial
  doc.setFillColor(...WHITE);
  doc.roundedRect(margin, 8, 28, 28, 4, 4, "F");
  doc.setTextColor(...INDIGO);
  doc.setFontSize(17);
  doc.setFont("Mukta", "bold");
  const initial = (companyName.charAt(0) || "S").toUpperCase();
  doc.text(initial, margin + 14, 26, { align: "center" });

  // Company name
  doc.setTextColor(...WHITE);
  doc.setFontSize(18);
  doc.setFont("Mukta", "bold");
  doc.text(companyName, margin + 34, 22);
  if (companyCity) {
    doc.setFontSize(8);
    doc.setFont("Mukta", "normal");
    doc.setTextColor(...INDIGO_SOFT);
    doc.text(companyCity, margin + 34, 29);
  }

  // "TAX INVOICE" label — top right
  doc.setFontSize(7);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...INDIGO_SOFT);
  doc.text("TAX INVOICE", W - margin, 11, { align: "right" });

  // Invoice number
  doc.setFontSize(11);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...WHITE);
  doc.text(invoice.id ?? "—", W - margin, 21, { align: "right" });

  // Status pill
  const pillW = 32;
  const pillH = 7;
  const pillX = W - margin - pillW;
  const pillY = 27;
  doc.setFillColor(...sFg);
  doc.roundedRect(pillX, pillY, pillW, pillH, 3, 3, "F");
  doc.setFontSize(6.5);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...sBg);
  doc.text(statusText.toUpperCase(), pillX + pillW / 2, pillY + 4.8, { align: "center" });

  // ── INFO CARDS ───────────────────────────────────────────────────────────────
  const cardY   = headerH + 6;
  const cardH   = 42;
  const cardGap = 6;
  const halfW   = (W - margin * 2 - cardGap) / 2;

  // Left card — Billed To
  doc.setFillColor(...SLATE_100);
  doc.roundedRect(margin, cardY, halfW, cardH, 3, 3, "F");
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, cardY, halfW, cardH, 3, 3, "S");

  // Card header accent bar
  doc.setFillColor(...INDIGO);
  doc.roundedRect(margin, cardY, halfW, 6, 3, 3, "F");
  doc.rect(margin, cardY + 3, halfW, 3, "F"); // bottom corners square
  doc.setFontSize(6.5);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...WHITE);
  doc.text("BILLED TO", margin + 4, cardY + 4.2);

  // Customer info
  let cy = cardY + 11;
  doc.setFontSize(9.5);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...SLATE_900);
  doc.text(customer?.name ?? invoice.customer_name ?? "—", margin + 4, cy);
  cy += 5;

  doc.setFontSize(8);
  doc.setFont("Mukta", "normal");
  doc.setTextColor(...SLATE_600);
  const cid = customer?.id ?? invoice.customer_id;
  if (cid) { doc.text(`ID: ${cid}`, margin + 4, cy); cy += 4.5; }
  if (customer?.phone) { doc.text(customer.phone, margin + 4, cy); cy += 4.5; }
  if (customer?.area || customer?.address) {
    const location = [customer.address, customer.area].filter(Boolean).join(", ");
    const wrapped = doc.splitTextToSize(location, halfW - 8);
    doc.text(wrapped, margin + 4, cy);
  }

  // Right card — Invoice Details
  const rightCardX = margin + halfW + cardGap;
  doc.setFillColor(...SLATE_100);
  doc.roundedRect(rightCardX, cardY, halfW, cardH, 3, 3, "F");
  doc.setDrawColor(...SLATE_200);
  doc.roundedRect(rightCardX, cardY, halfW, cardH, 3, 3, "S");

  // Card header accent bar
  doc.setFillColor(...INDIGO);
  doc.roundedRect(rightCardX, cardY, halfW, 6, 3, 3, "F");
  doc.rect(rightCardX, cardY + 3, halfW, 3, "F");
  doc.setFontSize(6.5);
  doc.setFont("Mukta", "bold");
  doc.setTextColor(...WHITE);
  doc.text("INVOICE DETAILS", rightCardX + 4, cardY + 4.2);

  // Meta rows
  const meta: [string, string][] = [
    ["Invoice No.", invoice.id ?? "—"],
    ["Period",      invoice.month_label ?? invoice.month ?? "—"],
    ["Due Date",    fmtISO(invoice.due_date)],
    ["Status",      statusText],
  ];
  let ry = cardY + 12;
  meta.forEach(([label, value]) => {
    doc.setFontSize(7.5);
    doc.setFont("Mukta", "bold");
    doc.setTextColor(...SLATE_400);
    doc.text(label, rightCardX + 4, ry);
    doc.setFont("Mukta", "bold");
    doc.setTextColor(...SLATE_900);
    doc.text(value, rightCardX + halfW - 4, ry, { align: "right" });
    ry += 6;
  });

  // ── LINE ITEMS TABLE ─────────────────────────────────────────────────────────
  const tableY = cardY + cardH + 8;

  const head = hasDate
    ? [["Date", "Product / Description", "Qty", "Rate (Rs.)", "Amount (Rs.)"]]
    : [["Product / Description", "Qty", "Rate (Rs.)", "Amount (Rs.)"]];

  const body = safeLines.length > 0
    ? safeLines.map((r) => {
        const base = [r.product ?? "—", String(r.qty ?? 0), inr(r.rate ?? 0), inr(r.amount ?? 0)];
        return hasDate ? [fmtISO(r.date), ...base] : base;
      })
    : [hasDate
        ? ["", "No deliveries recorded.", "", "", ""]
        : ["No deliveries recorded.", "", "", ""]];

  const colStyles: Record<number, object> = hasDate
    ? {
        0: { cellWidth: 24 },
        1: { cellWidth: "auto" },
        2: { cellWidth: 14, halign: "right" },
        3: { cellWidth: 28, halign: "right" },
        4: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      }
    : {
        0: { cellWidth: "auto" },
        1: { cellWidth: 14, halign: "right" },
        2: { cellWidth: 28, halign: "right" },
        3: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      };

    autoTableFn(doc, {
    startY: tableY,
    head,
    body,
    margin: { left: margin, right: margin },
    styles: {
      font: "Mukta",
      fontSize: 8.5,
      cellPadding: { top: 3.5, bottom: 3.5, left: 4, right: 4 },
      textColor: SLATE_900,
      lineColor: SLATE_200,
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: INDIGO_MID,
      textColor: WHITE,
      fontStyle: "bold",
      fontSize: 7.5,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
    },
    alternateRowStyles: { fillColor: INDIGO_SOFT },
    columnStyles: colStyles,
    tableLineColor: SLATE_200,
    tableLineWidth: 0.25,
  });

  // ── TOTALS SUMMARY CARD ───────────────────────────────────────────────────────
  // @ts-expect-error lastAutoTable set by plugin
  const afterTable: number = doc.lastAutoTable?.finalY ?? tableY + 40;

  const subtotal    = safeLines.reduce((s, r) => s + (r.amount ?? 0), 0);
  const paid        = invoice.paid ?? 0;
  const billed      = invoice.billed ?? 0;
  const outstanding = invoice.outstanding ?? billed - paid;
  const isDue       = outstanding > 0;
  const upiId       = company?.upiId?.trim();
  const qrDataUrl   =
    upiId && isDue
      ? await createUpiQrDataUrl(createUpiQrPayload(upiId, companyName, outstanding))
      : null;

  const qrSize = 34;
  const summaryW = qrDataUrl ? 76 : 82;
  const summaryX = W - margin - summaryW;
  let sy = afterTable + 8;

  if (qrDataUrl) {
    const qrX = margin;
    const qrY = sy - 2;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...SLATE_200);
    doc.roundedRect(qrX, qrY, 62, 50, 3, 3, "FD");
    doc.addImage(qrDataUrl, "PNG", qrX + 4, qrY + 4, qrSize, qrSize);
    doc.setFont("Mukta", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_900);
    doc.text("Scan to pay", qrX + 42, qrY + 12);
    doc.setFont("Mukta", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...SLATE_600);
    doc.text(doc.splitTextToSize(upiId, 17), qrX + 42, qrY + 18);
    doc.setFont("Mukta", "bold");
    doc.setTextColor(...INDIGO);
    doc.text(inr(Math.max(0, outstanding)), qrX + 42, qrY + 38);
  }

  // Summary rows (excluding Amount Due)
  const summaryRows: [string, string][] = [
    ["Subtotal", inr(subtotal)],
    ["Billed",   inr(billed)],
    ["Paid",     `− ${inr(paid)}`],
  ];

  // Background for summary area
  doc.setFillColor(...SLATE_100);
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.25);
  const summaryBoxH = summaryRows.length * 8 + 16;
  doc.roundedRect(summaryX - 4, sy - 4, summaryW + 8, summaryBoxH, 3, 3, "F");
  doc.roundedRect(summaryX - 4, sy - 4, summaryW + 8, summaryBoxH, 3, 3, "S");

  summaryRows.forEach(([label, value], idx) => {
    doc.setFontSize(8.5);
    doc.setFont("Mukta", idx === 2 ? "bold" : "normal");
    doc.setTextColor(...SLATE_600);
    doc.text(label, summaryX, sy);
    doc.setTextColor(idx === 2 ? GREEN[0] : SLATE_900[0], idx === 2 ? GREEN[1] : SLATE_900[1], idx === 2 ? GREEN[2] : SLATE_900[2]);
    doc.text(value, W - margin, sy, { align: "right" });
    sy += 8;
  });

  // Divider line
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.4);
  doc.line(summaryX - 4, sy - 2, W - margin + 4, sy - 2);

  // Amount Due — big coloured pill card
  sy += 2;
  const dueCardH = 14;
  const [dueBg, dueFg] = isDue ? [INDIGO, WHITE] : [GREEN, WHITE];
  doc.setFillColor(...dueBg);
  doc.roundedRect(summaryX - 4, sy, summaryW + 8, dueCardH, 3, 3, "F");
  doc.setFontSize(9);
  doc.setFont("Mukta", "normal");
  doc.setTextColor(...dueFg);
  doc.text("Amount Due", summaryX + 2, sy + 9);
  doc.setFontSize(11);
  doc.setFont("Mukta", "bold");
  doc.text(inr(Math.max(0, outstanding)), W - margin - 2, sy + 9.5, { align: "right" });

  // ── WATERMARK (Paid invoices only) ───────────────────────────────────────────
  if (isPaid) {
    doc.saveGraphicsState();
    doc.setTextColor(...GREEN);
    doc.setFontSize(52);
    doc.setFont("Mukta", "bold");
    doc.setGState(doc.GState({ opacity: 0.06 }));
    doc.text("PAID", W / 2, H / 2 + 10, { align: "center", angle: 35 });
    doc.restoreGraphicsState();
  }

  // ── FOOTER BAND ──────────────────────────────────────────────────────────────
  const footerY = H - 14;
  doc.setFillColor(...INDIGO);
  doc.rect(0, footerY, W, 14, "F");
  doc.setFillColor(...CYAN);
  doc.rect(0, footerY, W, 2, "F");

  doc.setFontSize(7.5);
  doc.setFont("Mukta", "normal");
  doc.setTextColor(...INDIGO_SOFT);
  doc.text(`Thank you for choosing ${company?.name || 'SipTrack'} \u2014 Powered by SipTrack.in`, margin, footerY + 9);

  const generated = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date());
  doc.text(`Generated: ${generated} IST`, W - margin, footerY + 9, { align: "right" });
}

export async function buildInvoicePdf(
  detail: InvoiceDetailDto,
  company?: PdfCompany,
): Promise<jsPDF> {
  const { JsPDF, autoTable: autoTableFn } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  await setupPdfFonts(doc);
  await renderInvoicePage(doc, detail, company, autoTableFn);
  return doc;
}

export async function buildBulkInvoicePdf(
  details: InvoiceDetailDto[],
  company?: PdfCompany,
): Promise<jsPDF> {
  const { JsPDF, autoTable: autoTableFn } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  await setupPdfFonts(doc);
  for (const [idx, detail] of details.entries()) {
    if (idx > 0) doc.addPage();
    await renderInvoicePage(doc, detail, company, autoTableFn);
  }
  return doc;
}
