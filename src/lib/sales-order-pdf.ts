import type { jsPDF } from "jspdf";
import type { SalesOrderDetailDto } from "./api-types";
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

const inr = (n: number) => `Rs. ${Number(n || 0).toLocaleString("en-IN")}`;

type SalesPdfOptions = {
  companyName?: string;
  upiId?: string | null;
};

/**
 * Build a printable receipt for a sales order (ad-hoc or walk-in).
 * Shared shape with the invoice PDF so customers see consistent branding.
 */
export async function buildSalesOrderPdf(
  detail: SalesOrderDetailDto,
  company: string | SalesPdfOptions = "SipTrack",
): Promise<jsPDF> {
  const { JsPDF, autoTable: autoTableFn } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "pt", format: "a4" });
  await setupPdfFonts(doc);
  await renderSalesOrder(doc, detail, company, autoTableFn);
  return doc;
}

export async function buildBulkSalesOrderPdf(
  details: SalesOrderDetailDto[],
  company: string | SalesPdfOptions = "SipTrack",
): Promise<jsPDF> {
  const { JsPDF, autoTable: autoTableFn } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "pt", format: "a4" });
  await setupPdfFonts(doc);
  for (const [index, detail] of details.entries()) {
    if (index > 0) doc.addPage();
    await renderSalesOrder(doc, detail, company, autoTableFn);
  }
  return doc;
}

