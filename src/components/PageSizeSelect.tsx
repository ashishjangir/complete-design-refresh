import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function PageSizeSelect({ value, onChange, options = [10, 25, 50, 100] }: { value: number; onChange: (size: number) => void; options?: number[] }) {
  return (
    <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
      <span>Rows per page</span>
      <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
        <SelectTrigger className="h-8 w-20 bg-background" aria-label="Rows per page">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
