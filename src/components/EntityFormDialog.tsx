import { useEffect, useState, useRef } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { Loader2, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type FieldDef =
  | { name: string; label: string; type: "text" | "tel" | "email" | "number"; placeholder?: string; required?: boolean }
  | {
      name: string; label: string; type: "select";
      options: { value: string; label: string }[];
      placeholder?: string;
      onCreateOption?: (name: string) => Promise<{ value: string; label: string }>;
      createPlaceholder?: string;
    }
  | { name: string; label: string; type: "switch" };

const EMPTY_SELECT_VALUE = "__empty__";

type Props<T extends Record<string, unknown>> = {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  fields: FieldDef[];
  initialValues?: Partial<T>;
  submitLabel?: string;
  onSubmit?: (values: T) => void | Promise<unknown>;
};

export function EntityFormDialog<T extends Record<string, unknown>>({
  trigger,
  title,
  description,
  fields,
  initialValues,
  submitLabel = "Save",
  onSubmit,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);

  // Per-field extra options added via inline create
  const [extraOptions, setExtraOptions] = useState<Record<string, { value: string; label: string }[]>>({});
  // Which field is showing the inline create input
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [newOptionName, setNewOptionName] = useState("");
  const [creatingOption, setCreatingOption] = useState(false);

  useBackClose(open, () => setOpen(false));

  const initSig = JSON.stringify(initialValues ?? {});
  const fieldsRef = useRef(fields);
  const initialValuesRef = useRef(initialValues);

  useEffect(() => {
    fieldsRef.current = fields;
    initialValuesRef.current = initialValues;
  }, [fields, initialValues]);

  useEffect(() => {
    if (!open) return;
    const seed: Record<string, unknown> = {};
    fieldsRef.current.forEach((f) => {
      const raw = initialValuesRef.current?.[f.name as keyof T] as unknown;
      if (f.type === "switch") {
        seed[f.name] = raw === undefined || raw === null ? false : Boolean(raw);
      } else {
        seed[f.name] = raw === undefined || raw === null ? "" : raw;
      }
    });
    setValues(seed);
    setExtraOptions({});
    setCreatingFor(null);
    setNewOptionName("");
  }, [open, initSig]);

  function update(name: string, value: unknown) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  async function handleCreateOption(field: Extract<FieldDef, { type: "select" }>) {
    if (!field.onCreateOption || !newOptionName.trim()) return;
    try {
      setCreatingOption(true);
      const created = await field.onCreateOption(newOptionName.trim());
      setExtraOptions((prev) => ({
        ...prev,
        [field.name]: [...(prev[field.name] ?? []), created],
      }));
      update(field.name, created.value);
      setCreatingFor(null);
      setNewOptionName("");
    } catch {
      // parent already toasts
    } finally {
      setCreatingOption(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSubmit) { setOpen(false); return; }
    try {
      setSubmitting(true);
      await onSubmit(values as T);
      setOpen(false);
    } catch {
      // Parent toasts the error; keep the dialog open.
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div
                key={f.name}
                className={
                  f.type === "switch"
                    ? "sm:col-span-2 flex items-center justify-between rounded-lg border border-border p-3"
                    : "space-y-1.5"
                }
              >
                <Label htmlFor={f.name}>{f.label}</Label>

                {f.type === "select" ? (
                  <div className="space-y-1.5">
                    <Select
                      value={String(values[f.name] ?? "") || EMPTY_SELECT_VALUE}
                      onValueChange={(v) => update(f.name, v === EMPTY_SELECT_VALUE ? "" : v)}
                    >
                      <SelectTrigger id={f.name}>
                        <SelectValue placeholder={f.placeholder ?? "Select…"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT_VALUE}>{f.placeholder ?? "Select…"}</SelectItem>
                        {f.options.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                        {(extraOptions[f.name] ?? []).map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {f.onCreateOption && (
                      creatingFor === f.name ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            autoFocus
                            placeholder={f.createPlaceholder ?? `New ${f.label.toLowerCase()}…`}
                            value={newOptionName}
                            onChange={(e) => setNewOptionName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { e.preventDefault(); handleCreateOption(f); }
                              if (e.key === "Escape") { setCreatingFor(null); setNewOptionName(""); }
                            }}
                            className="h-8 text-sm"
                          />
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 px-2.5 shrink-0"
                            disabled={!newOptionName.trim() || creatingOption}
                            onClick={() => handleCreateOption(f)}
                          >
                            {creatingOption ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 shrink-0"
                            onClick={() => { setCreatingFor(null); setNewOptionName(""); }}
                          >
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCreatingFor(f.name)}
                          className="flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <Plus className="h-3 w-3" /> Create new {f.label.toLowerCase()}
                        </button>
                      )
                    )}
                  </div>
                ) : f.type === "switch" ? (
                  <Switch id={f.name} checked={Boolean(values[f.name])} onCheckedChange={(v) => update(f.name, v)} />
                ) : (
                  <Input
                    id={f.name}
                    type={f.type}
                    placeholder={f.placeholder}
                    required={f.required}
                    value={String(values[f.name] ?? "")}
                    onChange={(e) => update(f.name, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
