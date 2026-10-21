// @ts-nocheck
import * as React from "react"
import { format } from "date-fns"
import { Calendar as CalendarIcon, X } from "lucide-react"
import type { DateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

type Props = {
  value: DateRange | undefined;
  onChange: (value: DateRange | undefined) => void;
  className?: string;
  placeholder?: string;
  onClear?: () => void;
}

export function DateRangePicker({ value, onChange, className, placeholder = "Date range", onClear }: Props) {
  const [open, setOpen] = React.useState(false);

  const rangeLabel = value?.from
    ? value.to
      ? `${format(value.from, "dd/MM/yyyy")} – ${format(value.to, "dd/MM/yyyy")}`
      : format(value.from, "dd/MM/yyyy")
    : placeholder;

  return (
    <div className="flex items-center gap-2 w-full">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "h-9 justify-start text-left font-normal",
              !value?.from && "text-muted-foreground",
              className
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {rangeLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={value?.from}
            selected={value}
            onSelect={(r) => {
              onChange(r);
            }}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
      {value?.from && onClear && (
        <Button variant="ghost" size="sm" onClick={onClear} className="h-9 text-muted-foreground shrink-0">
          <X className="mr-1 h-3.5 w-3.5" /> Clear
        </Button>
      )}
    </div>
  )
}
