import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, Building2, UserCog, Wallet, BarChart3,
  Users, Package, Truck, MapPin, ShoppingBag, IndianRupee,
  TrendingUp, AlertCircle, BookOpen, CreditCard, Zap, ClipboardList
} from "lucide-react";

export type AppRole = "SuperAdmin" | "Admin" | "DeliveryBoy";

export type PageEntry = {
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
  keywords: string[];
  roles: AppRole[];
};

export const PAGE_INDEX: PageEntry[] = [
  // ── SuperAdmin ──
  { label: "SA Dashboard",          description: "SuperAdmin overview",        path: "/superadmin",           icon: LayoutDashboard, keywords: ["dashboard", "home", "overview"],                         roles: ["SuperAdmin"] },
  { label: "Admins",                description: "Manage tenants / admins",    path: "/superadmin/tenants",   icon: Building2,       keywords: ["admins", "tenants", "companies"],                        roles: ["SuperAdmin"] },
  { label: "Create Admin",          description: "Onboard a new admin",        path: "/superadmin/create",    icon: UserCog,         keywords: ["create", "admin", "new", "onboard"],                     roles: ["SuperAdmin"] },
  { label: "Subscription Payments", description: "Platform billing records",   path: "/superadmin/payments",  icon: Wallet,          keywords: ["payments", "billing", "subscriptions", "platform"],      roles: ["SuperAdmin"] },
  { label: "Reports",               description: "SuperAdmin reports",         path: "/superadmin/reports",   icon: BarChart3,       keywords: ["reports", "analytics"],                                  roles: ["SuperAdmin"] },

  // ── Admin ──
  { label: "Dashboard",          description: "Admin overview",              path: "/admin",                        icon: LayoutDashboard, keywords: ["dashboard", "home", "overview"],                       roles: ["Admin"] },
  { label: "Customers",          description: "Customer list",               path: "/admin/customers",              icon: Users,           keywords: ["customers", "client", "clients"],                     roles: ["Admin"] },
  { label: "Products",           description: "Product catalogue",           path: "/admin/products",               icon: Package,         keywords: ["products", "catalogue", "items", "stock"],           roles: ["Admin"] },
  { label: "Delivery Boys",      description: "Manage delivery staff",       path: "/admin/delivery-boys",          icon: Truck,           keywords: ["delivery", "boys", "staff", "riders"],               roles: ["Admin"] },
  { label: "Routes",             description: "Delivery routes",             path: "/admin/routes",                 icon: MapPin,          keywords: ["routes", "areas", "zones"],                          roles: ["Admin"] },
  { label: "Sales",              description: "Sales orders",                path: "/sales",                        icon: ShoppingBag,     keywords: ["sales", "orders", "pos"],                            roles: ["Admin"] },
  { label: "Payments",           description: "Payment records",             path: "/admin/payments",               icon: Wallet,          keywords: ["payments", "collections", "cash", "receipts"],       roles: ["Admin"] },
  { label: "Invoices",           description: "Invoice list",                path: "/admin/invoices",               icon: IndianRupee,     keywords: ["invoices", "bills", "billing"],                       roles: ["Admin"] },
  { label: "Deliveries Report",  description: "Filter & export deliveries",  path: "/admin/reports/deliveries",     icon: TrendingUp,      keywords: ["deliveries", "report", "delivery report", "export"],  roles: ["Admin"] },
  { label: "Outstanding",        description: "Customer balances & dues",    path: "/admin/reports/outstanding",    icon: AlertCircle,     keywords: ["outstanding", "dues", "balance", "owing", "advance"], roles: ["Admin"] },
  { label: "Customer Ledger",    description: "Account statement",           path: "/admin/reports/ledger",         icon: BookOpen,        keywords: ["ledger", "statement", "account", "customer ledger"],  roles: ["Admin"] },
  { label: "Subscription",       description: "Plan & billing",              path: "/admin/subscription",           icon: CreditCard,      keywords: ["subscription", "plan", "billing", "upgrade"],         roles: ["Admin"] },
  { label: "Profile",            description: "Company & account settings",  path: "/admin/profile",                icon: UserCog,         keywords: ["profile", "settings", "account", "company"],          roles: ["Admin"] },

  // ── DeliveryBoy ──
  { label: "Today",    description: "Today's deliveries",     path: "/delivery",          icon: LayoutDashboard, keywords: ["today", "home", "deliveries"],          roles: ["DeliveryBoy"] },
  { label: "Stops",    description: "Stop queue",             path: "/delivery/queue",    icon: MapPin,          keywords: ["stops", "queue", "route", "list"],      roles: ["DeliveryBoy"] },
  { label: "Sales",    description: "Sales orders",           path: "/sales",             icon: ShoppingBag,     keywords: ["sales", "orders"],                      roles: ["DeliveryBoy"] },
  { label: "Customer Ledger", description: "Customer account statement", path: "/admin/reports/ledger", icon: BookOpen, keywords: ["ledger", "statement", "account", "customer ledger"], roles: ["DeliveryBoy"] },
  { label: "Walk-in",  description: "Walk-in sale",           path: "/sales/walk-in",     icon: Zap,             keywords: ["walk-in", "walkin", "quick", "counter"], roles: ["DeliveryBoy"] },
  { label: "History",  description: "Delivery history",       path: "/delivery/history",  icon: ClipboardList,   keywords: ["history", "past", "completed"],          roles: ["DeliveryBoy"] },
];
