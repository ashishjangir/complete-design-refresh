import {
  LayoutDashboard, Users, Package, Truck, BarChart3, Building2, MapPin, ClipboardList, UserCog,
  Wallet, IndianRupee, ShoppingBag, Zap, CreditCard, User,
  TrendingUp, AlertCircle, BookOpen, Calculator, ListTree, Receipt, Scale, Layers, CalendarCheck2,
  MessageSquare,
} from "lucide-react";
import type { NavItem } from "@/components/AppSidebar";

export const superAdminNav: NavItem[] = [
  { label: "Dashboard", to: "/superadmin", icon: LayoutDashboard },
  { label: "Admins", to: "/superadmin/tenants", icon: Building2 },
  { label: "Create Admin", to: "/superadmin/create", icon: UserCog },
  { label: "Subscription Payments", shortLabel: "Payments", to: "/superadmin/payments", icon: Wallet },
  { label: "Reports", to: "/superadmin/reports", icon: BarChart3 },
  { label: "Enquiries", to: "/superadmin/contact-enquiries", icon: MessageSquare },
];

export const adminNav: NavItem[] = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard },
  {
    label: "Sales & Billing", to: "/admin/sales-billing", icon: ShoppingBag,
    children: [
      { label: "Customers", to: "/admin/customers", icon: Users },
      { label: "Sales", to: "/sales", icon: ShoppingBag },
      { label: "Payments", to: "/admin/payments", icon: Wallet },
      { label: "Invoices", to: "/admin/invoices", icon: IndianRupee },
      { label: "Monthly Invoice", shortLabel: "Invoice", to: "/admin/bulk-delivery", icon: CalendarCheck2 },
    ],
  },
  {
    label: "Reports", to: "/admin/reports", icon: BarChart3,
    children: [
      { label: "Deliveries", to: "/admin/reports/deliveries", icon: TrendingUp },
      { label: "Outstanding", to: "/admin/reports/outstanding", icon: AlertCircle },
      { label: "Customer Ledger", to: "/admin/reports/ledger", icon: BookOpen },
    ],
  },
  {
    label: "Financial Reports", shortLabel: "Financial", to: "/admin/accounting", icon: Calculator,
    children: [
      { label: "Account Heads", shortLabel: "Heads", to: "/admin/accounting/account-heads", icon: ListTree },
      { label: "Vouchers", to: "/admin/accounting/vouchers", icon: Receipt },
      { label: "Ledger", to: "/admin/accounting/ledger", icon: BookOpen },
      { label: "Trial Balance", shortLabel: "Trial Bal.", to: "/admin/accounting/trial-balance", icon: Scale },
      { label: "Profit & Loss", shortLabel: "P & L", to: "/admin/accounting/pnl", icon: TrendingUp },
      { label: "Balance Sheet", shortLabel: "Bal. Sheet", to: "/admin/accounting/balance-sheet", icon: Layers },
    ],
  },
  {
    label: "Masters", to: "/admin/masters", icon: Package,
    children: [
      { label: "Products", to: "/admin/products", icon: Package },
      { label: "Delivery Boys", shortLabel: "Delivery", to: "/admin/delivery-boys", icon: Truck },
      { label: "Routes", to: "/admin/routes", icon: MapPin },
    ],
  },
  {
    label: "Settings", to: "/admin/settings", icon: UserCog,
    children: [
      { label: "Subscription", shortLabel: "Plan", to: "/admin/subscription", icon: CreditCard },
      { label: "Profile", to: "/admin/profile", icon: User },
    ],
  },
];

export const deliveryNav: NavItem[] = [
  { label: "Today", to: "/delivery", icon: LayoutDashboard },
  { label: "Stops", to: "/delivery/queue", icon: MapPin },
  { label: "Sales", to: "/sales", icon: ShoppingBag },
  { label: "Customer Ledger", shortLabel: "Ledger", to: "/admin/reports/ledger", icon: BookOpen },
  { label: "Walk-in", to: "/sales/walk-in", icon: Zap },
  { label: "History", to: "/delivery/history", icon: ClipboardList },
];
