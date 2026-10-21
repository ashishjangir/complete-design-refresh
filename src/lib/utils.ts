import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CustomerStatementDto } from "@/lib/api-types";

/** Escape HTML entities to prevent XSS when injecting into raw HTML. */
function escHtml(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Today's date in Asia/Kolkata as `YYYY-MM-DD`.
 *
 * Uses Intl with an explicit time zone so the result is always the
 * Indian calendar date regardless of the user's device timezone or
 * the time of day. (The previous offset-arithmetic version
 * double-applied the IST offset for browsers already in IST and
 * flipped the date to "tomorrow" after ~6:30 PM IST.)
 */
export function todayIndiaISO(): string {
  // `en-CA` formats as YYYY-MM-DD in this calendar.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Format a Date object as `YYYY-MM-DD` using the browser's **local** clock
 * (not UTC). This avoids the common off-by-one bug where `.toISOString()`
 * silently converts to UTC before slicing — e.g. April 1 at midnight IST
 * (UTC+5:30) becomes March 31 in UTC.
 *
 * Use this wherever a calendar-picked Date needs to be sent to the backend
 * as a plain date string.
 */
export function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fmtISO(iso: string) {
  if (!iso || iso.length < 10) return iso;
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

export function fmtMoney(n: number) {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/**
 * Opens a new browser window with a clean customer statement and
 * immediately triggers the print dialog (→ "Save as PDF").
 */
export function printLedgerPdf(
  statement: CustomerStatementDto,
  customer: { name?: string | null; phone?: string | null; id?: string | null; area?: string | null; address?: string | null },
  companyName: string = "SipTrack"
) {
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return;

  const entryLabel = (t: string) => {
    switch (t) {
      case "Opening": return "Opening";
      case "Invoice": return "Invoice";
      case "Receipt": return "Receipt";
      case "PaymentPaid": return "Paid Out";
      case "SalesOrder": return "Sales Order";
      case "SalesOrderReceipt": return "Sales Receipt";
      default: return t;
    }
  };

  const rows = statement.lines.map((l) => `
    <tr>
      <td>${fmtISO(l.date)}</td>
      <td>${entryLabel(l.entry_type)}</td>
      <td class="mono">${escHtml(l.reference)}</td>
      <td>${escHtml(l.description)}</td>
      <td class="num dr">${l.debit > 0 ? fmtMoney(l.debit) : ""}</td>
      <td class="num cr">${l.credit > 0 ? fmtMoney(l.credit) : ""}</td>
      <td class="num ${l.balance_type === "Dr" ? "dr" : l.balance_type === "Cr" ? "cr" : ""}">
        ${fmtMoney(l.balance)} <span class="type-tag">${l.balance_type === "Nil" ? "" : escHtml(l.balance_type)}</span>
      </td>
    </tr>`).join("");

  const generated = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date());

  w.document.write(`<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8"/>
<title>Statement – ${escHtml(customer.name) || "Customer"}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #111; background: #fff; padding: 32px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1d4ed8; padding-bottom: 16px; margin-bottom: 20px; }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand-icon { width: 40px; height: 40px; background: #1d4ed8; border-radius: 10px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 18px; font-weight: bold; }
  .brand-name { font-size: 18px; font-weight: 700; color: #1d4ed8; }
  .brand-sub { font-size: 11px; color: #6b7280; }
  .doc-title { text-align: right; }
  .doc-title h1 { font-size: 20px; font-weight: 700; color: #1d4ed8; }
  .doc-title p { font-size: 11px; color: #6b7280; margin-top: 2px; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
  .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
  .info-box h3 { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #6b7280; margin-bottom: 6px; }
  .info-box p { font-size: 12px; font-weight: 600; margin-bottom: 2px; }
  .info-box span { font-size: 11px; color: #6b7280; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
  .sum-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
  .sum-card .label { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #6b7280; }
  .sum-card .value { font-size: 15px; font-weight: 700; margin-top: 4px; }
  .dr { color: #dc2626; }
  .cr { color: #16a34a; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  thead th { background: #1d4ed8; color: #fff; padding: 8px 10px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  thead th.num { text-align: right; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tbody tr:hover { background: #eff6ff; }
  td { padding: 7px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  td.num { text-align: right; }
  td.mono { font-family: monospace; font-size: 11px; color: #6b7280; }
  .type-tag { font-size: 9px; font-weight: 600; opacity: 0.8; }
  .footer { border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; color: #9ca3af; font-size: 10px; }
  @media print {
    body { padding: 0; }
    thead th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    tbody tr:nth-child(even) { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <div class="brand-icon">₹</div>
      <div>
        <div class="brand-name">${escHtml(companyName)}</div>
        <div class="brand-sub">Customer Statement</div>
      </div>
    </div>
    <div class="doc-title">
      <h1>Account Statement</h1>
      <p>Period: ${fmtISO(statement.from)} – ${fmtISO(statement.to)}</p>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-box">
      <h3>Billed To</h3>
      <p>${escHtml(customer.name) || "—"}</p>
      ${customer.id ? `<span>${escHtml(customer.id)}</span><br/>` : ""}
      ${customer.phone ? `<span>${escHtml(customer.phone)}</span><br/>` : ""}
      ${customer.address ? `<span>${escHtml(customer.address)}</span>` : ""}
      ${customer.area ? `<span>${escHtml(customer.area)}</span>` : ""}
    </div>
    <div class="info-box">
      <h3>Statement Period</h3>
      <p>${fmtISO(statement.from)} – ${fmtISO(statement.to)}</p>
      <span>Generated: ${generated} IST</span>
    </div>
  </div>

  <div class="summary">
    <div class="sum-card">
      <div class="label">Opening Balance</div>
      <div class="value ${statement.opening_balance_type === "Dr" ? "dr" : statement.opening_balance_type === "Cr" ? "cr" : ""}">
        ${fmtMoney(statement.opening_balance)}
      </div>
      <div style="font-size:10px;color:#6b7280">${statement.opening_balance_type === "Nil" ? "Cleared" : statement.opening_balance_type}</div>
    </div>
    <div class="sum-card">
      <div class="label">Closing Balance</div>
      <div class="value ${statement.closing_balance_type === "Dr" ? "dr" : statement.closing_balance_type === "Cr" ? "cr" : ""}">
        ${fmtMoney(statement.closing_balance)}
      </div>
      <div style="font-size:10px;color:#6b7280">${statement.closing_balance_type === "Nil" ? "Cleared" : statement.closing_balance_type}</div>
    </div>
    <div class="sum-card">
      <div class="label">Outstanding</div>
      <div class="value dr">${fmtMoney(statement.outstanding)}</div>
    </div>
    <div class="sum-card">
      <div class="label">Advance / Credit</div>
      <div class="value cr">${fmtMoney(statement.advance)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Type</th>
        <th>Reference</th>
        <th>Description</th>
        <th class="num">Debit</th>
        <th class="num">Credit</th>
        <th class="num">Balance</th>
      </tr>
    </thead>
    <tbody>${rows || '<tr><td colspan="7" style="text-align:center;padding:20px;color:#6b7280">No entries in this period.</td></tr>'}</tbody>
  </table>

  <div class="footer">
    <span>Generated by ${escHtml(companyName)} · ${generated} IST</span>
    <span>Thank you for your business!</span>
  </div>
<script>window.onload = function(){ window.print(); }<\/script>
</body>
</html>`);
  w.document.close();
}
