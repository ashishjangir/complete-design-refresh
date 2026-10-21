import { useState, useEffect, useRef, useMemo, type ReactNode } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { AppSidebar, type NavItem } from "./AppSidebar";
import { AppTopbar } from "./AppTopbar";
import { AdminSubscriptionBanner } from "./AdminSubscriptionBanner";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";


type Props = {
  roleLabel: string;
  roleSubtitle: string;
  items: NavItem[];
  /** Optional fixed user; when omitted the topbar reads from auth context. */
  user?: { name: string; role: string } | null;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

const PRIMARY_COUNT = 4;

export function DashboardShell({
  roleLabel,
  roleSubtitle,
  items,
  user,
  title,
  subtitle,
  children,
}: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  // Stores the destination to navigate to after the sheet fully closes.
  // useBackClose calls history.go(-1) when the sheet closes normally, which
  // fires an async popstate that would cancel any navigate() called synchronously
  // inside the onClick. So we defer navigation until moreOpen settles to false.
  const pendingNavTo = useRef<string | null>(null);
  useBackClose(moreOpen, () => setMoreOpen(false));

  useEffect(() => {
    if (!moreOpen && pendingNavTo.current) {
      const dest = pendingNavTo.current;
      pendingNavTo.current = null;
      // Small delay so history.go(-1) from useBackClose resolves before we push.
      const id = window.setTimeout(() => {
        navigate({ to: dest as never });
      }, 50);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [moreOpen, navigate]);

  // Sections for the More sheet.
  // Consecutive plain items share one unnamed grid section so they flow
  // correctly in a 3-column layout. Items with children get their own
  // labelled section rendered separately.
  type OverflowSection = {
    groupLabel?: string;
    groupIcon?: NavItem["icon"];
    tiles: { label: string; to: string; icon: NavItem["icon"] }[];
  };

  const { needsMore, primary, overflowSections } = useMemo(() => {
    const flatItems: NavItem[] = [];
    items.forEach((it) => {
      if (it.children && it.children.length > 0) {
        it.children.forEach((child) => {
          flatItems.push(child);
        });
      } else {
        flatItems.push(it);
      }
    });

    const isAdmin = flatItems.some((it) => it.to === "/admin");
    const preferredPaths = ["/admin", "/sales", "/admin/payments", "/admin/invoices"];
    
    const sortedFlatItems = isAdmin 
      ? [
          ...flatItems.filter((it) => preferredPaths.includes(it.to)).sort((a, b) => preferredPaths.indexOf(a.to) - preferredPaths.indexOf(b.to)),
          ...flatItems.filter((it) => !preferredPaths.includes(it.to))
        ]
      : flatItems;

    const needsMore = sortedFlatItems.length > PRIMARY_COUNT + 1;
    const primary = needsMore ? sortedFlatItems.slice(0, PRIMARY_COUNT) : sortedFlatItems.slice(0, 5);
    
    // Include items that are past the primary count, OR any item that has children (so full groups are always accessible in the More menu)
    const overflowRaw = needsMore 
      ? items.filter((it, i) => i >= PRIMARY_COUNT || (it.children && it.children.length > 0))
      : [];

    const overflowSections: OverflowSection[] = [];
    let plainBucket: OverflowSection["tiles"] = [];
    for (const it of overflowRaw) {
      if (it.children && it.children.length > 0) {
        if (plainBucket.length > 0) {
          overflowSections.push({ tiles: plainBucket });
          plainBucket = [];
        }
        overflowSections.push({ groupLabel: it.label, groupIcon: it.icon, tiles: it.children });
      } else {
        plainBucket.push(it);
      }
    }
    if (plainBucket.length > 0) overflowSections.push({ tiles: plainBucket });

    return { flatItems, needsMore, primary, overflowSections };
  }, [items]);

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background">
      <AppSidebar
        roleLabel={roleLabel}
        roleSubtitle={roleSubtitle}
        items={items}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar title={title} subtitle={subtitle} user={user} />
        {/* Bottom padding makes room for the fixed mobile nav + iPhone home bar. */}
        <main
          className="flex-1 px-4 py-5 md:px-8 md:py-8 lg:pb-8"
          style={{
            paddingBottom: "calc(5.25rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <AdminSubscriptionBanner />
          {children}
        </main>

        {/* Mobile bottom navigation — looks/feels like native iOS / Android. */}
        <nav
          aria-label="Primary"
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-xl lg:hidden",
            "shadow-[0_-2px_12px_rgba(0,0,0,0.04)]",
          )}
          style={{
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
            paddingLeft: "env(safe-area-inset-left, 0px)",
            paddingRight: "env(safe-area-inset-right, 0px)",
          }}
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${needsMore ? 5 : primary.length}, minmax(0, 1fr))`,
            }}
          >
            {primary.map((it) => {
              const active = location.pathname === it.to || 
                (!["/admin", "/superadmin", "/delivery"].includes(it.to) && location.pathname.startsWith(it.to + "/"));
              const Icon = it.icon;
              return (
                <Link
                  key={it.to}
                  to={it.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors",
                    active ? "text-primary" : "text-muted-foreground active:text-foreground",
                  )}
                >
                  {active && (
                    <span
                      aria-hidden
                      className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary"
                    />
                  )}
                  <span
                    className={cn(
                      "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                      active ? "bg-primary/10" : "bg-transparent",
                    )}
                  >
                    <Icon className="h-[22px] w-[22px]" />
                  </span>
                  <span className="truncate max-w-full px-1 leading-none">
                    {it.shortLabel ?? it.label}
                  </span>
                </Link>
              );
            })}
            {needsMore && (
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors",
                  overflowSections.some((s) =>
                    s.tiles.some((t) => location.pathname.startsWith(t.to))
                  )
                    ? "text-primary"
                    : "text-muted-foreground active:text-foreground",
                )}
                aria-label="More navigation options"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full">
                  <MoreHorizontal className="h-[22px] w-[22px]" />
                </span>
                <span className="truncate max-w-[68px] leading-none">More</span>
              </button>
            )}
          </div>
        </nav>

        {needsMore && (
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetContent
              side="bottom"
              className="lg:hidden rounded-t-3xl border-t-0 max-h-[85dvh] overflow-y-auto"
              style={{
                paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
              }}
            >
              <SheetHeader>
                <SheetTitle className="text-left">More</SheetTitle>
              </SheetHeader>
              <div className="mt-2 space-y-4">
                {overflowSections.map((section, si) => (
                  <div key={si}>
                    {section.groupLabel && (
                      <div className="mb-1.5 flex items-center gap-1.5 px-0.5">
                        {section.groupIcon && (
                          <section.groupIcon className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {section.groupLabel}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {section.tiles.map((it) => {
                        const active = location.pathname.startsWith(it.to);
                        const Icon = it.icon;
                        return (
                          <button
                            key={it.to}
                            type="button"
                            onClick={() => {
                              pendingNavTo.current = it.to;
                              setMoreOpen(false);
                            }}
                            className={cn(
                              "touch-press flex flex-col items-center justify-center gap-2 rounded-2xl border bg-card px-2 py-5 text-xs font-medium transition-colors",
                              active
                                ? "border-primary/40 bg-primary/5 text-primary"
                                : "border-border text-foreground hover:bg-secondary",
                            )}
                          >
                            <span className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-xl",
                              active ? "bg-primary/10 text-primary" : "bg-secondary text-foreground",
                            )}>
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="text-center leading-tight">{it.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </div>
  );
}
