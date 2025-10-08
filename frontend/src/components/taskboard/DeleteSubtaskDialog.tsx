import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Subtask } from "@/hooks/useSubtasks";

interface DeleteSubtaskDialogProps {
  confirmDeleteSubtask: Subtask | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteSubtaskDialog({
  confirmDeleteSubtask,
  onClose,
  onConfirm,
}: DeleteSubtaskDialogProps) {
  return (
    <Dialog open={!!confirmDeleteSubtask} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[90vw] max-w-sm">
        <DialogHeader>
          <DialogTitle>Confirm delete</DialogTitle>
        </DialogHeader>

        <div className="py-2 text-sm text-black/80">
          Are you sure you want to delete this subtask?
          <div className="mt-2 font-medium">{confirmDeleteSubtask?.title}</div>
          <div className="text-xs text-black/60 mt-1">This action cannot be undone.</div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={onConfirm}>Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
