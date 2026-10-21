import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api-admin";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, GripVertical, ListOrdered } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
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
      className={`flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm ${
        isDragging ? "opacity-50 ring-2 ring-primary relative z-10" : ""
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary rounded p-1 text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-5 w-5" />
      </div>
      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground shrink-0">
        {index + 1}
      </div>
      <div className="flex-1 overflow-hidden">
        <p className="truncate font-semibold text-sm">{customer.name ?? "—"}</p>
        <p className="truncate text-xs text-muted-foreground">{customer.area ?? "No area"} • {customer.phone ?? "No phone"}</p>
      </div>
    </div>
  );
}

export function ArrangeCustomersDialog({ routeId, routeName }: { routeId: number; routeName: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CustomerDto[]>([]);
  const qc = useQueryClient();

  const customersQ = useQuery({
    queryKey: ["admin", "route", routeId, "customers"],
    queryFn: () => adminApi.listCustomers({ route_id: routeId, page_size: 500 }),
    enabled: open,
  });

  // Sync state when data is loaded
  useEffect(() => {
    if (customersQ.data?.items) {
      setItems(customersQ.data.items);
    }
  }, [customersQ.data]);

  const reorderM = useMutation({
    mutationFn: (customerIds: number[]) => adminApi.reorderRouteCustomers(routeId, customerIds),
    onSuccess: () => {
      toast.success("Route sequence saved successfully");
      qc.invalidateQueries({ queryKey: ["admin", "route", routeId, "customers"] });
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save route sequence"),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`Arrange ${routeName}`}>
          <ListOrdered className="mr-1 h-4 w-4" /> Sequence
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Arrange Route: {routeName}</DialogTitle>
          <DialogDescription>
            Drag and drop customers to set their delivery sequence.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 min-h-[300px]">
          {customersQ.isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground p-8">
              <ListOrdered className="h-8 w-8 mb-4 opacity-50" />
              <p>No customers assigned to this route.</p>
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
                <div className="space-y-2 px-1">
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

        <DialogFooter className="mt-auto pt-4 border-t border-border">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={reorderM.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={reorderM.isPending || items.length === 0}>
            {reorderM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Sequence
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
