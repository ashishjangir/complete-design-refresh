// Static demo data for SipTrack UI

export const revenueData = [
  { month: "Jan", revenue: 42000, subs: 18 },
  { month: "Feb", revenue: 51200, subs: 24 },
  { month: "Mar", revenue: 48700, subs: 27 },
  { month: "Apr", revenue: 62100, subs: 33 },
  { month: "May", revenue: 71400, subs: 41 },
  { month: "Jun", revenue: 84500, subs: 49 },
  { month: "Jul", revenue: 92800, subs: 56 },
];

export const adminTenants = [
  { company: "AquaPure Co.",     admin: "Rohit Sharma", phone: "+91 98200 11122", status: "Active",  plan: "Growth",  startDate: "2025-03-14", expiry: "2026-03-14", users: 1240 },
  { company: "BlueDrop Supply",  admin: "Anita Verma",  phone: "+91 98765 44321", status: "Active",  plan: "Starter", startDate: "2025-01-02", expiry: "2026-01-02", users: 860 },
  { company: "CrystalFlow",      admin: "Mehul Patel",  phone: "+91 99888 77665", status: "Trial",   plan: "Trial",   startDate: "2025-05-16", expiry: "2025-05-30", users: 312 },
  { company: "PureSip Ltd.",     admin: "Sara Khan",    phone: "+91 90909 12345", status: "Expired", plan: "Starter", startDate: "2024-04-01", expiry: "2025-04-01", users: 0 },
  { company: "Hydra Foods",      admin: "Vikram Singh", phone: "+91 93456 78901", status: "Active",  plan: "Scale",   startDate: "2025-08-19", expiry: "2026-08-19", users: 540 },
  { company: "SpringWater Inc.", admin: "Neha Joshi",   phone: "+91 91234 56789", status: "Active",  plan: "Growth",  startDate: "2025-02-22", expiry: "2026-02-22", users: 1782 },
];

// Subscription payments collected from tenants (admins) by the platform.
export type SubscriptionPayment = {
  id: string;
  company: string;     // matches adminTenants.company
  plan: string;
  amount: number;      // ₹
  mode: "UPI" | "Bank Transfer" | "Card" | "Cash";
  reference?: string;
  paidOn: string;      // ISO date YYYY-MM-DD
  periodStart: string; // ISO date YYYY-MM-DD
  periodEnd: string;   // ISO date YYYY-MM-DD
  status: "Paid" | "Pending" | "Failed";
};

export const subscriptionPayments: SubscriptionPayment[] = [
  { id: "SUB-1001", company: "AquaPure Co.",     plan: "Growth",  amount: 2499, mode: "UPI",           reference: "UPI/REF/AQ8821",  paidOn: "2025-03-14", periodStart: "2025-03-14", periodEnd: "2026-03-14", status: "Paid" },
  { id: "SUB-1002", company: "BlueDrop Supply",  plan: "Starter", amount: 999,  mode: "Bank Transfer", reference: "NEFT/BL0012",     paidOn: "2025-01-02", periodStart: "2025-01-02", periodEnd: "2026-01-02", status: "Paid" },
  { id: "SUB-1003", company: "CrystalFlow",      plan: "Trial",   amount: 0,    mode: "UPI",                                          paidOn: "2025-05-16", periodStart: "2025-05-16", periodEnd: "2025-05-30", status: "Paid" },
  { id: "SUB-1004", company: "Hydra Foods",      plan: "Scale",   amount: 5999, mode: "Card",          reference: "POS/HY4421",      paidOn: "2025-08-19", periodStart: "2025-08-19", periodEnd: "2026-08-19", status: "Paid" },
  { id: "SUB-1005", company: "SpringWater Inc.", plan: "Growth",  amount: 2499, mode: "UPI",           reference: "UPI/REF/SP7711",  paidOn: "2025-02-22", periodStart: "2025-02-22", periodEnd: "2026-02-22", status: "Paid" },
  { id: "SUB-1006", company: "PureSip Ltd.",     plan: "Starter", amount: 999,  mode: "Cash",                                         paidOn: "2024-04-01", periodStart: "2024-04-01", periodEnd: "2025-04-01", status: "Paid" },
  { id: "SUB-1007", company: "AquaPure Co.",     plan: "Growth",  amount: 2499, mode: "UPI",                                          paidOn: "2026-03-15", periodStart: "2026-03-14", periodEnd: "2027-03-14", status: "Pending" },
];

