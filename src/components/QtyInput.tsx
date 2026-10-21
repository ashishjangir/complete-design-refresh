import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface QtyInputProps {
  value: string;
  onChange: (v: string) => void;
  step?: number;
  min?: number;
  id?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
}

export function QtyInput({
  value,
  onChange,
  step = 0.5,
  min = 0,
  id,
  disabled,
  className,
  inputClassName,
}: QtyInputProps) {
  function dec() {
    const n = parseFloat(value) || 0;
    const next = Math.max(min, +(n - step).toFixed(2));
    onChange(String(next));
  }
  function inc() {
    const n = parseFloat(value) || 0;
    const next = +(n + step).toFixed(2);
    onChange(String(next));
  }

  return (
    <div className={cn("flex items-center", className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 shrink-0 rounded-r-none border-r-0"
        onClick={dec}
        disabled={disabled}
        aria-label="Decrease"
        tabIndex={-1}
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn(
          "h-9 rounded-none text-center font-medium",
          "[appearance:textfield]",
          "[&::-webkit-outer-spin-button]:appearance-none",
          "[&::-webkit-inner-spin-button]:appearance-none",
          inputClassName,
        )}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 shrink-0 rounded-l-none border-l-0"
        onClick={inc}
        disabled={disabled}
        aria-label="Increase"
        tabIndex={-1}
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
