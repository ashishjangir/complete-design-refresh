import { Link, useLocation } from "@tanstack/react-router";
import { Truck, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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

const COLLAPSED_KEY = "sidebar_collapsed";

export function AppSidebar({ roleLabel, roleSubtitle, items }: Props) {
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === "true"; } catch { return false; }
  });

  useEffect(() => {
    try { localStorage.setItem(COLLAPSED_KEY, String(collapsed)); } catch { /* ignore */ }
  }, [collapsed]);

  const defaultOpen = items.reduce<Record<string, boolean>>((acc, it) => {
    if (it.children) {
      acc[it.to] = it.children.some((c) => location.pathname.startsWith(c.to));
    }
    return acc;
  }, {});
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(defaultOpen);

  function toggleGroup(to: string) {
    setOpenGroups((prev) => ({ ...prev, [to]: !prev[to] }));
  }

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={cn(
          "hidden lg:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200 ease-in-out",
          "sticky top-0 h-[100dvh]",
          collapsed ? "w-[60px]" : "w-64",
        )}
      >
        {/* Header / Logo */}
        <div
          className={cn(
            "flex items-center border-b border-sidebar-border",
            collapsed ? "justify-center px-0 py-5" : "gap-3 px-6 py-6",
          )}
        >
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-[var(--shadow-glow)]"
          >
            <Truck className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-success ring-2 ring-sidebar" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display text-lg font-extrabold tracking-tight text-sidebar-accent-foreground">SipTrack</div>
              <div className="text-xs text-sidebar-foreground/60">{roleSubtitle}</div>
            </div>
          )}
        </div>

        {/* Section label */}
        {!collapsed && (
          <div className="px-3 pt-4 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-foreground/50">
            {roleLabel}
          </div>
        )}
        {collapsed && <div className="pt-3" />}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto space-y-1 px-2">
          {items.map((it) => {
            const Icon = it.icon;

            if (it.children && it.children.length > 0) {
              const isGroupActive = it.children.some((c) => location.pathname.startsWith(c.to));
              const isOpen = !collapsed && (openGroups[it.to] ?? false);

              if (collapsed) {
                // In collapsed mode, show the first active child or the group icon
                const activeChild = it.children.find((c) => location.pathname.startsWith(c.to));
                const ActiveIcon = activeChild?.icon ?? Icon;
                return (
                  <Tooltip key={it.to}>
                    <TooltipTrigger asChild>
                      <Link
                        to={it.children[0]?.to || ""}
                        className={cn(
                          "flex h-10 w-full items-center justify-center rounded-lg transition-colors",
                          isGroupActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-[var(--shadow-glow)]"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        )}
                      >
                        <ActiveIcon className="h-4 w-4" />
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {it.label}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <div key={it.to}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(it.to)}
                    className={cn(
                      "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isGroupActive
                        ? "text-sidebar-accent-foreground bg-sidebar-accent"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{it.label}</span>
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200",
                        isOpen ? "rotate-180" : "rotate-0",
                      )}
                    />
                  </button>

                  {isOpen && (
                    <div className="ml-3 mt-0.5 mb-1 space-y-0.5 border-l border-sidebar-border pl-3">
                      {it.children.map((child) => {
                        const ChildIcon = child.icon;
                        const childActive = location.pathname === child.to;
                        return (
                          <Link
                            key={child.to}
                            to={child.to}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                              childActive
                                ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-[var(--shadow-glow)]"
                                : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                            )}
                          >
                            <ChildIcon className="h-3.5 w-3.5" />
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const active = location.pathname === it.to;

            if (collapsed) {
              return (
                <Tooltip key={it.to}>
                  <TooltipTrigger asChild>
                    <Link
                      to={it.to}
                      className={cn(
                        "flex h-10 w-full items-center justify-center rounded-lg transition-colors",
                        active
                          ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-[var(--shadow-glow)]"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="font-medium">
                    {it.label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return (
              <Link
                key={it.to}
                to={it.to}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-[var(--shadow-glow)]"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>



        {/* Collapse toggle button */}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className={cn(
            "flex items-center border-t border-sidebar-border py-3 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            collapsed ? "justify-center px-0" : "gap-2 px-4",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span className="text-xs font-medium">Collapse</span>
            </>
          )}
        </button>
      </aside>
    </TooltipProvider>
  );
}
