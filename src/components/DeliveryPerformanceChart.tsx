import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api-admin";

function last6MonthsRange() {
  const now = new Date();
  const to = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()).padStart(2, "0")}`;
  const from6 = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const from = `${from6.getFullYear()}-${String(from6.getMonth() + 1).padStart(2, "0")}-01`;
  return { from, to };
}

function monthKeyFromDate(date: string) {
  return date?.slice(0, 7) ?? "unknown";
}

function shortMonth(monthKey: string) {
  const [y, m] = monthKey.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function fmtINR(v: number) {
  if (v >= 100_000) return `₹${(v / 100_000).toFixed(1)}L`;
  if (v >= 1_000) return `₹${(v / 1_000).toFixed(0)}K`;
  return `₹${v}`;
}

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-lg">
      <div className="mb-2 font-semibold">{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-semibold">
            {p.name === "Revenue" ? `₹${Number(p.value).toLocaleString("en-IN")}` : p.value.toLocaleString("en-IN")}
          </span>
        </div>
      ))}
    </div>
  );
};

export function DeliveryPerformanceChart() {
  const { from, to } = useMemo(() => last6MonthsRange(), []);

  const reportQ = useQuery({
    queryKey: ["admin", "deliveries-report", "trend", from, to],
    queryFn: () => adminApi.deliveriesReport({ from, to, page_size: 1000 }),
    staleTime: 5 * 60_000,
  });

  const chartData = useMemo(() => {
    const items = reportQ.data?.items ?? [];
    const map = new Map<string, { stops: number; qty: number; amount: number }>();

    for (const row of items) {
      const key = monthKeyFromDate(row.date);
      const acc = map.get(key) ?? { stops: 0, qty: 0, amount: 0 };
      acc.stops += Number(row.stops ?? 0);
      acc.qty += Number(row.delivered_qty ?? 0);
      acc.amount += Number(row.amount ?? 0);
      map.set(key, acc);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, vals]) => ({
        month: shortMonth(month),
        Stops: vals.stops,
        "Qty Delivered": Math.round(vals.qty * 10) / 10,
        Revenue: Math.round(vals.amount),
      }));
  }, [reportQ.data]);

  const isEmpty = !reportQ.isLoading && chartData.length === 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="mb-5">
        <h3 className="text-base font-semibold">Delivery volume</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Stops completed & revenue · last 6 months
        </p>
      </div>

      {reportQ.isLoading ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : isEmpty ? (
        <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
          No delivery data for the last 6 months.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={chartData} barCategoryGap="35%">
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              width={36}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tickFormatter={fmtINR}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
            />
            <Bar yAxisId="left" dataKey="Stops" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="left" dataKey="Qty Delivered" fill="#a78bfa" radius={[4, 4, 0, 0]} />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="Revenue"
              stroke="#22c55e"
              strokeWidth={2}
              dot={{ r: 3, fill: "#22c55e" }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
