import { PageSizeSelect } from "@/components/PageSizeSelect";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Search, Eye, Mail, Tag, Clock, MessageCircle, Loader2, Save } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { superAdminNav } from "@/lib/nav";
import { superadminApi } from "@/lib/api-superadmin";
import { toast } from "sonner";
import type { ContactEnquiryDto } from "@/lib/api-types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

export const Route = createFileRoute("/superadmin/contact-enquiries")({
  head: () => ({ meta: [{ title: "Enquiries · SipTrack" }] }),
  component: () => (
    <RoleGuard allow={["SuperAdmin"]}>
      <ContactEnquiriesPage />
    </RoleGuard>
  ),
});

function fmtDate(iso: string) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

const STATUS_COLORS: Record<string, string> = {
  Open: "bg-amber-100 text-amber-800",
  "In Progress": "bg-blue-100 text-blue-800",
  Closed: "bg-green-100 text-green-800",
};

function StatusChip({ status }: { status: string }) {
  const cls = STATUS_COLORS[status] ?? "bg-gray-100 text-gray-600";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

function ContactEnquiriesPage() {
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 600);
  const [status, setStatus] = useState("all");
  const [page, setPage]     = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selected, setSelected]   = useState<ContactEnquiryDto | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Editable fields in drawer
  const [editStatus, setEditStatus]       = useState("");
  const [editDiscussion, setEditDiscussion] = useState("");

  const enquiriesQ = useQuery({
    queryKey: ["superadmin", "enquiries", { search: debouncedSearch, status, page, pageSize }],
    queryFn: () => superadminApi.listEnquiries({
      search: debouncedSearch || undefined,
      status: status === "all" ? undefined : status,
      page,
      page_size: pageSize,
    }),
  });

  const items = enquiriesQ.data?.items ?? [];
  const total = enquiriesQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, (page - 1) * pageSize + items.length);

  const updateM = useMutation({
    mutationFn: ({ id, status, last_discussion }: { id: number; status: string; last_discussion: string }) =>
      superadminApi.updateEnquiry(id, { status, last_discussion }),
    onSuccess: (updated) => {
      toast.success("Enquiry updated");
      // Patch the selected item so the drawer reflects the new state immediately
      setSelected((prev) => prev ? { ...prev, status: updated.status, last_discussion: updated.last_discussion } : prev);
      qc.invalidateQueries({ queryKey: ["superadmin", "enquiries"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function openDetail(item: ContactEnquiryDto) {
    setSelected(item);
    setEditStatus(item.status);
    setEditDiscussion(item.last_discussion ?? "");
    setDrawerOpen(true);
  }

  // Sync edit fields if selected changes externally (e.g. after save)
  useEffect(() => {
    if (selected) {
      setEditStatus(selected.status);
      setEditDiscussion(selected.last_discussion ?? "");
    }
  }, [selected?.id]);

  function handleSave() {
    if (!selected) return;
    updateM.mutate({ id: selected.id, status: editStatus, last_discussion: editDiscussion });
  }

  function handleSearchChange(val: string) { setSearch(val); setPage(1); }
  function handleStatusChange(val: string) { setStatus(val); setPage(1); }

  return (
    <DashboardShell
      roleLabel="Platform"
      roleSubtitle="Super Admin Console"
      items={superAdminNav}
      title="Enquiries"
      subtitle="Contact messages from the public website"
    >
      {/* ── Filters ─────────────────────────────────────────────────────────── */}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search name, email, topic…"
            className="pl-9 rounded-xl"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <Select value={status} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-40 rounded-xl">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="Open">Open</SelectItem>
            <SelectItem value="In Progress">In Progress</SelectItem>
            <SelectItem value="Closed">Closed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── Table ───────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)] overflow-hidden">
        {enquiriesQ.isLoading ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-28 ml-auto" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No enquiries found.</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-5 py-3 text-left font-medium text-muted-foreground">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Email</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Topic</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Last Discussion</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Submitted</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-muted/20 cursor-pointer transition-colors"
                    onClick={() => openDetail(item)}
                  >
                    <td className="px-5 py-3.5 font-medium">{item.name}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">{item.email}</td>
                    <td className="px-4 py-3.5">{item.topic}</td>
                    <td className="px-4 py-3.5">
                      <StatusChip status={item.status} />
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground max-w-[180px]">
                      {item.last_discussion
                        ? <span className="line-clamp-1 text-xs">{item.last_discussion}</span>
                        : <span className="text-xs text-muted-foreground/50">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground text-xs whitespace-nowrap">{fmtDate(item.submitted_at)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 gap-1 text-xs"
                        onClick={(e) => { e.stopPropagation(); openDetail(item); }}
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-border">
              {items.map((item) => (
                <button
                  key={item.id}
                  className="w-full text-left px-4 py-4 hover:bg-muted/20 transition-colors"
                  onClick={() => openDetail(item)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium truncate">{item.name}</div>
                    <StatusChip status={item.status} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground truncate">{item.email}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{item.topic}</div>
                  {item.last_discussion && (
                    <div className="mt-1 text-xs text-muted-foreground line-clamp-1 italic">{item.last_discussion}</div>
                  )}
                  <div className="mt-1.5 text-xs text-muted-foreground/70">{fmtDate(item.submitted_at)}</div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Pagination ──────────────────────────────────────────────────────── */}
      {total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Showing {rangeStart}-{rangeEnd} of {total} · Page {page} of {totalPages}
          </span>
          <PageSizeSelect value={pageSize} onChange={(size) => { setPageSize(size); setPage(1); }} />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="rounded-lg" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="min-w-16 text-center font-medium text-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" className="rounded-lg" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* ── Detail drawer ───────────────────────────────────────────────────── */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selected && (
            <>
              <SheetHeader className="pb-4">
                <SheetTitle className="text-lg">Enquiry #{selected.id}</SheetTitle>
              </SheetHeader>

              <div className="space-y-5">
                {/* Status + timestamp */}
                <div className="flex items-center gap-2">
                  <StatusChip status={selected.status} />
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {fmtDate(selected.submitted_at)}
                  </span>
                </div>

                {/* Contact info */}
                <div className="rounded-xl border border-border divide-y divide-border">
                  <DetailRow icon={<Mail className="h-4 w-4 text-muted-foreground" />} label="Name">
                    {selected.name}
                  </DetailRow>
                  <DetailRow icon={<Mail className="h-4 w-4 text-muted-foreground" />} label="Email">
                    <a href={`mailto:${selected.email}`} className="text-primary hover:underline underline-offset-4">
                      {selected.email}
                    </a>
                  </DetailRow>
                  <DetailRow icon={<Tag className="h-4 w-4 text-muted-foreground" />} label="Topic">
                    {selected.topic}
                  </DetailRow>
                </div>

                {/* Full message */}
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Message</p>
                  <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm leading-relaxed whitespace-pre-wrap">
                    {selected.message}
                  </div>
                </div>

                {/* ── Editable follow-up section ──────────────────────────── */}
                <div className="rounded-xl border border-border p-4 space-y-4 bg-muted/10">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Follow-up</p>

                  <div className="space-y-1.5">
                    <Label htmlFor="eq-status">Status</Label>
                    <Select value={editStatus} onValueChange={setEditStatus}>
                      <SelectTrigger id="eq-status" className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="eq-discussion">Last Discussion / Commitment</Label>
                    <Textarea
                      id="eq-discussion"
                      rows={4}
                      className="rounded-xl resize-none"
                      placeholder="Called customer, shared pricing, and committed demo on Monday 11 AM."
                      value={editDiscussion}
                      onChange={(e) => setEditDiscussion(e.target.value)}
                    />
                  </div>

                  <Button
                    className="w-full rounded-xl gap-2"
                    disabled={updateM.isPending}
                    onClick={handleSave}
                  >
                    {updateM.isPending
                      ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                      : <><Save className="h-4 w-4" /> Save</>}
                  </Button>
                </div>

                {/* Quick reply buttons */}
                <div className="flex flex-col gap-2">
                  <Button
                    variant="outline" className="w-full rounded-xl gap-2"
                    onClick={() => window.open(`mailto:${selected.email}?subject=Re: ${encodeURIComponent(selected.topic)}`, "_blank")}
                  >
                    <Mail className="h-4 w-4" /> Reply via email
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full rounded-xl gap-2 text-green-700 border-green-200 hover:bg-green-50 hover:text-green-800"
                    onClick={() => {
                      const text = encodeURIComponent(
                        `Hi ${selected.name},\n\nThank you for reaching out to us regarding "${selected.topic}".\n\nWe're happy to help! Please let us know if you have any questions.\n\n— SipTrack Team`
                      );
                      window.open(`https://wa.me/919214003030?text=${text}`, "_blank");
                    }}
                  >
                    <MessageCircle className="h-4 w-4" /> Reply via WhatsApp
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </DashboardShell>
  );
}

function DetailRow({
  icon, label, children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
        <p className="text-sm font-medium break-words">{children}</p>
      </div>
    </div>
  );
}
