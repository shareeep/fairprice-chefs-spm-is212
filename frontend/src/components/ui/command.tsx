import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";

export function Command(props: React.ComponentProps<typeof CommandPrimitive>) {
  return <CommandPrimitive className="flex w-full flex-col overflow-hidden rounded-md border bg-white text-sm" {...props} />;
}
export const CommandInput = CommandPrimitive.Input;
export const CommandList = CommandPrimitive.List;
export const CommandEmpty = CommandPrimitive.Empty;
export const CommandGroup = CommandPrimitive.Group;
export const CommandItem = CommandPrimitive.Item;
