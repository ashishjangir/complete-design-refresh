export function getStatementWhatsappUrl(params: {
  phone?: string | null;
  name?: string | null;
  statement: {
    from: string;
    to: string;
    opening_balance: number;
    opening_balance_type: string;
    closing_balance: number;
    closing_balance_type: string;
    outstanding: number;
    advance: number;
  };
  companyName?: string;
}) {
  const phone = (params.phone ?? "").replace(/\D/g, "");
  const name = params.name ?? "Customer";
  const fmt = (n: number, t: string) => t === "Nil" ? "Nil" : `₹${n.toLocaleString("en-IN")} ${t}`;
  const msgLines = [
    `Dear ${name},`,
    ``,
    `Your account statement (${params.statement.from} to ${params.statement.to}):`,
    ``,
    `Opening Balance : ${fmt(params.statement.opening_balance, params.statement.opening_balance_type)}`,
    `Closing Balance : ${fmt(params.statement.closing_balance, params.statement.closing_balance_type)}`,
    `Outstanding     : ₹${params.statement.outstanding.toLocaleString("en-IN")}`,
    `Advance/Credit  : ₹${params.statement.advance.toLocaleString("en-IN")}`,
    ``,
    `Thank you for your business!`,
    `— ${params.companyName || 'SipTrack'}`,
  ];
  const text = encodeURIComponent(msgLines.join("\n"));
  return phone ? `https://wa.me/91${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function getInvoiceWhatsappUrl(params: {
  companyName: string;
  invoiceId: string;
  customerName: string;
  customerArea?: string;
  period: string;
  dueDate: string;
  status: string;
  billed: number;
  paid: number;
  outstanding: number;
  lineRows?: string[];
  phone?: string | null;
}) {
  const fmtAmt = (n: number) => "Rs. " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const statusIcon = params.status === "Paid" ? "✅" : params.status === "Overdue" ? "🔴" : "🟡";
  const msgLines = [
    `*🧾 ${params.companyName} Invoice*`,
    ``,
    `*Invoice:* ${params.invoiceId}`,
    `*Customer:* ${params.customerName}`,
    ...(params.customerArea ? [`*Area:* ${params.customerArea}`] : []),
    `*Period:* ${params.period}`,
    `*Due Date:* ${params.dueDate}`,
    `*Status:* ${statusIcon} ${params.status}`,
    ``,
    `*💰 Summary:*`,
    `Billed:  ${fmtAmt(params.billed)}`,
    `Paid:    ${fmtAmt(params.paid)}`,
    `*Balance: ${fmtAmt(Math.max(0, params.outstanding))}${params.outstanding <= 0 ? " ✅" : ""}*`,
    ``,
  ];

  if (params.lineRows && params.lineRows.length > 0) {
    msgLines.push(`*📦 Delivery Details:*`);
    msgLines.push(...params.lineRows);
    msgLines.push(``);
  }

  msgLines.push(`Thank you for choosing ${params.companyName}! 🙏`);

  const text = encodeURIComponent(msgLines.join("\n"));
  const cleanPhone = (params.phone ?? "").replace(/\D/g, "");
  return cleanPhone ? `https://wa.me/91${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}
