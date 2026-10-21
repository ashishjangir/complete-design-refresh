import { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, localDateStr } from "@/lib/utils";

export type DateRange = { from?: Date; to?: Date };

export type FilterState = {
  search: string;
  status: string;
  range: DateRange;
};

export const ALL = "all";

type Props = {
  value: FilterState;
  onChange: (next: FilterState) => void;
  statusOptions: { value: string; label: string }[];
  searchPlaceholder?: string;
  rightSlot?: React.ReactNode;
  hideDateRange?: boolean;
  extraSlot?: React.ReactNode;
};

export const initialFilterState: FilterState = {
  search: "",
  status: ALL,
  range: {},
};

const DEBOUNCE_MS = 500;

export function FilterBar({
  value,
  onChange,
  statusOptions,
  searchPlaceholder = "Search…",
  rightSlot,
  hideDateRange = false,
  extraSlot,
}: Props) {
  const { status, range } = value;

  // Local input state — updates immediately so typing feels instant.
  // Only propagates to parent (and triggers API) after DEBOUNCE_MS of inactivity.
  const [localSearch, setLocalSearch] = useState(value.search);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // When the parent resets search to "" (e.g. Clear button), sync local state.
  useEffect(() => {
    if (value.search === "" && localSearch !== "") {
      setLocalSearch("");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.search]);

  function handleSearchChange(raw: string) {
    setLocalSearch(raw);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onChange({ ...value, search: raw });
    }, DEBOUNCE_MS);
  }

  function clear() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setLocalSearch("");
    onChange(initialFilterState);
  }

  const hasFilters = localSearch || status !== ALL || range.from || range.to;

  const fromStr = range.from ? format(range.from, "yyyy-MM-dd") : "";
  const toStr = range.to ? format(range.to, "yyyy-MM-dd") : "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={localSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 pl-9 bg-secondary border-transparent focus-visible:bg-card"
          />
        </div>

        <Select value={status} onValueChange={(v) => onChange({ ...value, status: v })}>
          <SelectTrigger className="h-9 w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {statusOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {extraSlot}

        {!hideDateRange && (
          <>
            <DateInput
              value={fromStr}
              onChange={(val) => {
                onChange({ ...value, range: { ...range, from: val ? new Date(val) : undefined } });
              }}
              className="h-9 w-[150px]"
            />
            <DateInput
              value={toStr}
              onChange={(val) => {
                onChange({ ...value, range: { ...range, to: val ? new Date(val) : undefined } });
              }}
              className="h-9 w-[150px]"
            />
          </>
        )}

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clear} className="h-9 text-muted-foreground">
            <X className="mr-1 h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      {rightSlot && <div className="flex gap-2">{rightSlot}</div>}
    </div>
  );
}

export function matchesFilters<T extends Record<string, unknown>>(
  row: T,
  f: FilterState,
  opts: {
    searchKeys: (keyof T)[];
    statusKey?: keyof T;
    dateKey?: keyof T;
  },
): boolean {
  if (f.search.trim()) {
    const q = f.search.toLowerCase();
    const hit = opts.searchKeys.some((k) => String(row[k] ?? "").toLowerCase().includes(q));
    if (!hit) return false;
  }
  if (f.status !== ALL && opts.statusKey) {
    if (String(row[opts.statusKey]).toLowerCase() !== f.status.toLowerCase()) return false;
  }
  if (opts.dateKey && (f.range.from || f.range.to)) {
    const raw = row[opts.dateKey];
    const d = raw instanceof Date ? raw : raw ? new Date(String(raw)) : null;
    if (!d || isNaN(d.getTime())) return false;
    if (f.range.from && d < startOfDay(f.range.from)) return false;
    if (f.range.to && d > endOfDay(f.range.to)) return false;
  }
  return true;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
