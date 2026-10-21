import { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "./DashboardShell";
import type { NavItem } from "./AppSidebar";
import { adminNav } from "@/lib/nav";
import { adminApi } from "@/lib/api-admin";

type Props = {
  roleLabel: string;
  roleSubtitle: string;
  user?: { name: string; role: string } | null;
  title?: string;
  subtitle?: string;
  /** When provided (e.g. deliveryNav for the sales pages), bypasses the
   *  profile-based filtering and uses the supplied items directly. */
  items?: NavItem[];
  children: ReactNode;
};

export function AdminDashboardShell({ items: overrideItems, ...props }: Props) {
  const { data } = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => adminApi.profile(),
    staleTime: 5 * 60_000,
    enabled: !overrideItems,
  });

  const navItems: NavItem[] = overrideItems ?? (() => {
    const deliveryBoyEnabled = data?.delivery_boy_feature_enabled !== false;
    const bulkEnabled = data?.bulk_monthly_delivery_enabled === true;
    return adminNav.filter((item) => {
      if (item.to === "/admin/delivery-boys" && !deliveryBoyEnabled) return false;
      if (item.to === "/admin/bulk-delivery" && !bulkEnabled) return false;
      return true;
    });
  })();

  return <DashboardShell {...props} title={props.title ?? ""} items={navItems} />;
}
