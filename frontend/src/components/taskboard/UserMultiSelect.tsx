import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface UserMultiSelectProps {
  value: string[];
  onChange: (v: string[]) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export function UserMultiSelect({
  value,
  onChange,
  options,
  placeholder
}: UserMultiSelectProps) {
  const [open, setOpen] = useState(false);

  function toggleUser(val: string) {
    onChange(value.includes(val) ? value.filter((x) => x !== val) : [...value, val]);
  }

  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" className="w-full justify-between">
            {value.length ? `${value.length} selected` : (placeholder || "Select users")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0">
          <Command>
            <CommandInput placeholder={placeholder ?? "Search…"} />
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandList>
              <CommandGroup>
                {options.map((u) => (
                  <CommandItem key={u.value} onSelect={() => toggleUser(u.value)}>
                    <div className={cn("mr-2 h-3 w-3 rounded border", value.includes(u.value) ? "bg-black" : "bg-transparent")} />
                    {u.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!!value.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {value.map((val) => {
            const opt = options.find((o) => o.value === val);
            return (
              <span key={val} className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5 text-xs">
                {opt?.label ?? val}
                <button className="text-black/60 hover:text-black" onClick={() => onChange(value.filter((x) => x !== val))} aria-label={`remove ${val}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
