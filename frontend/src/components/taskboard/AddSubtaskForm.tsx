import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { UserMultiSelect } from "./UserMultiSelect";

interface AddSubtaskFormProps {
  newSubTitle: string;
  newSubDesc: string;
  newSubPriority: number | "";
  newSubDue: string;
  newSubAssignees: string[];
  allUsers: any[];
  projUsers: any[];
  selectedOwnerId: string;
  isDisabled: boolean;
  maxDate: string;
  onTitleChange: (value: string) => void;
  onDescChange: (value: string) => void;
  onPriorityChange: (value: number | "") => void;
  onDueChange: (value: string) => void;
  onAssigneesChange: (value: string[]) => void;
  onAdd: () => void;
  onCancel: () => void;
}

export function AddSubtaskForm({
  newSubTitle,
  newSubDesc,
  newSubPriority,
  newSubDue,
  newSubAssignees,
  allUsers,
  projUsers,
  selectedOwnerId,
  isDisabled,
  maxDate,
  onTitleChange,
  onDescChange,
  onPriorityChange,
  onDueChange,
  onAssigneesChange,
  onAdd,
  onCancel,
}: AddSubtaskFormProps) {
  return (
    <div className="mt-3 rounded-md border p-3 bg-white">
      <div className="grid gap-2">
        <Input 
          placeholder="Title" 
          value={newSubTitle} 
          onChange={(e) => onTitleChange(e.target.value)} 
        />
        <Textarea 
          placeholder="Description" 
          rows={2} 
          value={newSubDesc} 
          onChange={(e) => onDescChange(e.target.value)} 
        />
        <div className="flex gap-2">
          <div className="w-36">
            <Label>Priority (1-10)</Label>
            <Select 
              value={newSubPriority === "" ? "" : String(newSubPriority)} 
              onValueChange={(v: string) => onPriorityChange(v === "" ? "" : Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Label>Due date</Label>
            <Input 
              type="date"
              max={maxDate}
              onChange={(e) => {
                const [yyyy, mm, dd] = e.target.value.split("-");
                onDueChange(`${dd}-${mm}-${yyyy}`);
              }} 
            />
          </div>
        </div>

        <UserMultiSelect
          value={newSubAssignees}
          onChange={onAssigneesChange}
          options={allUsers.filter(u => 
            projUsers.includes(u.user_id)
          ).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
          placeholder="Search users…"
        />

        <div className="flex items-center justify-between">
          <div className="text-xs text-black/60">
            {isDisabled ? "All fields are required" : "Ready to add"}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={onAdd} disabled={isDisabled}>
              Add
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}