export const customers = [
  { id: "C-1042", name: "Ramesh Apartments", phone: "+91 98000 22211", area: "Bandra West", balance: 120, route: "Route A" },
  { id: "C-1043", name: "Hotel Seabreeze", phone: "+91 98123 88112", area: "Juhu", balance: 0, route: "Route A" },
  { id: "C-1044", name: "TechHub Office", phone: "+91 99000 11233", area: "Andheri E", balance: -60, route: "Route B" },
  { id: "C-1045", name: "Green Meadows Soc.", phone: "+91 90011 23456", area: "Powai", balance: 240, route: "Route B" },
  { id: "C-1046", name: "Lotus Residency", phone: "+91 90909 88822", area: "Goregaon", balance: 80, route: "Route C" },
  { id: "C-1047", name: "Skyline Towers", phone: "+91 90112 30099", area: "Malad", balance: 0, route: "Route C" },
  { id: "C-1048", name: "Sunrise Cafe", phone: "+91 98765 11000", area: "Bandra West", balance: 360, route: "Route A" },
];

export const products = [
  { sku: "WTR-15L", name: "Mineral Jar 15L", price: 70, sold: 1280 },
  { sku: "WTR-20L", name: "Mineral Jar 20L", price: 90, sold: 2104 },
  { sku: "WTR-1L-PK", name: "1L Bottle (Pack of 12)", price: 220, sold: 412 },
  { sku: "WTR-500-PK", name: "500ml Bottle (Pack of 24)", price: 180, sold: 386 },
];

export const deliveryBoys = [
  { id: "DB-01", name: "Suresh Kumar", phone: "+91 99887 11221", route: "Route A", deliveries: 28, active: true },
  { id: "DB-02", name: "Imran Sheikh", phone: "+91 98123 99222", route: "Route B", deliveries: 24, active: true },
  { id: "DB-03", name: "Arjun Rao", phone: "+91 90011 88332", route: "Route C", deliveries: 19, active: true },
  { id: "DB-04", name: "Mahesh Yadav", phone: "+91 98000 77665", route: "—", deliveries: 0, active: false },
];

export type DeliveryStop = {
  seq: number;
  customer: string;
  address: string;
  product: string;
  qty: number;
  status: "pending" | "delivered" | "skipped";
};

export const todayRoutes: { name: string; area: string; stops: DeliveryStop[] }[] = [
  {
    name: "Route A",
    area: "Bandra · Juhu",
    stops: [
      { seq: 1, customer: "Ramesh Apartments", address: "Flat 304, Sea View, Bandra W", product: "20L Jar", qty: 4, status: "delivered" },
      { seq: 2, customer: "Hotel Seabreeze", address: "Plot 12, Juhu Tara Rd", product: "20L Jar", qty: 12, status: "delivered" },
      { seq: 3, customer: "Sunrise Cafe", address: "Linking Rd, Bandra W", product: "15L Jar", qty: 6, status: "pending" },
      { seq: 4, customer: "Sai Heights", address: "Carter Rd, Bandra W", product: "20L Jar", qty: 3, status: "pending" },
    ],
  },
  {
    name: "Route B",
    area: "Andheri · Powai",
    stops: [
      { seq: 1, customer: "TechHub Office", address: "Saki Vihar Rd, Andheri E", product: "20L Jar", qty: 8, status: "pending" },
      { seq: 2, customer: "Green Meadows Soc.", address: "Hiranandani, Powai", product: "15L Jar", qty: 5, status: "pending" },
      { seq: 3, customer: "Lake View Apts", address: "Powai Lake Rd", product: "20L Jar", qty: 2, status: "pending" },
    ],
  },
];

export const recentDeliveries = [
  { id: "D-9981", customer: "Ramesh Apartments", boy: "Suresh Kumar", qty: "4 × 20L", time: "9:42 AM", status: "Delivered" },
  { id: "D-9980", customer: "Hotel Seabreeze", boy: "Suresh Kumar", qty: "12 × 20L", time: "9:18 AM", status: "Delivered" },
  { id: "D-9979", customer: "Skyline Towers", boy: "Arjun Rao", qty: "6 × 15L", time: "8:55 AM", status: "Delivered" },
  { id: "D-9978", customer: "Lotus Residency", boy: "Arjun Rao", qty: "3 × 20L", time: "8:30 AM", status: "Skipped" },
];

// ----------------------------------------------------------------------------
// Billing / Payment Inventory mock data
// ----------------------------------------------------------------------------

export type DeliveryLogEntry = {
  id: string;
  customerId: string;
  date: string; // ISO
  boy: string;
  product: string;
  qty: number;
  rate: number;
  amount: number;
  status: "delivered" | "skipped";
};

export type PaymentEntry = {
  id: string;
  customerId: string;
  date: string; // ISO
  amount: number;
  mode: "Cash" | "UPI" | "Bank Transfer" | "Card";
  reference?: string;
  note?: string;
};

export type MonthlyInvoice = {
  id: string;        // INV-2025-04-1042
  customerId: string;
  month: string;     // 2025-03
  monthLabel: string; // "March 2025"
  delivered: number; // qty
  billed: number;    // ₹
  paid: number;      // ₹
  status: "Paid" | "Partial" | "Pending" | "Overdue";
  dueDate: string;   // ISO
};

