// @ts-nocheck
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api-admin";
import { AdminDashboardShell } from "@/components/AdminDashboardShell";
import { Button } from "@/components/ui/button";
import { Loader2, GripVertical, ListOrdered, ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CustomerDto } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/admin/route-sequence/$routeId")({
  component: RouteSequencePage,
});

function SortableCustomerItem({ id, customer, index }: { id: string, customer: CustomerDto, index: number }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`grid grid-cols-[auto_60px_1fr_auto] items-center gap-4 border-b border-border bg-card p-4 transition-colors hover:bg-muted/30 last:border-0 ${
        isDragging ? "opacity-95 ring-1 ring-primary relative z-10 shadow-xl bg-accent/20" : ""
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        className="w-7 cursor-grab text-muted-foreground/40 hover:text-foreground active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-primary rounded p-1 flex items-center justify-center transition-colors touch-none"
      >
        <GripVertical className="h-5 w-5" />
      </div>
      <div className="text-center font-mono text-sm font-semibold text-foreground">
        {index + 1}
      </div>
      <div className="flex-1 overflow-hidden min-w-0 px-2">
        <p className="truncate font-medium text-sm text-foreground">{customer.name ?? "—"}</p>
        <p className="truncate text-xs text-muted-foreground mt-0.5">
          {customer.area ?? "No area"} • {customer.phone ?? "No phone"}
        </p>
      </div>
      <div className="text-right">
        <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-mono text-muted-foreground">
          {customer.id}
        </span>
      </div>
    </div>
  );
}

function RouteSequencePage() {
  const { routeId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const rId = Number(routeId);

  const [items, setItems] = useState<CustomerDto[]>([]);

  const routesQ = useQuery({
    queryKey: ["admin", "routes"],
    queryFn: () => adminApi.listRoutes(),
  });
  const routeName = routesQ.data?.items.find((r) => r.id === rId)?.name || `Route #${rId}`;

  const customersQ = useQuery({
    queryKey: ["admin", "route", rId, "customers"],
    queryFn: async () => {
      let page = 1;
      let allItems: any[] = [];
      while (true) {
        const res = await adminApi.listCustomers({ route_id: rId, page, page_size: 100 });
        if (res.items && res.items.length > 0) {
          allItems = allItems.concat(res.items);
        }
        if (!res.items || res.items.length < 100 || allItems.length >= res.total) {
          break;
        }
        page++;
      }
      return { items: allItems };
    },
  });

  useEffect(() => {
    if (customersQ.data?.items) {
      setItems(customersQ.data.items);
    }
  }, [customersQ.data]);

  const reorderM = useMutation({
    mutationFn: (customerIds: number[]) => adminApi.reorderRouteCustomers(rId, customerIds),
    onSuccess: () => {
      toast.success("Route sequence saved successfully");
      qc.invalidateQueries({ queryKey: ["admin", "route", rId, "customers"] });
      navigate({ to: "/admin/routes" });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save route sequence"),
  });

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: any) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.findIndex((item) => String(item.db_id) === String(active.id));
        const newIndex = items.findIndex((item) => String(item.db_id) === String(over.id));
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  function handleSave() {
    const sortedIds = items.map((i) => i.db_id);
    reorderM.mutate(sortedIds);
  }

  return (
    <AdminDashboardShell
      roleLabel={user?.tenant_name ?? "SipTrack"}
      roleSubtitle="Admin Console"
      title={`Sequence: ${routeName}`}
      subtitle="Arrange the delivery sequence for customers in this route."
    >
      <div className="flex flex-col h-full w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
          <Button variant="outline" asChild className="shrink-0 bg-background">
            <Link to="/admin/routes">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Routes
            </Link>
          </Button>
          <Button onClick={handleSave} disabled={reorderM.isPending || items.length === 0} className="shrink-0">
            {reorderM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Sequence
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)] overflow-hidden">
          {/* Table Header Look-alike */}
          <div className="grid grid-cols-[auto_60px_1fr_auto] items-center gap-4 bg-muted/30 p-4 text-xs font-semibold text-muted-foreground border-b border-border uppercase tracking-wider">
            <div className="w-7"></div>
            <div className="text-center">Seq</div>
            <div className="px-2">Customer Details</div>
            <div className="text-right">Code</div>
          </div>

          {/* List Content */}
          <div className="min-h-[400px]">
            {customersQ.isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-muted-foreground bg-accent/5">
                <ListOrdered className="h-12 w-12 mb-4 opacity-30" />
                <p className="text-lg font-medium">No customers assigned to this route.</p>
                <p className="text-sm opacity-80">Assign customers to this route first to arrange them.</p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={items.map((i) => String(i.db_id))}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col">
                    {items.map((customer, index) => (
                      <SortableCustomerItem
                        key={customer.db_id}
                        id={String(customer.db_id)}
                        customer={customer}
                        index={index}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      </div>
    </AdminDashboardShell>
  );
}
