import { useRef } from "react";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  disabled?: boolean;
  min?: string;
  max?: string;
  id?: string;
};

/** Convert ISO yyyy-MM-dd → dd/mm/yyyy for display */
function toDisplay(iso: string) {
  if (!iso || iso.length < 10) return "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

export function DateInput({ value, onChange, className, disabled, min, max, id }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  function open() {
    if (disabled) return;
    try { ref.current?.showPicker?.(); } catch { ref.current?.focus(); }
  }

  return (
    <div
      onClick={open}
      className={cn(
        // Default: flex-1 on mobile (fills available space), fixed w-36 on sm+
        "relative flex h-9 min-w-0 cursor-pointer items-center rounded-md border border-input bg-background px-3 text-sm shadow-sm select-none",
        "hover:border-ring transition-colors",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      {/* Display — always dd/mm/yyyy, nowrap so it never breaks */}
      <span className={cn("flex-1 whitespace-nowrap overflow-hidden text-ellipsis", value ? "text-foreground" : "text-muted-foreground")}>
        {value ? toDisplay(value) : "dd/mm/yyyy"}
      </span>
      <CalendarIcon className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />

      {/* Hidden native input — handles value + picker */}
      <input
        ref={ref}
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
        tabIndex={-1}
      />
    </div>
  );
}