// Helper to build deterministic ISO date N days ago
function daysAgo(n: number) {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

// Per-customer day-by-day delivery log for the past ~30 days
export const deliveryLog: DeliveryLogEntry[] = (() => {
  const boys = ["Suresh Kumar", "Imran Sheikh", "Arjun Rao"];
  const products: { product: string; rate: number }[] = [
    { product: "20L Jar", rate: 90 },
    { product: "15L Jar", rate: 70 },
  ];
  const out: DeliveryLogEntry[] = [];
  let seq = 9000;
  customers.forEach((c, ci) => {
    const boy = boys[ci % boys.length] ?? "Unknown";
    for (let day = 0; day < 30; day++) {
      // skip every 4th day for some, deterministic skip pattern
      const skip = (day + ci) % 7 === 0;
      const status: "delivered" | "skipped" = skip ? "skipped" : "delivered";
      const p = products[(day + ci) % products.length] ?? { product: "20L Jar", rate: 90 };
      const qty = ((day + ci) % 3) + 2; // 2..4
      out.push({
        id: `D-${++seq}`,
        customerId: c.id,
        date: daysAgo(day),
        boy,
        product: p.product,
        qty,
        rate: p.rate,
        amount: status === "delivered" ? qty * p.rate : 0,
        status,
      });
    }
  });
  return out;
})();

// Payments received from customers
export const payments: PaymentEntry[] = [
  { id: "PMT-2041", customerId: "C-1042", date: daysAgo(2),  amount: 1800, mode: "UPI",  reference: "UPI/REF/8821" },
  { id: "PMT-2042", customerId: "C-1042", date: daysAgo(18), amount: 1500, mode: "Cash" },
  { id: "PMT-2043", customerId: "C-1043", date: daysAgo(1),  amount: 4200, mode: "Bank Transfer", reference: "NEFT/0012" },
  { id: "PMT-2044", customerId: "C-1044", date: daysAgo(5),  amount: 900,  mode: "UPI",  reference: "UPI/REF/9911" },
  { id: "PMT-2045", customerId: "C-1045", date: daysAgo(9),  amount: 1200, mode: "Cash" },
  { id: "PMT-2046", customerId: "C-1046", date: daysAgo(3),  amount: 2400, mode: "UPI",  reference: "UPI/REF/7711" },
  { id: "PMT-2047", customerId: "C-1047", date: daysAgo(12), amount: 1800, mode: "Card", reference: "POS/4421" },
  { id: "PMT-2048", customerId: "C-1048", date: daysAgo(6),  amount: 600,  mode: "Cash" },
  { id: "PMT-2049", customerId: "C-1048", date: daysAgo(20), amount: 2700, mode: "UPI",  reference: "UPI/REF/2231" },
];

// Monthly invoices (statements)
function monthLabel(offset: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - offset);
  return {
    key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    label: d.toLocaleString("en-IN", { month: "long", year: "numeric" }),
    due: new Date(d.getFullYear(), d.getMonth() + 1, 7).toISOString(),
  };
}

export const monthlyInvoices: MonthlyInvoice[] = (() => {
  const out: MonthlyInvoice[] = [];
  customers.forEach((c, ci) => {
    for (let m = 0; m < 3; m++) {
      const ml = monthLabel(m);
      const delivered = 22 + ((ci + m) % 8); // qty
      const rate = m % 2 ? 90 : 80;
      const billed = delivered * rate;
      // pay pattern
      const ratio = m === 0 ? 0.4 : m === 1 ? 0.85 : 1;
      const paid = Math.round(billed * (ratio + ((ci % 3) - 1) * 0.05));
      const clampedPaid = Math.max(0, Math.min(paid, billed));
      const status: MonthlyInvoice["status"] =
        clampedPaid >= billed ? "Paid" :
        clampedPaid <= 0 ? (m >= 1 ? "Overdue" : "Pending") :
        m >= 2 ? "Overdue" : "Partial";
      out.push({
        id: `INV-${ml.key}-${c.id.replace("C-", "")}`,
        customerId: c.id,
        month: ml.key,
        monthLabel: ml.label,
        delivered,
        billed,
        paid: clampedPaid,
        status,
        dueDate: ml.due,
      });
    }
  });
  return out;
})();

// Aggregated outstanding per customer (derived but pre-computed for convenience)
export function customerOutstanding(customerId: string) {
  const inv = monthlyInvoices.filter((i) => i.customerId === customerId);
  const billed = inv.reduce((s, i) => s + i.billed, 0);
  const paid = inv.reduce((s, i) => s + i.paid, 0);
  return { billed, paid, outstanding: billed - paid };
}
