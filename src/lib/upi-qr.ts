import QRCode from "qrcode";

export function createUpiQrPayload(
  upiId: string,
  payeeName?: string | null,
  amount?: number | null,
) {
  const parts = [`pa=${upiId.trim()}`];
  const name = payeeName?.trim();
  if (name) parts.push(`pn=${encodeURIComponent(name)}`);
  if (amount != null && Number.isFinite(amount) && amount > 0) {
    parts.push(`am=${Number(amount).toFixed(2)}`);
  }
  parts.push("cu=INR");
  return `upi://pay?${parts.join("&")}`;
}

export function createUpiQrDataUrl(payload: string) {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: {
      dark: "#111827",
      light: "#ffffff",
    },
  });
}
