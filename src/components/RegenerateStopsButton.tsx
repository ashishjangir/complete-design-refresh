import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api-admin";
import { todayIndiaISO } from "@/lib/utils";

type Props = {
  /** Optional default label override (e.g. "Regenerate today's stops"). */
  label?: string;
  /** Optional button variant. */
  variant?: "default" | "outline" | "secondary" | "ghost";
  /** Optional button size. */
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
};

export function RegenerateStopsButton({
  label = "Regenerate stops",
  variant = "outline",
  size = "sm",
  className,
}: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<string>(todayIndiaISO());

  const m = useMutation({
    mutationFn: (d: string) => adminApi.regenerateDeliveryStops(d),
    onSuccess: async () => {
      toast.success("Delivery stops regenerated", {
        description: `Stops refreshed for ${date}.`,
      });
      // Refresh anything that depends on stops.
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["delivery", "stops"] }),
        qc.invalidateQueries({ queryKey: ["delivery", "today"] }),
        qc.invalidateQueries({ queryKey: ["admin", "delivery-stops"] }),
        qc.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      ]);
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <RefreshCcw className="mr-1.5 h-4 w-4" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Regenerate delivery stops</DialogTitle>
          <DialogDescription>
            Recreate today&apos;s stops from current customer subscriptions.
            Use this after adding a customer, changing a subscription, or
            assigning a route. Existing pending stops are refreshed; delivered
            and skipped stops are kept as-is.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="regen-date">Date</Label>
          <DateInput
            id="regen-date"
            value={date}
            onChange={(v) => setDate(v || todayIndiaISO())}
          />
          <p className="text-xs text-muted-foreground">
            Defaults to today (India time).
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={m.isPending}
          >
            Cancel
          </Button>
          <Button onClick={() => m.mutate(date)} disabled={m.isPending}>
            {m.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Regenerate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
