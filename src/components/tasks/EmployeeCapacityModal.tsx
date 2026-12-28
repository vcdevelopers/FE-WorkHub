import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, Clock, CheckCircle2, Zap, Calendar } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "@/config";

interface EmployeeCapacityModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId: string | number;
  taskTitle: string;
  currentAssigneeId?: string | number | null;
  currentHours?: number;
  currentDueDate?: string;
  users: { id: string | number; name: string }[];
  onAssigned: () => void;
}

export const EmployeeCapacityModal: React.FC<EmployeeCapacityModalProps> = ({
  isOpen,
  onClose,
  taskId,
  taskTitle,
  currentAssigneeId,
  currentHours = 8,
  currentDueDate,
  users,
  onAssigned,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>(
    currentAssigneeId ? String(currentAssigneeId) : ""
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    currentDueDate ? currentDueDate.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [estHours, setEstHours] = useState<number>(currentHours || 8);
  const [capacity, setCapacity] = useState<any>(null);
  const [loadingCap, setLoadingCap] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Two-step over-capacity & urgency alerts
  const [confirmStep, setConfirmStep] = useState<"none" | "over_capacity" | "urgent_check">("none");

  const token = localStorage.getItem("token") || localStorage.getItem("access_token");

  useEffect(() => {
    if (!isOpen || !selectedUserId) {
      setCapacity(null);
      return;
    }
    const fetchCap = async () => {
      setLoadingCap(true);
      try {
        const res = await fetch(
          `${API_BASE}/projects/users/${selectedUserId}/capacity/?date=${selectedDate}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          setCapacity(await res.json());
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingCap(false);
      }
    };
    fetchCap();
  }, [isOpen, selectedUserId, selectedDate, token]);

  const executeAssign = async (isUrgent: boolean) => {
    if (!selectedUserId) return toast.error("Please select an employee");
    setSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE}/projects/tasks/${taskId}/assign-with-domino/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            assigned_to: selectedUserId,
            estimated_hours: estHours,
            due_date: selectedDate,
            is_urgent: isUrgent,
          }),
        }
      );
      const data = await res.json();
      if (res.ok) {
        const dominoCount = data.domino_adjusted?.length || 0;
        toast.success(
          isUrgent
            ? "Urgent task assigned & priority notification sent!"
            : dominoCount > 0
            ? `Assigned! Domino Effect adjusted ${dominoCount} dependent task(s).`
            : "Task assigned successfully!"
        );
        setConfirmStep("none");
        onAssigned();
        onClose();
      } else {
        toast.error(data.error || "Failed to assign task");
      }
    } catch {
      toast.error("Network error while assigning task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignClick = () => {
    if (!selectedUserId) return toast.error("Please select an employee");
    if (capacity && (capacity.is_over_capacity || estHours > capacity.available_hours)) {
      setConfirmStep("over_capacity");
      return;
    }
    executeAssign(false);
  };

  const dailyCap = capacity?.daily_capacity || 8;
  const occupied = capacity?.occupied_hours || 0;
  const available = capacity?.available_hours ?? dailyCap;
  const occupiedPct = Math.min(100, Math.round((occupied / dailyCap) * 100));
  const newTaskPct = Math.min(100 - occupiedPct, Math.round((estHours / dailyCap) * 100));

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4 text-primary" />
            Assign & Employee Capacity (Domino Effect)
          </DialogTitle>
          <DialogDescription className="text-xs">
            Configure hours for <span className="font-semibold text-foreground">{taskTitle}</span>. Changing hours automatically adjusts dependent task deadlines.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground block">Employee</Label>
              <Select value={selectedUserId} onValueChange={(v) => { setSelectedUserId(v); setConfirmStep("none"); }}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3 text-primary" /> Target Date
              </Label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground block">Est. Hours (Domino)</Label>
              <Input
                type="number"
                min={0.5}
                step={0.5}
                value={estHours}
                onChange={(e) => setEstHours(Math.max(0.5, Number(e.target.value) || 0.5))}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Employee Capacity Visualization */}
          {selectedUserId && (
            <div className="rounded-xl border bg-muted/20 p-4 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {loadingCap ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-full bg-muted" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3.5 w-32 bg-muted rounded" />
                      <div className="h-2.5 w-48 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-3 w-full bg-muted rounded-full" />
                </div>
              ) : capacity ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-9 w-9 border">
                        <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                          {capacity.initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold">{capacity.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Daily Limit: {dailyCap}h • Occupied: {occupied}h • Available: {available}h
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        capacity.is_over_capacity || estHours > available
                          ? "bg-rose-500/10 text-rose-600 border-rose-500/30"
                          : "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                      }
                    >
                      {capacity.is_over_capacity
                        ? "Fully Occupied"
                        : estHours > available
                        ? "Exceeds Available"
                        : `${available}h Free`}
                    </Badge>
                  </div>

                  {/* Visual Capacity Bar */}
                  <div className="space-y-1">
                    <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex">
                      <div
                        className="h-full bg-amber-500 transition-all duration-300"
                        style={{ width: `${occupiedPct}%` }}
                        title={`Occupied: ${occupied}h`}
                      />
                      <div
                        className="h-full bg-primary/80 transition-all duration-300"
                        style={{ width: `${newTaskPct}%` }}
                        title={`This Task: ${estHours}h`}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>Occupied ({occupied}h)</span>
                      <span>+ This Task ({estHours}h)</span>
                      <span>Capacity ({dailyCap}h)</span>
                    </div>
                  </div>

                  {/* Current Tasks on Selected Date */}
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Tasks on {selectedDate} ({capacity.tasks?.length || 0})
                    </p>
                    {capacity.tasks?.length > 0 ? (
                      <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                        {capacity.tasks.map((t: any) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between text-xs bg-background rounded-md px-2.5 py-1.5 border"
                          >
                            <span className="truncate font-medium">{t.title}</span>
                            <Badge variant="secondary" className="text-[10px] shrink-0">
                              {t.estimated_hours}h
                            </Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Completely free on {selectedDate}
                      </p>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Over-Capacity & Urgent Popups */}
          {confirmStep === "over_capacity" && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    Employee is already occupied ({occupied}h / {dailyCap}h).
                  </p>
                  <p className="text-muted-foreground mt-0.5">Do you still want to assign this task?</p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setConfirmStep("none")}>
                  No, Cancel
                </Button>
                <Button size="sm" className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => setConfirmStep("urgent_check")}>
                  Yes, Assign Anyway
                </Button>
              </div>
            </div>
          )}

          {confirmStep === "urgent_check" && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2">
                <Zap className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-rose-800 dark:text-rose-300">Is this task urgent?</p>
                  <p className="text-muted-foreground mt-0.5">
                    If Yes, the employee will receive a priority notification telling them they can keep their current task on hold.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={submitting} onClick={() => executeAssign(false)}>
                  No (Normal)
                </Button>
                <Button size="sm" className="h-7 text-xs bg-rose-600 hover:bg-rose-700 text-white" disabled={submitting} onClick={() => executeAssign(true)}>
                  Yes, Mark Urgent & Notify
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {confirmStep === "none" && (
            <Button size="sm" onClick={handleAssignClick} disabled={submitting || !selectedUserId}>
              {submitting ? "Assigning..." : "Assign & Apply Domino"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
