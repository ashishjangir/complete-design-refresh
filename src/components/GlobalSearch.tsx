import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Search, X, Loader2, User, FileText, Clock, Trash2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { adminApi } from "@/lib/api-admin";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { CustomerDto, InvoiceDto } from "@/lib/api-types";
import type { ListQuery } from "@/lib/api-admin";
import { PAGE_INDEX, type AppRole, type PageEntry } from "@/config/search-index";

// ── Types ──────────────────────────────────────────────────────────────────────
const STORAGE_KEY = "siptrack_recent_items";
const MAX_RECENT = 6;

type RecentItem = {
  type: "customer" | "invoice" | "page";
  id: string;
  name: string;
  subtitle: string;
  path: string;
  ts: number;
};



function matchPages(q: string, role: AppRole | null): PageEntry[] {
  const lower = q.toLowerCase().trim();
  if (!lower) return [];
  const roleFiltered = role ? PAGE_INDEX.filter((p) => p.roles.includes(role)) : [];
  return roleFiltered
    .filter(
      (p) =>
        p.label.toLowerCase().includes(lower) ||
        p.description.toLowerCase().includes(lower) ||
        p.keywords.some((k) => k.includes(lower)),
    )
    .slice(0, 5);
}

// ── Recent helpers ─────────────────────────────────────────────────────────────
function loadRecent(): RecentItem[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"); } catch { return []; }
}
function saveRecent(items: RecentItem[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
}
function pushRecent(item: Omit<RecentItem, "ts">) {
  const existing = loadRecent().filter((r) => r.path !== item.path);
  saveRecent([{ ...item, ts: Date.now() }, ...existing].slice(0, MAX_RECENT));
}

// ── Component ──────────────────────────────────────────────────────────────────
interface Props {
  mode?: "desktop" | "overlay";
  onClose?: () => void;
  autoFocus?: boolean;
  /** Increment this from the parent to programmatically focus + open the search (⌘K). */
  focusTrigger?: number;
}

export function GlobalSearch({ mode = "desktop", onClose, autoFocus, focusTrigger }: Props) {
  const navigate = useNavigate();
  const { role } = useAuth();
  const appRole = (role as AppRole | null);
  const isAdmin = appRole === "Admin";

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [highlightIdx, setHighlightIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Map from flat index → DOM element for keyboard scroll-into-view
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  // Flat list of select callbacks rebuilt each render (stored in ref to avoid stale closures in keydown)
  const selectActionsRef = useRef<Array<() => void>>([]);

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  // React to ⌘K trigger from parent
  useEffect(() => {
    if (focusTrigger === undefined || focusTrigger === 0) return;
    inputRef.current?.focus();
    setOpen(true);
  }, [focusTrigger]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 600);
    return () => clearTimeout(t);
  }, [query]);

  // Reset highlight when query or open state changes
  useEffect(() => { setHighlightIdx(-1); }, [debouncedQuery, open]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const refreshRecent = useCallback(() => setRecent(loadRecent()), []);

  const enabled = debouncedQuery.length >= 2;

  // Only query APIs for Admin (SuperAdmin/DeliveryBoy use different or no APIs)
  const customersQ = useQuery({
    queryKey: ["globalSearch", "customers", debouncedQuery],
    queryFn: () => adminApi.listCustomers({ search: debouncedQuery, page_size: 5 } as ListQuery),
    enabled: enabled && isAdmin,
    staleTime: 30_000,
  });

  const invoicesQ = useQuery({
    queryKey: ["globalSearch", "invoices", debouncedQuery],
    queryFn: () => adminApi.listInvoices({ search: debouncedQuery, page_size: 5 } as ListQuery),
    enabled: enabled && isAdmin,
    staleTime: 30_000,
  });

  const customers: CustomerDto[] = customersQ.data?.items ?? [];
  const invoices: InvoiceDto[] = invoicesQ.data?.items ?? [];
  const isLoading = enabled && isAdmin && (customersQ.isFetching || invoicesQ.isFetching);

  const matchedPages = useMemo(() => matchPages(debouncedQuery, appRole), [debouncedQuery, appRole]);

  const hasResults = matchedPages.length > 0 || customers.length > 0 || invoices.length > 0;
  const showRecent = open && !enabled && recent.length > 0;
  const showSearch = open && enabled;
  const showDropdown = showRecent || showSearch;

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightIdx >= 0) {
      itemRefs.current.get(highlightIdx)?.scrollIntoView({ block: "nearest" });
    }
  }, [highlightIdx]);

  function goTo(path: string, item?: Omit<RecentItem, "ts" | "path">) {
    if (item) { pushRecent({ ...item, path }); setRecent(loadRecent()); }
    navigate({ to: path as never });
    setQuery(""); setDebouncedQuery(""); setOpen(false); setHighlightIdx(-1);
    onClose?.();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!showDropdown) return;
    const total = selectActionsRef.current.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((i) => (i + 1) % total);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((i) => (i - 1 + total) % total);
    } else if (e.key === "Enter" && highlightIdx >= 0) {
      e.preventDefault();
      selectActionsRef.current[highlightIdx]?.();
    } else if (e.key === "Escape") {
      setOpen(false); setHighlightIdx(-1); onClose?.();
    }
  }

  function clear() {
    setQuery(""); setDebouncedQuery(""); setOpen(false); setHighlightIdx(-1);
    inputRef.current?.focus();
  }

  function clearRecent() { saveRecent([]); setRecent([]); }
  function handleFocus() { refreshRecent(); setOpen(true); }

  // Helper: register item at flat index
  let _flatIdx = 0;
  selectActionsRef.current = [];
  itemRefs.current = new Map();

  function itemProps(action: () => void): {
    ref: (el: HTMLButtonElement | null) => void;
    "data-highlighted": boolean;
    className?: string;
  } {
    const idx = _flatIdx++;
    selectActionsRef.current[idx] = action;
    return {
      ref: (el) => { if (el) itemRefs.current.set(idx, el); else itemRefs.current.delete(idx); },
      "data-highlighted": idx === highlightIdx,
    };
  }

  const highlightCls = "bg-accent";

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder="Search pages, customers, invoices…"
          className={cn(
            "h-9 pl-9 bg-secondary border-transparent focus-visible:bg-card",
            mode === "desktop" ? "w-56 pr-14" : "w-full text-base pr-8",
          )}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          role="combobox"
        />
        {/* ⌘K badge (desktop, no query) or clear button */}
        {!query && mode === "desktop" ? (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:flex">
            <span className="text-[11px]">⌘</span>K
          </kbd>
        ) : query ? (
          <button onClick={clear} aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          className={cn(
            "absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover shadow-xl overflow-hidden",
            "max-h-[70vh] overflow-y-auto",
            mode === "desktop" ? "w-80" : "w-full",
          )}
        >
          {/* ── Recent ────────────────────────────────────────────────────── */}
          {showRecent && (
            <section>
              <div className="sticky top-0 flex items-center justify-between px-3 py-1.5 bg-muted/60 backdrop-blur-sm border-b border-border">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Recent</span>
                <button onClick={clearRecent} className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              </div>
              {recent.map((r) => {
                const pageEntry = PAGE_INDEX.find((p) => p.path === r.path);
                const PageIcon = pageEntry?.icon;
                const action = () => goTo(r.path);
                const ip = itemProps(action);
                return (
                  <button key={r.path} ref={ip.ref} onClick={action}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors", ip["data-highlighted"] && highlightCls)}>
                    <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      r.type === "customer" ? "bg-primary/10 text-primary" :
                      r.type === "page" ? "bg-violet-500/10 text-violet-600" :
                      "bg-blue-500/10 text-blue-600")}>
                      {r.type === "customer" ? <User className="h-4 w-4" /> :
                       r.type === "page" && PageIcon ? <PageIcon className="h-4 w-4" /> :
                       <FileText className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm truncate">{r.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{r.subtitle}</div>
                    </div>
                    <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                  </button>
                );
              })}
            </section>
          )}

          {/* ── Pages ─────────────────────────────────────────────────────── */}
          {showSearch && matchedPages.length > 0 && (
            <section>
              <div className="sticky top-0 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted/60 backdrop-blur-sm border-b border-border">
                Pages
              </div>
              {matchedPages.map((p) => {
                const Icon = p.icon;
                const action = () => goTo(p.path, { type: "page", id: p.path, name: p.label, subtitle: p.description });
                const ip = itemProps(action);
                return (
                  <button key={p.path} ref={ip.ref} onClick={action}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors", ip["data-highlighted"] && highlightCls)}>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/10 text-violet-600">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm truncate">{p.label}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{p.description}</div>
                    </div>
                    <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Page</span>
                  </button>
                );
              })}
            </section>
          )}

          {/* ── Loading ────────────────────────────────────────────────────── */}
          {showSearch && isLoading && matchedPages.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-5 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching…
            </div>
          )}

          {/* ── No results ────────────────────────────────────────────────── */}
          {showSearch && !isLoading && !hasResults && (
            <div className="py-7 text-center text-sm text-muted-foreground">
              No results for <span className="font-medium text-foreground">"{debouncedQuery}"</span>
            </div>
          )}

          {/* ── Customers (Admin only) ─────────────────────────────────────── */}
          {showSearch && !isLoading && customers.length > 0 && (
            <section className={matchedPages.length > 0 ? "border-t border-border" : ""}>
              <div className="sticky top-0 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted/60 backdrop-blur-sm border-b border-border">
                Customers
              </div>
              {customers.map((c) => {
                const action = () => goTo(`/admin/customers/${c.id ?? c.db_id}`, {
                  type: "customer", id: c.id ?? String(c.db_id),
                  name: c.name ?? "Customer",
                  subtitle: [c.phone, c.area].filter(Boolean).join(" · "),
                });
                const ip = itemProps(action);
                return (
                  <button key={c.db_id} ref={ip.ref} onClick={action}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors", ip["data-highlighted"] && highlightCls)}>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm truncate">{c.name ?? "—"}</div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {c.phone}{c.area ? ` · ${c.area}` : ""}{c.route ? ` · ${c.route}` : ""}
                      </div>
                    </div>
                    {!c.is_active && (
                      <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">Inactive</span>
                    )}
                  </button>
                );
              })}
            </section>
          )}

          {/* ── Invoices (Admin only) ──────────────────────────────────────── */}
          {showSearch && !isLoading && invoices.length > 0 && (
            <section className={matchedPages.length > 0 || customers.length > 0 ? "border-t border-border" : ""}>
              <div className="sticky top-0 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted/60 backdrop-blur-sm border-b border-border">
                Invoices
              </div>
              {invoices.map((inv) => {
                const action = () => goTo(`/admin/invoices/${inv.id ?? inv.db_id}`, {
                  type: "invoice", id: inv.id ?? String(inv.db_id),
                  name: inv.customer_name ?? inv.customer_id ?? "Invoice",
                  subtitle: `${inv.id} · ${inv.month_label ?? inv.month}`,
                });
                const ip = itemProps(action);
                return (
                  <button key={inv.db_id} ref={ip.ref} onClick={action}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors", ip["data-highlighted"] && highlightCls)}>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm truncate">{inv.customer_name ?? inv.customer_id ?? "—"}</div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate">
                        {inv.id} · {inv.month_label ?? inv.month}
                      </div>
                    </div>
                    {inv.status && (
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        inv.status === "Paid" ? "bg-green-500/10 text-green-700" :
                        inv.status === "Partial" ? "bg-blue-500/10 text-blue-700" :
                        inv.status === "Pending" ? "bg-amber-500/10 text-amber-700" :
                        "bg-destructive/10 text-destructive")}>
                        {inv.status}
                      </span>
                    )}
                  </button>
                );
              })}
            </section>
          )}

          {/* ── Keyboard hint ─────────────────────────────────────────────── */}
          {showDropdown && selectActionsRef.current.length > 0 && (
            <div className="border-t border-border px-3 py-2 flex items-center gap-3 text-[10px] text-muted-foreground bg-muted/30">
              <span><kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono">↑↓</kbd> navigate</span>
              <span><kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono">↵</kbd> open</span>
              <span><kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono">Esc</kbd> close</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
