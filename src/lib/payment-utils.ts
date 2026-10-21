import type { PaymentDto } from "./api-types";

export function paymentKey(payment: PaymentDto): string {
  return payment.payment_id != null ? String(payment.payment_id) : `${payment.source_type}:${payment.source_id ?? payment.db_id}`;
}

export function canEditPayment(payment: PaymentDto): boolean {
  return payment.can_edit === true && payment.db_id > 0 && payment.source_type !== "SalesOrderPayment";
}

export function paymentSourceLabel(source?: string | null): string {
  const labels: Record<string, string> = {
    Admin: "Admin", Delivery: "Delivery Collection", Invoice: "Invoice Payment",
    SalesOrder: "Sales Order", WalkIn: "Walk-in", LegacyCustomer: "Previous Customer Payment",
  };
  return source && Object.hasOwn(labels, source) ? labels[source]! : "\u2014";
}
