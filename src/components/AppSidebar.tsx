import { Link, useLocation } from "@tanstack/react-router";
import { Truck, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type NavItem = {
  label: string;
  shortLabel?: string;
  to: string;
  icon: LucideIcon;
  children?: { label: string; shortLabel?: string; to: string; icon: LucideIcon }[];
};

type Props = {
  roleLabel: string;
  roleSubtitle: string;
  items: NavItem[];
};

const itemBase =
  "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap";
const itemActive =
  "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-[var(--shadow-glow)]";
const itemIdle =
  "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

/** Desktop horizontal navigation bar (mobile uses the bottom nav). */
export function AppSidebar({ roleLabel, roleSubtitle, items }: Props) {
  const location = useLocation();

  return (
    <div className="hidden lg:block border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-6 px-8 py-2">

        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {items.map((it) => {
            const Icon = it.icon;
            if (it.children && it.children.length > 0) {
              const groupActive = it.children.some((c) => location.pathname.startsWith(c.to));
              return (
                <DropdownMenu key={it.to}>
                  <DropdownMenuTrigger className={cn(itemBase, "outline-none", groupActive ? itemActive : itemIdle)}>
                    <Icon className="h-4 w-4" />
                    {it.label}
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-56 rounded-2xl p-1.5">
                    {it.children.map((child) => {
                      const ChildIcon = child.icon;
                      const active = location.pathname === child.to;
                      return (
                        <DropdownMenuItem key={child.to} asChild>
                          <Link
                            to={child.to}
                            className={cn(
                              "flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2",
                              active && "bg-primary text-primary-foreground",
                            )}
                          >
                            <ChildIcon className="h-4 w-4" />
                            {child.label}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }
            const active = location.pathname === it.to;
            return (
              <Link key={it.to} to={it.to} className={cn(itemBase, active ? itemActive : itemIdle)}>
                <Icon className="h-4 w-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
