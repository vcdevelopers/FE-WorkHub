import { useState, useEffect } from "react";
import {
  X, Pencil, UserPlus, Calendar, ArrowRight, MessageSquare, Info, Search, Send, Clock, Eye, Plus
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfiguredFieldsRenderer } from "@/components/shared/ConfiguredFieldsRenderer";
import { FormBuilderButton } from "@/components/shared/FormBuilderButton";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { safeFormat as format, safeFormatDistanceToNow as formatDistanceToNow } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/context/AuthContext";
import { ImageViewerModal } from "@/components/shared/ImageViewerModal";
import { approveTaskGate, returnTaskGate, updateTaskDependency } from "@/api/projects";
import { EmployeeCapacityModal } from "./EmployeeCapacityModal";
import { API_BASE, MEDIA_BASE } from "@/config";
import { ErrorBoundary } from "../ErrorBoundary";

interface TaskDetailsModalProps {
  taskId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskUpdate?: () => void;
  projectId?: number;
  teamMembers?: any[];
  isBoardCard?: boolean;
  projectTasks?: any[];
}


export function TaskDetailsModal({ taskId, open, onOpenChange, onTaskUpdate, projectId, teamMembers = [], isBoardCard = false, projectTasks: propProjectTasks }: TaskDetailsModalProps) {
  const { token, username, settings } = useAuth();
  const baseUrl = isBoardCard ? `${API_BASE}/boards/cards` : `${API_BASE}/projects/tasks`;
  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [taskStack, setTaskStack] = useState<number[]>([]);
  const [taskHistory, setTaskHistory] = useState<{ id: number, title: string }[]>([]);
  const currentTaskId = taskStack.length > 0 ? taskStack[taskStack.length - 1] : taskId;

  const [globalUsers, setGlobalUsers] = useState<any[]>([]);
  const [rbacRoles, setRbacRoles] = useState<any[]>([]);
  const [projectTasks, setProjectTasks] = useState<any[]>([]);
  const [depSearch, setDepSearch] = useState("");
  const [respSearch, setRespSearch] = useState("");
  const [revSearch, setRevSearch] = useState("");

  const [showComments, setShowComments] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newChecklist, setNewChecklist] = useState("");
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [showChecklist, setShowChecklist] = useState(true);
  const [detailTab, setDetailTab] = useState<"checklist" | "subtasks" | "attachments" | "chat">("checklist");

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState("");

  // Image Viewer State
  const [viewerImage, setViewerImage] = useState<{ url: string; alt: string } | null>(null);

  const isImageFile = (filename: string) => {
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(filename || "");
  };

  useEffect(() => {
    if (token) {
      fetch(`${API_BASE}/calendar/employees/`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setGlobalUsers(Array.isArray(data) ? data : data.results || []))
        .catch(console.error);
      fetch(`${API_BASE}/rbac/roles/`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setRbacRoles(Array.isArray(data) ? data : data.results || []))
        .catch(console.error);
    }
    const projId = task?.project_id || (typeof task?.project === "number" ? task.project : null);
    if (projId && token) {
      fetch(`${API_BASE}/projects/${projId}/`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          const list = data?.tasks || data?.project?.tasks || data?.results || (Array.isArray(data) ? data : []);
          setProjectTasks(Array.isArray(list) ? list : []);
        })
        .catch(console.error);
    }
  }, [task?.project_id, task?.project, token]);

  useEffect(() => {
    if (open && taskId) {
      setTaskStack([taskId]);
      setTaskHistory([]);
      setShowComments(true);
      setShowChat(false);
      setShowSubtasks(true);
      setShowChecklist(true);
    }
  }, [open, taskId]);

  useEffect(() => {
    if (open && currentTaskId) {
      fetchTaskDetails(currentTaskId);
    }
  }, [open, currentTaskId]);

  const fetchTaskDetails = async (id: number) => {
    try {
      setLoading(true);
      setLoading(true);
      setError(null);
      const res = await fetch(`${baseUrl}/${id}/`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTask(data);
        setTaskHistory(prev => {
          if (!prev.find(t => t.id === id)) {
            return [...prev, { id, title: data.title }];
          }
          return prev;
        });
      } else {
        setError("Failed to load task details");
      }
    } catch (e) {
      setError("Error connecting to server");
    } finally {
      setLoading(false);
    }
  };

  const [showCapacityModal, setShowCapacityModal] = useState(false);

  const updateTaskField = async (field: string, value: any) => {
    if (field === "status" && (value === "done" || value === "completed") && task) {
      const incompleteDeps = (task.blocking_dependencies_detail || task.blocking_dependencies || []).filter(
        (d: any) => typeof d === "object" && !["done", "completed"].includes((d.status || "").toLowerCase())
      );
      if (incompleteDeps.length > 0) {
        const names = incompleteDeps.map((d: any) => `#${d.id} ${d.title || ""}`.trim()).join(", ");
        toast.error(`Cannot complete: waiting on ${names}`);
        return;
      }
      if (task.is_gate) {
        if (task.qc_status === "rejected") {
          toast.error("Cannot complete: QC Gate was rejected. Reviewer must accept it first.");
          return;
        }
        if (task.qc_status !== "approved") {
          try {
            const qcRes = await fetch(`${API_BASE}/projects/tasks/${currentTaskId}/qc-review/`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ action: "request_review" }),
            });
            if (qcRes.ok) {
              toast.info("QC Gate enabled: review notification sent! Reviewer must Accept before completion.");
              fetchTaskDetails(currentTaskId);
            }
          } catch (e) {
            console.error(e);
          }
          return;
        }
      }
    }
    try {
      if (isBoardCard && field === "assigned_to") field = "assignee";
      const res = await fetch(`${baseUrl}/${currentTaskId}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ [field]: value })
      });
      if (res.ok) {
        fetchTaskDetails(currentTaskId);
        if (onTaskUpdate) onTaskUpdate();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const updateSubtask = async (subtaskId: number, payload: any) => {
    try {
      const url = isBoardCard
        ? `${baseUrl}/${currentTaskId}/update_subtask/`
        : `${baseUrl}/${subtaskId}/`;
      const finalPayload = isBoardCard ? { subtask_id: subtaskId, ...payload } : payload;

      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify(finalPayload)
      });
      if (res.ok) {
        fetchTaskDetails(currentTaskId);
        if (onTaskUpdate) onTaskUpdate();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSubtask = async (subtaskId: number) => {
    if (!confirm("Are you sure you want to delete this subtask?")) return;
    try {
      const url = isBoardCard
        ? `${baseUrl}/${currentTaskId}/delete_subtask/?subtask_id=${subtaskId}`
        : `${baseUrl}/${subtaskId}/`;

      const res = await fetch(url, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        fetchTaskDetails(currentTaskId);
        if (onTaskUpdate) onTaskUpdate();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const addSubtask = async () => {
    if (!newSubtaskTitle.trim() || !task) return;
    try {
      const pId = projectId || task.project_id || 1; // Always fallback safely so it doesn't hard error

      const payload: any = {
        title: newSubtaskTitle,
        parent_task_id: currentTaskId
      };

      const url = isBoardCard
        ? `${baseUrl}/${currentTaskId}/add_subtask/`
        : `${API_BASE}/projects/${pId}/add_task/`;

      const finalPayload = isBoardCard
        ? { title: newSubtaskTitle }
        : { ...payload, column_id: task.column };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify(finalPayload)
      });
      if (res.ok) {
        fetchTaskDetails(currentTaskId);
        setNewSubtaskTitle("");
        if (onTaskUpdate) onTaskUpdate();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${baseUrl}/${currentTaskId}/upload/`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        fetchTaskDetails(currentTaskId);
      }
    } catch (error) {
      console.error("Upload failed", error);
    }
  };

  const defaultStatuses = ['yet_to_start', 'open', 'in_progress', 'in_review', 'completed'];
  const STATUSES = settings?.task_statuses && settings.task_statuses.length > 0
    ? settings.task_statuses
    : defaultStatuses;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-w-6xl p-6 md:p-8 h-[92vh] flex flex-col bg-white text-slate-900 border border-slate-200 shadow-2xl overflow-hidden rounded-2xl"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{task ? task.title : "Loading task"}</DialogTitle>
        <DialogDescription className="sr-only">Task details</DialogDescription>

        {loading ? (
          <div className="flex items-center justify-center h-full text-slate-600">Loading...</div>
        ) : error ? (
          <div className="flex items-center justify-center h-full text-red-500">{error}</div>
        ) : task ? (
          <ErrorBoundary>
            <div className="flex flex-col h-full overflow-y-auto pr-2 custom-scrollbar">

              {/* Header */}
              <div className="flex flex-col mb-4 gap-2 relative">
                <div className="absolute right-8 top-0 z-10">
                  <FormBuilderButton entity="task" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-semibold tracking-wide flex items-center gap-2 text-slate-900">
                      {task.project || "Project"} <Pencil className="h-4 w-4 text-slate-400 cursor-pointer" />
                    </h1>
                  </div>
                </div>
              </div>

              {/* Card-based Action Panel */}
              <div className={`grid grid-cols-1 ${!isBoardCard ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"} gap-3 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm shrink-0 items-end`}>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Assign To</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <div className="bg-white border border-slate-200 text-slate-700 h-9 px-3 rounded-md flex items-center justify-between gap-2 hover:bg-slate-50 focus:ring-0 shadow-sm cursor-pointer">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <UserPlus className="h-4 w-4 text-primary shrink-0" />
                          <span className="truncate text-sm">
                            {task.assignees_detail && task.assignees_detail.length > 0
                              ? task.assignees_detail.map((a: any) => a.name).join(", ")
                              : (task.assignee_detail?.name || "Unassigned")}
                          </span>
                        </div>
                      </div>
                    </PopoverTrigger>
                    <PopoverContent className="w-[260px] p-2 bg-white" align="start">
                      <div className="space-y-2">
                        <h4 className="font-medium text-xs text-muted-foreground uppercase tracking-wider mb-2">Assign Users</h4>
                        <div className="max-h-[200px] overflow-y-auto space-y-1 custom-scrollbar">
                          {globalUsers.map(e => {
                            const isSelected = isBoardCard
                              ? (task.assignee?.id?.toString() === e.id.toString() || task.assignee?.toString() === e.id.toString())
                              : (task.assignees_detail || []).some((a: any) => a.id?.toString() === e.id.toString()) ||
                              (task.assignees || []).some((id: any) => id.toString() === e.id.toString());

                            return (
                              <div
                                key={e.id}
                                className="flex items-center gap-3 p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                                onClick={async () => {
                                  if (isBoardCard) {
                                    updateTaskField("assignee", isSelected ? null : e.id.toString());
                                  } else {
                                    let currentAssignees = task.assignees || (task.assignees_detail || []).map((a: any) => a.id);
                                    const newAssignees = isSelected
                                      ? currentAssignees.filter((id: any) => id.toString() !== e.id.toString()).map(Number)
                                      : [...currentAssignees.map(Number), parseInt(e.id.toString())];

                                    // Update assignees
                                    await updateTaskField("assignees", newAssignees);
                                    // Update assigned_to for backward compatibility
                                    if (newAssignees.length > 0) {
                                      await updateTaskField("assigned_to", newAssignees[0]);
                                    } else {
                                      await updateTaskField("assigned_to", null);
                                    }
                                  }
                                }}
                              >
                                <Checkbox checked={isSelected} className="h-4 w-4" />
                                <span className="text-sm">{e.name || e.username}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {!isBoardCard && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Capacity Timer</label>
                    <button
                      type="button"
                      onClick={() => setShowCapacityModal(true)}
                      className="w-full bg-white border border-slate-200 text-slate-700 h-9 px-3 rounded-md flex items-center justify-center gap-2 hover:bg-primary/5 hover:border-primary/40 hover:text-primary transition-all duration-200 shadow-sm text-xs font-medium whitespace-nowrap"
                    >
                      <Clock className="h-4 w-4 text-primary shrink-0" />
                      <span>Capacity Timer</span>
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Due Date</label>
                  <div className="relative flex items-center bg-white border border-slate-200 rounded-md px-3 h-9 gap-2 shadow-sm focus-within:ring-1 focus-within:ring-slate-300">
                    <Calendar className="h-4 w-4 text-blue-500 shrink-0" />
                    <Input
                      type="date"
                      value={task.due_date ? task.due_date.split('T')[0] : ""}
                      onChange={(e) => updateTaskField("due_date", e.target.value)}
                      className="bg-transparent border-none text-slate-700 p-0 h-auto focus-visible:ring-0 w-full text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</label>
                  <Select value={task.status} onValueChange={(val) => updateTaskField("status", val)}>
                    <SelectTrigger className="bg-white border border-slate-200 text-slate-700 h-9 px-2.5 rounded-md flex items-center gap-1.5 hover:bg-slate-50 focus:ring-0 shadow-sm capitalize text-xs whitespace-nowrap">
                      <ArrowRight className="h-4 w-4 text-[#eab308] shrink-0" />
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent className="bg-white text-slate-900 border-slate-200">
                      {STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, ' ')}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Subheader: Pills on one row, Task Title on its own single line */}
              <div className="space-y-2 mb-6 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground font-mono text-sm bg-slate-100 px-2 py-0.5 rounded border border-slate-200">#{task.id}</span>
                  {task.is_gate && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      QC GATE {task.qc_status && task.qc_status !== "none" ? `• ${task.qc_status.toUpperCase()}` : ""}
                    </span>
                  )}
                  {task.blocked_by && task.blocked_by.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.blocked_by.map((b: any) => {
                        const depId = b.id || b;
                        const depTitle = b.title || `Task #${depId}`;
                        const depStatus = b.status || "pending";
                        return (
                          <span key={depId} className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                            Blocked by #{depId}
                            <Popover>
                              <PopoverTrigger asChild>
                                <button type="button" title="View dependent task details" className="hover:text-rose-950 ml-0.5">
                                  <Eye className="h-3 w-3" />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-60 p-2.5 text-xs space-y-1" align="start">
                                <p className="font-semibold text-foreground">#{depId} — {depTitle}</p>
                                <p className="text-[11px] text-muted-foreground capitalize">Status: {depStatus.replace("_", " ")}</p>
                              </PopoverContent>
                            </Popover>
                            <button
                              type="button"
                              title="Remove dependency"
                              className="hover:text-rose-950 ml-0.5"
                              onClick={async () => {
                                try {
                                  await updateTaskDependency(currentTaskId, "remove", depId);
                                  toast.success(`Removed dependency #${depId}`);
                                  fetchTaskDetails(currentTaskId);
                                  onTaskUpdate?.();
                                } catch (e: any) {
                                  toast.error(e?.message || "Failed to remove dependency");
                                }
                              }}
                            >
                              ×
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {!isBoardCard && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 transition-colors"
                        >
                          <Plus className="h-2.5 w-2.5" />
                          Add Dependency
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-96 p-3.5 space-y-3" align="start" onWheel={(e) => e.stopPropagation()}>
                        <p className="text-sm font-semibold text-foreground">Select Dependent Tasks</p>
                        <Input
                          value={depSearch}
                          onChange={(e) => setDepSearch(e.target.value)}
                          placeholder="Search tasks by #ID or title..."
                          className="h-9 text-sm"
                        />
                        <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                          {(propProjectTasks && propProjectTasks.length > 0 ? propProjectTasks : projectTasks)
                            .filter((t: any) => Number(t.id) !== Number(currentTaskId))
                            .filter((t: any) =>
                              `${t.id} ${t.title || ""}`.toLowerCase().includes(depSearch.toLowerCase())
                            )
                            .map((t: any) => {
                              const isSelected = (task.blocked_by || []).some(
                                (b: any) => Number(b.id || b) === Number(t.id)
                              );
                              return (
                                <div
                                  key={t.id}
                                  onClick={async () => {
                                    try {
                                      await updateTaskDependency(
                                        currentTaskId,
                                        isSelected ? "remove" : "add",
                                        Number(t.id)
                                      );
                                      toast.success(
                                        isSelected
                                          ? `Removed dependency #${t.id}`
                                          : `Added dependency #${t.id}`
                                      );
                                      fetchTaskDetails(currentTaskId);
                                      onTaskUpdate?.();
                                    } catch (err: any) {
                                      toast.error(err?.message || "Failed to update dependency");
                                    }
                                  }}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md hover:bg-slate-100 cursor-pointer text-sm"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <Checkbox checked={isSelected} className="h-4 w-4 shrink-0" />
                                    <span className="font-mono text-xs text-muted-foreground shrink-0">#{t.id}</span>
                                    <span className="truncate font-medium">{t.title}</span>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
                {/* Task Title on its own single line */}
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 flex-1">
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="h-8 py-1 px-2 text-lg font-medium flex-1 max-w-md"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          updateTaskField("title", editTitle);
                          setIsEditingTitle(false);
                        }
                        if (e.key === 'Escape') {
                          setIsEditingTitle(false);
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      className="h-8 bg-indigo-600 hover:bg-indigo-700 text-white"
                      onClick={() => {
                        updateTaskField("title", editTitle);
                        setIsEditingTitle(false);
                      }}
                    >
                      Save
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setIsEditingTitle(false)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-medium text-slate-800">{task.title}</h2>
                    <Pencil
                      className="h-4 w-4 text-slate-400 cursor-pointer hover:text-slate-600 transition-colors shrink-0"
                      onClick={() => {
                        setEditTitle(task.title);
                        setIsEditingTitle(true);
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Details List */}
              <div className="space-y-2 text-sm mb-6 text-slate-900 shrink-0">
                <div className="flex"><span className="w-32 text-slate-600 font-semibold">Created By :</span> <span className="font-medium text-slate-900">{task.created_by_name || "System"}</span></div>
                <div className="flex"><span className="w-32 text-slate-600 font-semibold">Created Date :</span> <span className="font-medium text-slate-900">{task.created_at ? `${new Date(task.created_at).toLocaleDateString()} at ${new Date(task.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${formatDistanceToNow(new Date(task.created_at), { addSuffix: true })})` : ""}</span></div>
                <div className="flex"><span className="w-32 text-slate-600 font-semibold">Due Date :</span> <span className="font-medium text-slate-900">{task.due_date ? format(new Date(task.due_date), "MMM d, yyyy") : ""}</span></div>
                <div className="flex"><span className="w-32 text-slate-600 font-semibold">Assign To :</span> <span className="font-medium text-slate-900">{task.assignees_detail && task.assignees_detail.length > 0 ? task.assignees_detail.map((a: any) => a.name).join(", ") : (task.assignee_detail?.name || "Unassigned")}</span></div>
              </div>

              {/* Description Section */}
              {task.description && (
                <div className="mb-6 border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm shrink-0 p-4">
                  <h3 className="text-slate-800 text-sm font-semibold mb-3">Description</h3>
                  <div className="text-sm text-slate-700 max-h-[250px] overflow-y-auto whitespace-pre-wrap custom-scrollbar pr-2">
                    {task.description}
                  </div>
                </div>
              )}

              {/* Configured Custom Fields */}
              <div className="mb-6">
                <ConfiguredFieldsRenderer entity="task" recordId={currentTaskId} />
              </div>

              {/* Compact Section Tabs (Checklist / Sub Tasks / Attachments / Task Chat) */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/60 border border-border/60 mb-4 overflow-x-auto shrink-0">
                <button
                  type="button"
                  onClick={() => { setDetailTab("checklist"); setShowChecklist(true); }}
                  className={`flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${detailTab === "checklist" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Checklist <span className="bg-primary/10 text-primary text-[10px] px-1.5 rounded-full">{task.checklists?.length || 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("subtasks")}
                  className={`flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${detailTab === "subtasks" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Sub Tasks <span className="bg-primary/10 text-primary text-[10px] px-1.5 rounded-full">{task.subtasks?.length || 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("attachments")}
                  className={`flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${detailTab === "attachments" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Attachments <span className="bg-primary/10 text-primary text-[10px] px-1.5 rounded-full">{task.attachments?.length || 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("chat")}
                  className={`flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${detailTab === "chat" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Task Chat <span className="bg-primary/10 text-primary text-[10px] px-1.5 rounded-full">{task.chats?.length || 0}</span>
                </button>
              </div>

              {/* Checklist Section */}
              <div className={`${detailTab === "checklist" ? "block animate-in fade-in slide-in-from-bottom-2 duration-200" : "hidden"} mb-4 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm shrink-0`}>
                <button
                  onClick={() => setShowChecklist(!showChecklist)}
                  className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <h3 className="text-slate-800 text-sm font-semibold">Checklist</h3>
                    <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">{task.checklists?.length || 0}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-primary text-xs font-semibold bg-primary/10 px-2 py-1 rounded hover:bg-primary/20 transition-colors" onClick={(e) => { e.stopPropagation(); setShowChecklist(true); document.getElementById('new-checklist-input')?.focus(); }}>+ Add Item</span>
                    <span className="text-slate-400 text-xs">{showChecklist ? "▼" : "▶"}</span>
                  </div>
                </button>

                <div className={`transition-all overflow-hidden ${showChecklist ? "max-h-[500px]" : "max-h-0"}`}>
                  <div className="p-3 border-t border-slate-200">
                    {task.checklists && task.checklists.length > 0 && (
                      <div className="space-y-2 mb-3">
                        {task.checklists.map((ck: any) => (
                          <div key={ck.id} className="flex items-center gap-2 bg-slate-50/50 p-2 rounded border border-slate-100">
                            <input
                              type="checkbox"
                              checked={ck.is_completed}
                              onChange={async () => {
                                await fetch(`${baseUrl}/${currentTaskId}/toggle_checklist/`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                                  body: JSON.stringify({ checklist_id: ck.id })
                                });
                                fetchTaskDetails(currentTaskId);
                              }}
                              className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                            />
                            <span className={`text-sm ${ck.is_completed ? 'line-through text-slate-400' : 'text-slate-700'}`}>{ck.title}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Input
                        id="new-checklist-input"
                        value={newChecklist}
                        onChange={(e) => setNewChecklist(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === "Enter" && newChecklist.trim()) {
                            await fetch(`${baseUrl}/${currentTaskId}/add_checklist/`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                              body: JSON.stringify({ title: newChecklist })
                            });
                            fetchTaskDetails(currentTaskId);
                            setNewChecklist("");
                          }
                        }}
                        placeholder="Add New Checklist (Press Enter to save)..."
                        className="h-8 text-xs bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-primary"
                      />
                      <Button
                        onClick={async () => {
                          if (!newChecklist.trim()) return;
                          await fetch(`${baseUrl}/${currentTaskId}/add_checklist/`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                            body: JSON.stringify({ title: newChecklist })
                          });
                          fetchTaskDetails(currentTaskId);
                          setNewChecklist("");
                        }}
                        className="h-8 text-xs bg-primary hover:bg-primary/90 text-white px-4">Add</Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub Task Section */}
              <div className={`${detailTab === "subtasks" ? "block animate-in fade-in slide-in-from-bottom-2 duration-200" : "hidden"} mb-6 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm shrink-0`}>
                <button
                  onClick={() => setShowSubtasks(!showSubtasks)}
                  className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <h3 className="text-slate-800 text-sm font-semibold">Sub Tasks</h3>
                    <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">{task.subtasks?.length || 0}</span>
                    {taskStack.length > 1 && (
                      <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded w-fit ml-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => {
                          setTaskStack(prev => prev.slice(0, prev.length - 1));
                          setTaskHistory(prev => prev.slice(0, prev.length - 1));
                        }} className="hover:underline font-semibold">
                          &larr; Back to Parent Task
                        </button>
                        <span className="text-slate-400">|</span>
                        <span className="text-slate-600">Child Lvl {taskStack.length - 1}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-primary text-xs font-semibold bg-primary/10 px-2 py-1 rounded hover:bg-primary/20 transition-colors" onClick={(e) => { e.stopPropagation(); setShowSubtasks(true); document.getElementById('new-subtask-input')?.focus(); }}>+ Add Subtask</span>
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-slate-400" />
                      <span className="text-slate-400 text-xs">{showSubtasks ? "▼" : "▶"}</span>
                    </div>
                  </div>
                </button>

                <div className={`transition-all overflow-hidden ${showSubtasks ? "max-h-[800px]" : "max-h-0"}`}>
                  <div className="p-3 border-t border-slate-200">
                    {task.subtasks && task.subtasks.length > 0 && (
                      <div className="space-y-2 mb-3">
                        {task.subtasks.map((st: any) => (
                          <div
                            key={st.id}
                            onClick={() => {
                              if (!isBoardCard) setTaskStack(prev => [...prev, st.id]);
                            }}
                            className={`p-2.5 bg-white border border-slate-200 shadow-sm rounded flex justify-between items-center ${!isBoardCard ? 'cursor-pointer hover:bg-slate-50 hover:border-blue-300' : ''} transition-all group`}
                            title={!isBoardCard ? "Click to view child tasks inside this subtask" : ""}
                          >
                            <span className={`text-sm text-slate-800 font-medium ${!isBoardCard ? 'group-hover:text-blue-600' : ''} transition-colors truncate max-w-[200px]`}>{st.title}</span>
                            <div className="flex items-center gap-2">
                              <div onClick={(e) => e.stopPropagation()}>
                                <Select
                                  value={st.assignee?.toString() || st.assigned_to?.toString() || "unassigned"}
                                  onValueChange={(val) => updateSubtask(st.id, { assigned_to: val === "unassigned" ? null : val })}
                                >
                                  <SelectTrigger className="h-7 w-[100px] text-[10px] px-2 py-0 border-slate-200 bg-slate-50 font-semibold focus:ring-0 truncate">
                                    <SelectValue placeholder="Unassigned" />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white">
                                    <SelectItem value="self">Self Assign</SelectItem>
                                    <SelectItem value="unassigned">Unassigned</SelectItem>
                                    {globalUsers.filter((u: any) => u.username !== username).map((m: any) => <SelectItem key={m.id} value={m.id.toString()}>{m.name || m.username}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div onClick={(e) => e.stopPropagation()}>
                                <Select
                                  value={st.status}
                                  onValueChange={(val) => updateSubtask(st.id, { status: val })}
                                >
                                  <SelectTrigger className="h-7 w-[100px] text-[10px] px-2 py-0 border-slate-200 uppercase tracking-wider bg-slate-50 font-semibold focus:ring-0">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white">
                                    {STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, ' ')}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 text-slate-400 hover:text-red-500 hover:bg-red-50 shrink-0"
                                onClick={(e) => { e.stopPropagation(); deleteSubtask(st.id); }}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                              <span className="text-xs text-slate-400 group-hover:text-blue-500 ml-1">&rarr;</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Input
                        id="new-subtask-input"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addSubtask()}
                        placeholder="Add New Subtask (Press Enter to save)..."
                        className="h-8 text-xs bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-primary"
                      />
                      <Button onClick={addSubtask} className="h-8 text-xs bg-primary hover:bg-primary/90 text-white px-4">Add</Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Attachment Section */}
              <div className={`${detailTab === "attachments" ? "block animate-in fade-in slide-in-from-bottom-2 duration-200" : "hidden"} mb-6 border border-slate-200 rounded-xl bg-white shadow-sm p-4`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-slate-800 text-sm font-semibold flex items-center gap-2">
                    <Info className="h-4 w-4 text-slate-400" />
                    Attachments
                    <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">{task.attachments?.length || 0}</span>
                  </h3>
                  <label className="cursor-pointer bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm">
                    <input type="file" className="hidden" onChange={handleFileUpload} />
                    <span>+ Upload File</span>
                  </label>
                </div>

                {task.attachments && task.attachments.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {task.attachments.map((att: any) => {
                      const fileName = att.file_name || att.file.split('/').pop() || "Attachment";
                      const isImg = isImageFile(fileName);
                      const fileUrlStr = att.file.startsWith('/') ? att.file : `/${att.file}`;
                      const url = att.file.startsWith('http') ? att.file : `${MEDIA_BASE}${fileUrlStr}`;
                      return (
                        <div key={att.id} className="relative group rounded-lg border border-slate-200 overflow-hidden bg-slate-50 aspect-video flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors"
                          onClick={() => {
                            if (isImg) {
                              setViewerImage({ url, alt: fileName });
                            } else {
                              window.open(url, '_blank');
                            }
                          }}>
                          {isImg ? (
                            <img src={url} alt={fileName} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                          ) : (
                            <div className="flex flex-col items-center text-slate-400 p-2">
                              <Info className="h-8 w-8 mb-2 text-blue-400" />
                              <span className="text-[10px] font-medium text-center truncate w-full text-slate-600">{fileName}</span>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-white text-xs font-semibold">{isImg ? 'View Image' : 'Download File'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6 text-slate-400 text-xs border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                    No attachments yet.
                  </div>
                )}
              </div>
              {/* Live Task Chat Section (Replaces Comments — Zero Latency Optimistic UI + Preserved Logs + Notifications) */}
              <div className={`${detailTab === "chat" ? "block animate-in fade-in slide-in-from-bottom-2 duration-300" : "hidden"} mb-6 border border-slate-200/80 rounded-2xl bg-gradient-to-br from-white to-slate-50/70 shadow-sm hover:shadow-md transition-all duration-300 p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-slate-800 text-sm font-semibold flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    Task Chat
                    <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {task.chats?.length || 0}
                    </span>
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Log &amp; Alerts
                  </span>
                </div>

                {task.chats && task.chats.length > 0 ? (
                  <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
                    {task.chats.map((c: any, idx: number) => {
                      const currentUserDisplay = globalUsers.find((u: any) => u.username === username)?.name || username || "You";
                      const isMine = c.user_name === currentUserDisplay || c.user_name === "You";
                      return (
                        <div
                          key={c.id || idx}
                          className={`flex gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-200 ${isMine ? "flex-row-reverse" : ""}`}
                        >
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${isMine ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-700"}`}>
                            {c.user_name ? c.user_name.charAt(0).toUpperCase() : "U"}
                          </div>
                          <div className={`max-w-[78%] p-3 rounded-2xl border shadow-xs ${isMine ? "bg-primary text-primary-foreground border-primary rounded-tr-sm" : "bg-slate-50 border-slate-200 text-slate-700 rounded-tl-sm"}`}>
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={`text-[11px] font-semibold ${isMine ? "text-primary-foreground/90" : "text-slate-800"}`}>
                                {c.user_name || "Team Member"}
                              </span>
                              <span className={`text-[10px] ${isMine ? "text-primary-foreground/70" : "text-slate-400"}`}>
                                {c.created_at ? formatDistanceToNow(new Date(c.created_at), { addSuffix: true }) : "Just now"}
                              </span>
                            </div>
                            <p className="text-xs whitespace-pre-wrap leading-relaxed">{c.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl bg-slate-50/50 mb-4">
                    No messages yet. Owner, assignees, and teammates can chat here with instant notifications.
                  </div>
                )}

                <div className="flex gap-2 relative">
                  <Textarea
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message... (Enter to send instantly)"
                    className="min-h-[42px] text-sm bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-primary py-2.5 pr-12 resize-none rounded-xl"
                    onKeyDown={async (e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        const textToSend = chatInput.trim();
                        if (!textToSend) return;
                        const currentUserDisplay = globalUsers.find((u: any) => u.username === username)?.name || username || "You";
                        const optimisticMsg = {
                          id: `temp-${Date.now()}`,
                          text: textToSend,
                          user_name: currentUserDisplay,
                          created_at: new Date().toISOString(),
                        };
                        setTask((prev: any) => prev ? { ...prev, chats: [...(prev.chats || []), optimisticMsg] } : prev);
                        setChatInput("");
                        try {
                          const res = await fetch(`${baseUrl}/${currentTaskId}/add_chat/`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                            body: JSON.stringify({ text: textToSend }),
                          });
                          if (res.ok) {
                            const saved = await res.json();
                            setTask((prev: any) => prev ? {
                              ...prev,
                              chats: (prev.chats || []).map((m: any) => m.id === optimisticMsg.id ? saved : m),
                            } : prev);
                          }
                        } catch {
                          // silent fallback sync
                          fetchTaskDetails(currentTaskId);
                        }
                      }
                    }}
                  />
                  <Button
                    onClick={async () => {
                      const textToSend = chatInput.trim();
                      if (!textToSend) return;
                      const currentUserDisplay = globalUsers.find((u: any) => u.username === username)?.name || username || "You";
                      const optimisticMsg = {
                        id: `temp-${Date.now()}`,
                        text: textToSend,
                        user_name: currentUserDisplay,
                        created_at: new Date().toISOString(),
                      };
                      setTask((prev: any) => prev ? { ...prev, chats: [...(prev.chats || []), optimisticMsg] } : prev);
                      setChatInput("");
                      try {
                        const res = await fetch(`${baseUrl}/${currentTaskId}/add_chat/`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                          body: JSON.stringify({ text: textToSend }),
                        });
                        if (res.ok) {
                          const saved = await res.json();
                          setTask((prev: any) => prev ? {
                            ...prev,
                            chats: (prev.chats || []).map((m: any) => m.id === optimisticMsg.id ? saved : m),
                          } : prev);
                        }
                      } catch {
                        fetchTaskDetails(currentTaskId);
                      }
                    }}
                    className="absolute right-2 bottom-2 h-8 w-8 rounded-full p-0 bg-slate-900 hover:bg-slate-800 text-white shrink-0 shadow-sm"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </ErrorBoundary>
        ) : null}



        {/* Slide-in Chat Panel */}
        {showChat && (
          <div className="absolute top-0 right-0 h-full w-[260px] bg-white shadow-2xl border-l border-slate-200 flex flex-col z-50 transition-transform">
            <div className="flex items-center gap-2 p-3 border-b border-slate-200 bg-blue-50">
              <button onClick={() => setShowChat(false)} className="text-slate-500 hover:text-slate-900 px-1">
                &larr;
              </button>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800">Task Chat</h3>
            </div>

            <div className="flex-1 p-2.5 overflow-y-auto bg-slate-50">
              {task?.chats && task.chats.length > 0 ? (
                task.chats.map((c: any) => (
                  <div key={c.id} className={`mb-3 flex flex-col ${c.user_name === (globalUsers.find((u: any) => u.username === username)?.name || 'You') ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[9px] text-slate-500 font-bold">{c.user_name}</span>
                      {c.created_at && <span className="text-[8px] text-slate-400">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>}
                    </div>
                    <p className={`text-xs p-2 rounded-lg max-w-[90%] shadow-sm ${c.user_name === (globalUsers.find((u: any) => u.username === username)?.name || 'You') ? 'bg-blue-500 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-none'}`}>
                      {c.text}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center text-xs text-slate-500 mt-6">Start the conversation...</div>
              )}
            </div>

            <div className="p-2 bg-white border-t border-slate-200">
              <div className="relative">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && chatInput.trim()) {
                      await fetch(`${baseUrl}/${currentTaskId}/add_chat/`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                        body: JSON.stringify({ text: chatInput })
                      });
                      fetchTaskDetails(currentTaskId);
                      setChatInput("");
                    }
                  }}
                  placeholder="Type a message..."
                  className="bg-slate-50 border-slate-200 text-slate-900 pr-10 focus-visible:ring-1 focus-visible:ring-blue-500"
                />
                <button className="absolute right-2 top-2 text-slate-400 hover:text-blue-500">
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Image Viewer Modal */}
        {viewerImage && (
          <ImageViewerModal
            open={!!viewerImage}
            onOpenChange={(open) => !open && setViewerImage(null)}
            imageUrl={viewerImage.url}
            altText={viewerImage.alt}
          />
        )}


        <div className="space-y-3">
          {/* Workflow & QC Settings (Editable) */}
          {!isBoardCard && task && (
            <div className="mt-4 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-center shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">Man in the Loop</span>
                <button
                  type="button"
                  onClick={() => updateTaskField("is_gate", !task.is_gate)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${task.is_gate
                    ? "bg-violet-600 text-white shadow-sm"
                    : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                    }`}
                >
                  {task.is_gate ? "Enabled" : "Disabled"}
                </button>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Responsible Role / People</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md flex items-center justify-between gap-2 hover:bg-slate-50 text-left truncate"
                    >
                      <span className="truncate text-slate-700">
                        {task.responsible_role || "Select roles or people..."}
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-2 space-y-2" align="start" onWheel={(e) => e.stopPropagation()}>
                    <Input
                      value={respSearch}
                      onChange={(e) => setRespSearch(e.target.value)}
                      placeholder="Search roles or employees..."
                      className="h-7 text-xs"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {[
                        ...rbacRoles.map((r: any) => ({ label: r.name || r.title, type: "Role" })),
                        ...globalUsers.map((u: any) => ({ label: u.name || u.username, type: "Employee" })),
                      ]
                        .filter((item) => item.label && item.label.toLowerCase().includes(respSearch.toLowerCase()))
                        .map((item, idx) => {
                          const selectedList = (task.responsible_role || "").split(",").map((s: string) => s.trim()).filter(Boolean);
                          const isSelected = selectedList.includes(item.label);
                          return (
                            <div
                              key={`${item.type}-${idx}`}
                              onClick={() => {
                                const next = isSelected
                                  ? selectedList.filter((s: string) => s !== item.label)
                                  : [...selectedList, item.label];
                                updateTaskField("responsible_role", next.join(", "));
                              }}
                              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-slate-100 cursor-pointer text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Checkbox checked={isSelected} className="h-3.5 w-3.5" />
                                <span className="truncate">{item.label}</span>
                              </div>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">{item.type}</span>
                            </div>
                          );
                        })}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Reviewer Role / People</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md flex items-center justify-between gap-2 hover:bg-slate-50 text-left truncate"
                    >
                      <span className="truncate text-slate-700">
                        {task.reviewer_role || "Select roles or people..."}
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-2 space-y-2" align="start" onWheel={(e) => e.stopPropagation()}>
                    <Input
                      value={revSearch}
                      onChange={(e) => setRevSearch(e.target.value)}
                      placeholder="Search roles or employees..."
                      className="h-7 text-xs"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {[
                        ...rbacRoles.map((r: any) => ({ label: r.name || r.title, type: "Role" })),
                        ...globalUsers.map((u: any) => ({ label: u.name || u.username, type: "Employee" })),
                      ]
                        .filter((item) => item.label && item.label.toLowerCase().includes(revSearch.toLowerCase()))
                        .map((item, idx) => {
                          const selectedList = (task.reviewer_role || "").split(",").map((s: string) => s.trim()).filter(Boolean);
                          const isSelected = selectedList.includes(item.label);
                          return (
                            <div
                              key={`${item.type}-${idx}`}
                              onClick={() => {
                                const next = isSelected
                                  ? selectedList.filter((s: string) => s !== item.label)
                                  : [...selectedList, item.label];
                                updateTaskField("reviewer_role", next.join(", "));
                              }}
                              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-slate-100 cursor-pointer text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Checkbox checked={isSelected} className="h-3.5 w-3.5" />
                                <span className="truncate">{item.label}</span>
                              </div>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">{item.type}</span>
                            </div>
                          );
                        })}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}

          {/* QC Gate Review Bar */}
          {!isBoardCard && task?.is_gate && (() => {
            const currentUserObj = globalUsers.find((u: any) => u.username === username);
            const currentFullName = (currentUserObj?.name || username || "").toLowerCase();
            const currentRole = (localStorage.getItem("role") || "").toLowerCase();
            const reviewerTokens = (task.reviewer_role || "").split(",").map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            const isReviewer =
              (task.reviewer && currentUserObj?.id && Number(task.reviewer) === Number(currentUserObj.id)) ||
              reviewerTokens.some((t: string) => t === currentFullName || t === (username || "").toLowerCase() || (currentRole && t === currentRole));
            return (
              <div className="mt-3 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-500/10 via-purple-500/5 to-transparent p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="text-xs">
                  <span className="font-semibold text-violet-700 dark:text-violet-300">Man in the loop Review: </span>
                  <span className="capitalize font-medium">
                    {task.qc_status === "pending_review"
                      ? "Sent for QC — Waiting for approval"
                      : task.qc_status || "none"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {task.qc_status !== "pending_review" && task.qc_status !== "approved" && (
                    <Button
                      size="sm"
                      className="h-7 text-xs bg-violet-600 hover:bg-violet-700 text-white"
                      onClick={async () => {
                        const res = await fetch(`${API_BASE}/projects/tasks/${currentTaskId}/qc-review/`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                          body: JSON.stringify({ action: "request_review" }),
                        });
                        if (res.ok) {
                          toast.success("Sent for QC! Reviewer has been notified.");
                          fetchTaskDetails(currentTaskId);
                          onTaskUpdate?.();
                        }
                      }}
                    >
                      Send for QC
                    </Button>
                  )}
                  {isReviewer && task.qc_status === "pending_review" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10"
                        onClick={async () => {
                          const res = await fetch(`${API_BASE}/projects/tasks/${currentTaskId}/qc-review/`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ action: "approve" }),
                          });
                          if (res.ok) {
                            toast.success("QC Gate Accepted! Task can now be marked complete.");
                            fetchTaskDetails(currentTaskId);
                          }
                        }}
                      >
                        Accept QC
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs border-rose-500/40 text-rose-700 hover:bg-rose-500/10"
                        onClick={async () => {
                          const res = await fetch(`${API_BASE}/projects/tasks/${currentTaskId}/qc-review/`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ action: "reject" }),
                          });
                          if (res.ok) {
                            toast.info("QC Gate Rejected & logged.");
                            fetchTaskDetails(currentTaskId);
                          }
                        }}
                      >
                        Reject QC
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Employee Capacity & Domino Effect Modal */}
        {!isBoardCard && task && (
          <EmployeeCapacityModal
            isOpen={showCapacityModal}
            onClose={() => setShowCapacityModal(false)}
            taskId={currentTaskId}
            taskTitle={task.title || "Task"}
            currentAssigneeId={task.assigned_to}
            currentHours={Number(task.estimated_hours || 8)}
            currentDueDate={task.due_date}
            users={(globalUsers || []).map((e: any) => ({ id: e.id, name: e.name || e.username || `User ${e.id}` }))}
            onAssigned={() => {
              fetchTaskDetails(currentTaskId);
              if (onTaskUpdate) onTaskUpdate();
            }}
          />
        )}

      </DialogContent>
    </Dialog>
  );
}
