import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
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

function shortMonth(monthKey: string | null) {
  if (!monthKey) return "—";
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
            ₹{Number(p.value).toLocaleString("en-IN")}
          </span>
        </div>
      ))}
    </div>
  );
};

export function CollectionTrendChart() {
  const { from, to } = useMemo(() => last6MonthsRange(), []);

  const invoicesQ = useQuery({
    queryKey: ["admin", "invoices", "trend", from, to],
    queryFn: () => adminApi.listInvoices({ from, to, page_size: 500 }),
    staleTime: 5 * 60_000,
  });

  const chartData = useMemo(() => {
    const items = invoicesQ.data?.items ?? [];
    const map = new Map<string, { billed: number; collected: number; outstanding: number }>();

    for (const inv of items) {
      const key = inv.month ?? "unknown";
      const row = map.get(key) ?? { billed: 0, collected: 0, outstanding: 0 };
      row.billed += Number(inv.billed ?? 0);
      row.collected += Number(inv.paid ?? 0);
      row.outstanding += Number(inv.outstanding ?? 0);
      map.set(key, row);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, vals]) => ({
        month: shortMonth(month),
        Billed: Math.round(vals.billed),
        Collected: Math.round(vals.collected),
        Outstanding: Math.round(vals.outstanding),
      }));
  }, [invoicesQ.data]);

  const isEmpty = !invoicesQ.isLoading && chartData.length === 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-2 mb-5">
        <div>
          <h3 className="text-base font-semibold">Monthly collection trend</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Billed vs collected vs outstanding · last 6 months
          </p>
        </div>
      </div>

      {invoicesQ.isLoading ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : isEmpty ? (
        <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
          No invoice data for the last 6 months.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} barCategoryGap="30%" barGap={3}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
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
            <Bar dataKey="Billed" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Collected" fill="#22c55e" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Outstanding" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