async function renderSalesOrder(
  doc: jsPDF,
  detail: SalesOrderDetailDto,
  company: string | SalesPdfOptions,
  autoTableFn: (typeof import("jspdf-autotable"))["default"],
) {
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 44;
  const firstPage = doc.getNumberOfPages();
  const companyName = typeof company === "string" ? company : company.companyName ?? "SipTrack";
  const upiId = typeof company === "string" ? null : company.upiId?.trim();

  const order = detail.order;
  const lines = detail.lines ?? [];
  const isWalkIn = order.order_type === "WalkIn";

  doc.setFillColor(0, 105, 185);
  doc.rect(margin, 36, 36, 4, "F");
  doc.setTextColor(20, 36, 48);
  doc.setFont("Mukta", "bold");
  doc.setFontSize(20);
  const companyLines: string[] = doc.splitTextToSize(companyName, pageW - margin * 2);
  doc.text(companyLines, margin, 70, { lineHeightFactor: 1.2 });
  const titleY = 70 + companyLines.length * 24 + 8;
  doc.setFont("Mukta", "normal");
  doc.setTextColor(87, 104, 117);
  doc.setFontSize(12);
  doc.text(isWalkIn ? "WALK-IN RECEIPT" : "SALES ORDER", margin, titleY);
  const codeLines: string[] = doc.splitTextToSize(`Order: ${order.code ?? `#${order.id}`}`, 240);
  doc.setFontSize(10);
  doc.text(codeLines, pageW - margin, titleY, { align: "right", lineHeightFactor: 1.4 });
  const statusY = titleY + codeLines.length * 14 + 10;
  doc.text(
    `Status: ${order.status ?? ""}`,
    margin,
    statusY,
  );
  doc.text(
    `Date: ${new Date(
      order.delivery_date || order.order_date || Date.now(),
    ).toLocaleDateString("en-IN")}`,
    pageW - margin,
    statusY,
    { align: "right" },
  );

  doc.setDrawColor(218, 227, 233);
  doc.line(margin, statusY + 18, pageW - margin, statusY + 18);

  // Independent columns keep customer and schedule text from overlapping.
  doc.setTextColor(15, 23, 42);
  let y = statusY + 44;

  doc.setFont("Mukta", "bold");
  doc.setFontSize(11);
  doc.setTextColor(0, 105, 185);
  doc.text(isWalkIn ? "CUSTOMER" : "BILLED TO", margin, y);
  doc.text("SCHEDULE", pageW - margin, y, { align: "right" });
  doc.setTextColor(20, 36, 48);

  doc.setFont("Mukta", "normal");
  doc.setFontSize(10);
  const columnWidth = (pageW - margin * 2 - 24) / 2;
  let customerY = y + 16;
  let scheduleY = y + 16;
  const writeDetail = (text: string, side: "customer" | "schedule") => {
    const wrapped: string[] = doc.splitTextToSize(text, columnWidth);
    doc.text(wrapped, side === "customer" ? margin : pageW - margin,
      side === "customer" ? customerY : scheduleY,
      { align: side === "customer" ? "left" : "right", lineHeightFactor: 1.4 });
    const height = wrapped.length * 14 + 4;
    if (side === "customer") customerY += height;
    else scheduleY += height;
  };
  writeDetail(String(order.customer_name ?? "Walk-in customer"), "customer");
  if (order.delivery_date) {
    writeDetail(
      `Delivery: ${new Date(order.delivery_date).toLocaleDateString("en-IN")}`,
      "schedule",
    );
  } else if (order.order_date) {
    writeDetail(
      `Ordered: ${new Date(order.order_date).toLocaleDateString("en-IN")}`,
      "schedule",
    );
  }

  doc.setTextColor(100);
  if (order.mobile) {
    writeDetail(String(order.mobile), "customer");
  }
  if (order.route) {
    writeDetail(`Route: ${order.route}`, "schedule");
  }
  if (order.address) {
    writeDetail(String(order.address), "customer");
  }
  if (order.delivery_boy) {
    writeDetail(`Boy: ${order.delivery_boy}`, "schedule");
  }
  doc.setTextColor(15, 23, 42);

  const currentDue = order.customer_closing_balance;
  if (currentDue != null && Number.isFinite(Number(currentDue))) {
    doc.setFont("Mukta", "bold");
    doc.setFontSize(10);
    doc.setTextColor(16, 112, 93);
    writeDetail(`Current due: ${inr(Number(currentDue))}`, "customer");
  }

  y = Math.max(customerY, scheduleY) + 10;

  autoTableFn(doc, {
    startY: y,
    head: [["Product", "Qty", "Rate", "Amount"]],
    body:
      lines.length > 0
        ? lines.map((r) => [
            String(r.product ?? `Product #${r.product_id}`),
            String(r.qty ?? 0),
            inr(r.rate ?? 0),
            inr(r.amount ?? Number(r.qty ?? 0) * Number(r.rate ?? 0)),
          ])
        : [["No items.", "", "", ""]],
    theme: "striped",
    styles: { font: "Mukta", fontSize: 10, cellPadding: 9, overflow: "linebreak" },
    alternateRowStyles: { fillColor: [246, 249, 251] },
    headStyles: {
      fillColor: [0, 105, 185],
      textColor: 255,
      fontStyle: "bold",
    },
    columnStyles: {
      1: { halign: "right", cellWidth: 45 },
      2: { halign: "right", cellWidth: 95 },
      3: { halign: "right", cellWidth: 105 },
    },
    margin: { top: 44, left: margin, right: margin, bottom: 76 },
  });

  // @ts-expect-error lastAutoTable is set by autoTable
  let tableEnd: number = doc.lastAutoTable?.finalY ?? y + 100;
  if (tableEnd + 180 > doc.internal.pageSize.getHeight() - 76) {
    doc.addPage();
    tableEnd = 44;
  }
  let ty = tableEnd + 20;

  const total = Number(order.total_amount ?? 0);
  const paid = Number(order.paid_amount ?? 0);
  const due = Math.max(0, Number(order.outstanding ?? total - paid));
  const subtotal = lines.reduce(
    (s, r) =>
      s + Number(r.amount ?? Number(r.qty ?? 0) * Number(r.rate ?? 0)),
    0,
  );

  const labelX = pageW - margin - 160;
  const valueX = pageW - margin;
  doc.setTextColor(20, 36, 48);
  doc.setFontSize(10);

  const row = (label: string, value: string, bold = false) => {
    doc.setFont("Mukta", bold ? "bold" : "normal");
    doc.text(label, labelX, ty);
    doc.text(value, valueX, ty, { align: "right" });
    ty += 16;
  };
  row("Subtotal", inr(subtotal));
  row("Total", inr(total));
  row("Paid", `- ${inr(paid)}`);
  doc.setDrawColor(200);
  doc.line(labelX, ty - 8, valueX, ty - 8);
  doc.setFillColor(236, 248, 243);
  doc.roundedRect(labelX - 12, ty - 5, 184, 34, 5, 5, "F");
  doc.setTextColor(16, 112, 93);
  ty += 16;
  doc.setFontSize(11);
  row("Amount due", inr(due), true);

  let leftContentBottom = tableEnd;
  if (upiId && due > 0) {
    const qrPayload = createUpiQrPayload(upiId, companyName, due);
    const qrDataUrl = await createUpiQrDataUrl(qrPayload);
    const qrSize = 92;
    const qrX = margin;
    const qrY = tableEnd + 16;
    const qrBoxH = 122;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrX, qrY, 242, qrBoxH, 6, 6, "FD");
    doc.addImage(qrDataUrl, "PNG", qrX + 10, qrY + 10, qrSize, qrSize);
    doc.setFont("Mukta", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("Scan to pay", qrX + 114, qrY + 28);
    doc.setFont("Mukta", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100);
    const upiLines: string[] = doc.splitTextToSize(upiId, 116);
    doc.text(upiLines, qrX + 114, qrY + 46, { lineHeightFactor: 1.3 });
    doc.setFont("Mukta", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text(inr(due), qrX + 114, qrY + Math.max(84, 54 + upiLines.length * 12));
    leftContentBottom = qrY + qrBoxH;
  }

  if (order.payment_mode || order.reference) {
    doc.setFont("Mukta", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100);
    const meta = [order.payment_mode ? ["Payment mode", order.payment_mode] : null,
      order.reference ? ["Reference", order.reference] : null].filter((r): r is string[] => r !== null);
    autoTableFn(doc, {
      startY: Math.max(leftContentBottom, ty + 14) + 18,
      body: meta, theme: "plain",
      styles: { font: "Mukta", fontSize: 9, textColor: [87, 104, 117], cellPadding: 5, overflow: "linebreak" },
      columnStyles: { 0: { cellWidth: 100 } },
      margin: { top: 44, left: margin, right: margin, bottom: 76 },
    });
    doc.setTextColor(15, 23, 42);
  }

  const lastPage = doc.getNumberOfPages();
  for (let page = firstPage; page <= lastPage; page++) {
    doc.setPage(page);
    const footerY = doc.internal.pageSize.getHeight() - 48;
    doc.setDrawColor(218, 227, 233);
    doc.line(margin, footerY - 15, pageW - margin, footerY - 15);
    doc.setFont("Mukta", "normal");
    doc.setFontSize(9);
    doc.setTextColor(87, 104, 117);
    doc.text("Thank you for your business | Powered by SipTrack", margin, footerY);
    doc.text(`Page ${page - firstPage + 1} of ${lastPage - firstPage + 1}`, pageW - margin, footerY, { align: "right" });
  }

  return doc;
}

/**
 * Build a short WhatsApp share message for a sales order.
 * Returns the message text and a `wa.me` deep-link URL.
 */
export function buildSalesOrderWhatsapp(
  detail: SalesOrderDetailDto,
  company: string | SalesPdfOptions = "SipTrack",
): {
  url: string;
  message: string;
} {
  const order = detail.order;
  const lines = detail.lines ?? [];
  const isWalkIn = order.order_type === "WalkIn";
  const companyName = typeof company === "string" ? company : company.companyName ?? "SipTrack";
  const upiId = typeof company === "string" ? null : company.upiId?.trim();

  const total = Number(order.total_amount ?? 0);
  const paid = Number(order.paid_amount ?? 0);
  const due = Math.max(0, total - paid);
  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString("en-IN")}`;

  const itemLines = lines
    .map(
      (l) =>
        `• ${l.product ?? `Product #${l.product_id}`} — ${l.qty} × ${fmt(
          Number(l.rate ?? 0),
        )} = ${fmt(Number(l.amount ?? Number(l.qty ?? 0) * Number(l.rate ?? 0)))}`,
    )
    .join("\n");

  const dateStr = order.delivery_date
    ? new Date(order.delivery_date).toLocaleDateString("en-IN")
    : order.order_date
      ? new Date(order.order_date).toLocaleDateString("en-IN")
      : "";

  const header = isWalkIn
    ? `*${companyName} — Walk-in receipt*`
    : `*${companyName} — Order ${order.code ?? `#${order.id}`}*`;

  const lines2: string[] = [header];
  if (dateStr) lines2.push(`Date: ${dateStr}`);
  if (order.customer_name) lines2.push(`Customer: ${order.customer_name}`);
  lines2.push("");
  lines2.push(itemLines || "(no items)");
  lines2.push("");
  lines2.push(`Total: ${fmt(total)}`);
  lines2.push(`Paid:  ${fmt(paid)}`);
  if (due > 0) lines2.push(`*Due:   ${fmt(due)}*`);
  if (upiId && due > 0) {
    lines2.push(`UPI: ${upiId}`);
    lines2.push(`Pay link: ${createUpiQrPayload(upiId, companyName, due)}`);
  }
  lines2.push("");
  lines2.push(`Thank you for choosing ${companyName}.`);

  const message = lines2.join("\n");
  const phone = (order.mobile ?? "").replace(/\D+/g, "");
  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  const url = `${base}?text=${encodeURIComponent(message)}`;

  return { url, message };
}
