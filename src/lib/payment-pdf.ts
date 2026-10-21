import type { PaymentDto } from "./api-types";
import { setupPdfFonts } from "./pdf-fonts";

export async function buildBulkPaymentPdf(payments: PaymentDto[], companyName = "SipTrack") {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"), import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  await setupPdfFonts(doc);
  for (const [index, payment] of payments.entries()) {
    if (index > 0) doc.addPage();
    const width = doc.internal.pageSize.getWidth();
    const margin = 44;
    const contentWidth = width - margin * 2;
    const paidOut = payment.direction === "Paid";
    const accent: [number, number, number] = paidOut ? [157, 65, 48] : [16, 112, 93];
    const light: [number, number, number] = paidOut ? [253, 241, 238] : [236, 248, 243];
    const firstPage = doc.getNumberOfPages();
    doc.setFillColor(0, 105, 185);
    doc.rect(margin, 36, 36, 4, "F");
    doc.setFont("Mukta", "bold");
    doc.setFontSize(20);
    const heading: string[] = doc.splitTextToSize(companyName, contentWidth);
    doc.setTextColor(20, 36, 48);
    doc.text(heading, margin, 70, { lineHeightFactor: 1.2 });
    const titleY = 70 + heading.length * 24 + 8;
    doc.setFont("Mukta", "normal");
    doc.setFontSize(12);
    doc.setTextColor(87, 104, 117);
    doc.text(paidOut ? "PAYMENT VOUCHER" : "PAYMENT RECEIPT", margin, titleY);
    const date = new Date(payment.date);
    const dateLabel = Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    doc.setFontSize(10);
    doc.text(dateLabel, width - margin, titleY, { align: "right" });
    doc.setDrawColor(218, 227, 233);
    doc.line(margin, titleY + 18, width - margin, titleY + 18);
    const amountY = titleY + 36;
    const amount = `Rs. ${Number(payment.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    doc.setFont("Mukta", "bold");
    doc.setFontSize(30);
    const amountLines: string[] = doc.splitTextToSize(amount, contentWidth - 40);
    const amountHeight = 66 + amountLines.length * 36;
    doc.setFillColor(...light);
    doc.roundedRect(margin, amountY, contentWidth, amountHeight, 6, 6, "F");
    doc.setFillColor(...accent);
    doc.rect(margin, amountY + 12, 3, amountHeight - 24, "F");
    doc.setTextColor(...accent);
    doc.setFont("Mukta", "normal");
    doc.setFontSize(10);
    doc.text(paidOut ? "AMOUNT PAID" : "AMOUNT RECEIVED", margin + 20, amountY + 24);
    doc.setFont("Mukta", "bold");
    doc.setFontSize(30);
    doc.text(amountLines, margin + 20, amountY + 60, { lineHeightFactor: 1.2 });
    doc.setFont("Mukta", "normal");
    doc.setFontSize(10);
    doc.text(paidOut ? "Paid to customer" : "Received from customer", margin + 20, amountY + amountHeight - 16);
    autoTable(doc, {
      startY: amountY + amountHeight + 24,
      body: [
        [paidOut ? "PAID TO" : "RECEIVED FROM", payment.customer_name ?? payment.customer_id ?? "-"],
        ["Customer ID", payment.customer_id ?? "-"],
        ["Receipt number", payment.id ?? `#${payment.db_id}`],
        ["Transaction date", dateLabel],
        ["Payment mode", payment.mode ?? "-"],
        ["Reference", payment.reference ?? "-"],
        ...(payment.note ? [["Note", payment.note]] : []),
      ],
      theme: "plain",
      styles: { font: "Mukta", fontSize: 11, cellPadding: { top: 11, bottom: 11, left: 0, right: 12 }, overflow: "linebreak", textColor: [20, 36, 48], lineColor: [231, 237, 241], lineWidth: { bottom: 0.5 } },
      columnStyles: { 0: { cellWidth: 150, textColor: [87, 104, 117], fontSize: 10 }, 1: { fontStyle: "bold" } },
      margin: { top: 44, left: margin, right: margin, bottom: 76 },
      didParseCell: (data) => {
        if (data.row.index === 0 && data.column.index === 1) data.cell.styles.fontSize = 15;
        if (data.cell.raw === payment.note) data.cell.styles.fontStyle = "normal";
      },
    });
    const lastPage = doc.getNumberOfPages();
    for (let page = firstPage; page <= lastPage; page++) {
      doc.setPage(page);
      const footerY = doc.internal.pageSize.getHeight() - 48;
      doc.setDrawColor(218, 227, 233);
      doc.line(margin, footerY - 15, width - margin, footerY - 15);
      doc.setFont("Mukta", "normal");
      doc.setFontSize(9);
      doc.setTextColor(87, 104, 117);
      doc.text("Payment record | Powered by SipTrack", margin, footerY);
      doc.text(`Receipt ${index + 1} of ${payments.length}  /  Page ${page - firstPage + 1}`, width - margin, footerY, { align: "right" });
    }
  }
  return doc;
}
