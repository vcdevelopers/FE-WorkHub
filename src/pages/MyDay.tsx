import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare, Plus, Clock, Flag, Circle, CheckCircle2, Calendar, Users, Video,
  RotateCcw, AlertTriangle, Link2, MoreHorizontal, Edit, Trash2, Eye, PartyPopper, Cake, Loader2,
  PanelRightClose, PanelRightOpen
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { useLocation } from "react-router-dom";
import { PagedPagination } from "@/components/ui/PagedPagination";
import { useTaskContext } from "@/context/TaskContext";
import { TaskCreateDialog } from "@/components/tasks/TaskCreateDialog";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { TaskWorkspacePanel } from "@/components/tasks/TaskWorkspacePanel";
import { Task } from "@/types/tasks";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/api/client";
import { getMyDayDashboard, getAdminTaskSummary } from "@/api/tasks";
import { MEDIA_BASE } from "@/config";

const priorityConfig: Record<string, { color: string; label: string }> = {
  P1: { color: "bg-destructive text-destructive-foreground", label: "P1 Critical" },
  P2: { color: "bg-warning text-warning-foreground", label: "P2 High" },
  P3: { color: "bg-info text-info-foreground", label: "P3 Medium" },
  P4: { color: "bg-muted text-muted-foreground", label: "P4 Low" },
};

const statusIcon = (status: string) => {
  if (status === "in-progress") return <div className="h-4 w-4 rounded-full border-2 border-primary bg-primary/20" />;
  if (status === "done") return <CheckCircle2 className="h-4 w-4 text-success" />;
  if (status === "blocked") return <AlertTriangle className="h-4 w-4 text-destructive" />;
  return <Circle className="h-4 w-4 text-muted-foreground" />;
};

const getDueColor = (dueDateStr: string | null, isDelayed: boolean, isDone: boolean = false) => {
  if (isDone) return "text-muted-foreground";
  if (isDelayed) return "text-red-700 font-bold";
  if (!dueDateStr) return "text-muted-foreground";
  
  const due = new Date(dueDateStr).getTime();
  const now = new Date().getTime();
  const diffHours = (due - now) / (1000 * 60 * 60);
  
  if (diffHours < 0) return "text-red-700 font-bold"; // overdue
  if (diffHours <= 24) return "text-yellow-600 font-semibold"; // less time
  return "text-green-600"; // plenty of time
};

export default function MyDay() {
  const location = useLocation();
  const { token, username, fullName, portalType, role, isLoading: isAuthLoading, accessRoutes } = useAuth();
  
  const myDayAccess = accessRoutes?.find((r: any) => r.site_id === 'tasks-my-day' || r.site_name === '/tasks/my-day');
  const hasSpecialAccess = myDayAccess?.permissions?.view_team === true || String(myDayAccess?.permissions?.view_team) === 'true' || myDayAccess?.permissions?.view === 'team' || myDayAccess?.permissions?.view === 'all';
  const hasAdminAccess = myDayAccess?.permissions?.view === 'all';

  const isAdmin = portalType === 'site_admin' || portalType === 'super_user' || role === 'admin' || role?.toLowerCase().includes('admin') || hasSpecialAccess;
  const isSiteAdmin = portalType === 'site_admin' || portalType === 'super_user' || hasAdminAccess || hasSpecialAccess;
  const { tasks, addTask, updateTask, deleteTask, setSelectedTask, isLoadingTasks, fetchTasks, fetchTaskDetails, totalTasks, totalPages, statusCounts } = useTaskContext();
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (location.state?.selectedTaskId) {
      fetchTaskDetails(location.state.selectedTaskId.toString());
    }
  }, [location.state]);

  const [searchQuery, setSearchQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [meetingsOpen, setMeetingsOpen] = useState(false);
  const [birthdaysOpen, setBirthdaysOpen] = useState(false);
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterAssignee, setFilterAssignee] = useState("all");
  const [filterCreator, setFilterCreator] = useState("all");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [filterDelayed, setFilterDelayed] = useState(false);
  const [viewMode, setViewMode] = useState<"my_tasks" | "team_tasks">("my_tasks");
  const [meetings, setMeetings] = useState<any[]>([]);
  const [birthdays, setBirthdays] = useState<any[]>([]);
  const [employees, setEmployees] = useState<{id: number, name: string}[]>([]);

  const [adminSummary, setAdminSummary] = useState({ totalTasks: 0, completed: 0, inProgress: 0, blocked: 0, open: 0 });
  const [adminFilterCreatedBy, setAdminFilterCreatedBy] = useState("all");
  const [adminFilterAssignedTo, setAdminFilterAssignedTo] = useState("all");
  const [adminFilterStartDate, setAdminFilterStartDate] = useState("");
  const [adminFilterEndDate, setAdminFilterEndDate] = useState("");

  useEffect(() => {
    if (token) {
      getMyDayDashboard()
        .then(data => {
          setMeetings(data.upcomingMeetings || []);
          setBirthdays(data.upcomingBirthdays || []);
        })
        .catch(console.error);
        
      apiClient('/auth/employees/')
        .then(res => {
          const formatted = (res || []).map((u: any) => ({
            id: u.id,
            name: u.full_name || u.username
          }));
          setEmployees(formatted);
        })
        .catch(console.error);
    }
  }, [token]);

  const refreshAdminSummary = () => {
    if (token) {
      getAdminTaskSummary({
        created_by: adminFilterCreatedBy,
        assigned_to: adminFilterAssignedTo,
        start_date: adminFilterStartDate,
        end_date: adminFilterEndDate
      }).then((res: any) => {
        if (res) setAdminSummary(res);
      }).catch(console.error);
    }
  };

  useEffect(() => {
    refreshAdminSummary();
  }, [token, adminFilterCreatedBy, adminFilterAssignedTo, adminFilterStartDate, adminFilterEndDate]);

  useEffect(() => {
    const handleSync = () => {
      refreshAdminSummary();
    };
    const handleTaskCreated = (e: any) => {
      const task = e.detail;
      const s = task?.status;
      const key = (s === 'done' || s === 'completed') ? 'completed' : (s === 'in-progress' || s === 'in_progress') ? 'inProgress' : (s === 'blocked' || s === 'delayed') ? 'blocked' : 'open';
      setAdminSummary(prev => ({
        ...prev,
        totalTasks: prev.totalTasks + 1,
        [key]: (prev[key as keyof typeof prev] || 0) + 1,
      }));
      refreshAdminSummary();
    };
    const handleTaskDeleted = () => {
      refreshAdminSummary();
    };
    window.addEventListener('tasks-updated', handleSync);
    window.addEventListener('task-created', handleTaskCreated);
    window.addEventListener('task-deleted', handleTaskDeleted);
    return () => {
      window.removeEventListener('tasks-updated', handleSync);
      window.removeEventListener('task-created', handleTaskCreated);
      window.removeEventListener('task-deleted', handleTaskDeleted);
    };
  }, [token, adminFilterCreatedBy, adminFilterAssignedTo, adminFilterStartDate, adminFilterEndDate]);

  const allTasksCacheRef = useRef<Task[]>([]);
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (token) {
      const isInitial = isInitialMount.current;
      isInitialMount.current = false;
      const delay = setTimeout(() => {
        fetchTasks({
          search: searchQuery,
          priority: filterPriority,
          status: filterStatus === "delayed" ? "all" : filterStatus,
          assignee: filterAssignee,
          creator: filterCreator,
          is_delayed: filterDelayed,
          view_mode: viewMode,
          start_date: filterStartDate,
          end_date: filterEndDate,
          page: currentPage
        }, !isInitial);
      }, isInitial ? 0 : 150);
      return () => clearTimeout(delay);
    }
  }, [searchQuery, filterPriority, filterStatus, filterAssignee, filterCreator, filterDelayed, filterStartDate, filterEndDate, viewMode, currentPage, token]);

  // Keep a cached pool of all tasks when status is 'all'
  useEffect(() => {
    if ((!filterStatus || filterStatus === "all") && tasks.length > 0) {
      allTasksCacheRef.current = tasks;
    }
  }, [tasks, filterStatus]);

  // Instant 0ms filtering so tasks never vanish or blink on card click
  const displayedTasks = useMemo(() => {
    if (!filterStatus || filterStatus === "all") return tasks;

    // Check if tasks state from server already matches this filter
    const matchesCurrent = tasks.length > 0 && tasks.every(t => {
      const s = (t.status || "").toLowerCase();
      if (filterStatus === "done") return s === "done" || s === "completed";
      if (filterStatus === "in-progress") return s === "in-progress" || s === "in_progress";
      if (filterStatus === "todo") return s === "todo" || s === "pending" || s === "open";
      if (filterStatus === "blocked") return s === "blocked" || s === "delayed" || s === "on_hold";
      if (filterStatus === "delayed") {
        const d = t.dueDate || t.due_date;
        if (!d || ["done", "completed", "cancelled"].includes(s)) return false;
        const m = String(d).match(/^(\d{2})-(\d{2})-(\d{4})$/);
        const dt = m ? new Date(`${m[3]}-${m[2]}-${m[1]}`) : new Date(d);
        return !isNaN(dt.getTime()) && dt <= new Date(Date.now() + 86400000);
      }
      return s === filterStatus;
    });

    if (matchesCurrent) {
      return tasks;
    }

    // Filter immediately in-memory from cached task pool or current tasks
    const sourcePool = allTasksCacheRef.current.length > 0 ? allTasksCacheRef.current : tasks;
    return sourcePool.filter(t => {
      const s = (t.status || "").toLowerCase();
      if (filterStatus === "done") return s === "done" || s === "completed";
      if (filterStatus === "in-progress") return s === "in-progress" || s === "in_progress";
      if (filterStatus === "todo") return s === "todo" || s === "pending" || s === "open";
      if (filterStatus === "blocked") return s === "blocked" || s === "delayed" || s === "on_hold";
      if (filterStatus === "delayed") {
        const d = t.dueDate || t.due_date;
        if (!d || ["done", "completed", "cancelled"].includes(s)) return false;
        const m = String(d).match(/^(\d{2})-(\d{2})-(\d{4})$/);
        const dt = m ? new Date(`${m[3]}-${m[2]}-${m[1]}`) : new Date(d);
        return !isNaN(dt.getTime()) && dt <= new Date(Date.now() + 86400000);
      }
      return s === filterStatus;
    });
  }, [tasks, filterStatus]);

  const handleTaskStatusChange = (taskId: string, newStatus: Task["status"], oldStatus?: Task["status"]) => {
    const currentStatus = oldStatus || tasks.find(t => t.id.toString() === taskId.toString())?.status || "todo";
    if (currentStatus === newStatus) return;

    // Optimistically update adminSummary immediately without waiting for server
    setAdminSummary(prev => {
      const getStatusKey = (s: string) => {
        if (s === 'done' || s === 'completed') return 'completed';
        if (s === 'in-progress' || s === 'in_progress') return 'inProgress';
        if (s === 'blocked' || s === 'delayed') return 'blocked';
        return 'open';
      };
      const oldKey = getStatusKey(currentStatus);
      const newKey = getStatusKey(newStatus);
      if (oldKey === newKey) return prev;
      return {
        ...prev,
        [oldKey]: Math.max(0, (prev[oldKey as keyof typeof prev] || 0) - 1),
        [newKey]: (prev[newKey as keyof typeof prev] || 0) + 1,
      };
    });

    updateTask(taskId, { status: newStatus });
  };

  const toggleComplete = (task: Task) => {
    const newStatus = (task.status === "done" ? "todo" : "done") as any;
    handleTaskStatusChange(task.id, newStatus, task.status);
  };

  // Robust card count metrics that never collapse or vanish when clicking status filters
  const totalFromStatusCounts = (statusCounts.done || 0) + (statusCounts.inProgress || 0) + (statusCounts.todo || 0) + (statusCounts.blocked || 0);
  const displayTotal = adminSummary.totalTasks > 0
    ? adminSummary.totalTasks
    : totalFromStatusCounts > 0
      ? totalFromStatusCounts
      : totalTasks;
  const displayCompleted = adminSummary.totalTasks > 0 ? adminSummary.completed : statusCounts.done;
  const displayInProgress = adminSummary.totalTasks > 0 ? adminSummary.inProgress : statusCounts.inProgress;
  const displayOpen = adminSummary.totalTasks > 0 ? adminSummary.open : statusCounts.todo;

  const handleCardClick = (status: string) => {
    // If clicking already selected card, toggle back to "all", otherwise set status
    const nextStatus = filterStatus === status ? "all" : status;
    setViewMode(isSiteAdmin ? "team_tasks" : "my_tasks");
    setFilterStatus(nextStatus);
    fetchTasks({ status: nextStatus === "all" || nextStatus === "delayed" ? undefined : nextStatus });
    if (isSiteAdmin) {
      setFilterAssignee(adminFilterAssignedTo);
      setFilterCreator(adminFilterCreatedBy);
      setFilterStartDate(adminFilterStartDate);
      setFilterEndDate(adminFilterEndDate);
    } else {
      setFilterAssignee("all");
      setFilterCreator("all");
      setFilterStartDate("");
      setFilterEndDate("");
    }
  };

  const today = new Date();
  const dayName = today.toLocaleDateString("en-US", { weekday: "long" });
  const dateStr = today.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).getDay();
  const monthName = today.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <h1 className="text-3xl font-display font-black bg-clip-text text-transparent bg-gradient-to-r from-slate-900 via-primary to-violet-600 tracking-tight">My Tasks</h1>
          <p className="text-muted-foreground mt-1.5 text-sm font-medium">{dayName}, {dateStr}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button className="gradient-primary text-primary-foreground gap-1.5 rounded-full px-5" onClick={() => { setEditTask(null); setShowCreate(true); }}>
            <Plus className="h-4 w-4" /> Create Task
          </Button>
        </div>
      </div>

      <div className="space-y-4 mb-6">
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMeetingsOpen(true)}
            title="Meetings Today"
            className="h-9 px-3 gap-1.5 rounded-xl border-border/70 bg-card shadow-sm hover:border-primary/40"
          >
            <Video className="h-4 w-4 text-primary" />
            <span className="text-xs font-medium">{meetings.length}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBirthdaysOpen(true)}
            title="Upcoming Birthdays"
            className="h-9 px-3 gap-1.5 rounded-xl border-border/70 bg-card shadow-sm hover:border-amber-500/40"
          >
            <PartyPopper className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-medium">{birthdays.length}</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className={`border-0 bg-gradient-to-br from-slate-50 to-slate-100/80 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-all duration-200 transform hover:-translate-y-0.5 cursor-pointer overflow-hidden relative group ${filterStatus === 'all' ? 'ring-2 ring-slate-700/80 shadow-md scale-[1.01]' : 'opacity-90 hover:opacity-100'}`} onClick={() => handleCardClick("all")}>
            <div className="absolute inset-0 bg-gradient-to-r from-slate-800/0 via-slate-800/5 to-slate-800/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <CardContent className="p-5 relative z-10">
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Total Tasks</p>
              <p className="text-3xl font-black text-slate-800 mt-2 tracking-tight">{displayTotal}</p>
            </CardContent>
          </Card>
          <Card className={`border-0 bg-gradient-to-br from-emerald-50 to-emerald-100/80 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.1)] hover:shadow-[0_8px_30px_rgba(16,185,129,0.2)] transition-all duration-200 transform hover:-translate-y-0.5 cursor-pointer overflow-hidden relative group ${filterStatus === 'done' ? 'ring-2 ring-emerald-500 shadow-md scale-[1.01]' : 'opacity-90 hover:opacity-100'}`} onClick={() => handleCardClick("done")}>
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/0 via-emerald-500/10 to-emerald-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <CardContent className="p-5 relative z-10">
              <p className="text-sm font-semibold text-emerald-600 uppercase tracking-wider">Completed</p>
              <p className="text-3xl font-black text-emerald-700 mt-2 tracking-tight">{displayCompleted}</p>
            </CardContent>
          </Card>
          <Card className={`border-0 bg-gradient-to-br from-indigo-50 to-indigo-100/80 shadow-[0_2px_10px_-3px_rgba(99,102,241,0.1)] hover:shadow-[0_8px_30px_rgba(99,102,241,0.2)] transition-all duration-200 transform hover:-translate-y-0.5 cursor-pointer overflow-hidden relative group ${filterStatus === 'in-progress' ? 'ring-2 ring-indigo-500 shadow-md scale-[1.01]' : 'opacity-90 hover:opacity-100'}`} onClick={() => handleCardClick("in-progress")}>
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/0 via-indigo-500/10 to-indigo-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <CardContent className="p-5 relative z-10">
              <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">In Progress</p>
              <p className="text-3xl font-black text-indigo-700 mt-2 tracking-tight">{displayInProgress}</p>
            </CardContent>
          </Card>
          <Card className={`border-0 bg-gradient-to-br from-orange-50 to-orange-100/80 shadow-[0_2px_10px_-3px_rgba(249,115,22,0.1)] hover:shadow-[0_8px_30px_rgba(249,115,22,0.2)] transition-all duration-200 transform hover:-translate-y-0.5 cursor-pointer overflow-hidden relative group ${filterStatus === 'todo' ? 'ring-2 ring-orange-500 shadow-md scale-[1.01]' : 'opacity-90 hover:opacity-100'}`} onClick={() => handleCardClick("todo")}>
            <div className="absolute inset-0 bg-gradient-to-r from-orange-500/0 via-orange-500/10 to-orange-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <CardContent className="p-5 relative z-10">
              <p className="text-sm font-semibold text-orange-600 uppercase tracking-wider">Open</p>
              <p className="text-3xl font-black text-orange-700 mt-2 tracking-tight">{displayOpen}</p>
            </CardContent>
          </Card>
          <Card className={`border-0 bg-gradient-to-br from-rose-50 to-rose-100/80 shadow-[0_2px_10px_-3px_rgba(244,63,94,0.1)] hover:shadow-[0_8px_30px_rgba(244,63,94,0.2)] transition-all duration-200 transform hover:-translate-y-0.5 cursor-pointer overflow-hidden relative group ${filterStatus === 'delayed' ? 'ring-2 ring-rose-500 shadow-md scale-[1.01]' : 'opacity-90 hover:opacity-100'}`} onClick={() => handleCardClick("delayed")}>
            <div className="absolute inset-0 bg-gradient-to-r from-rose-500/0 via-rose-500/10 to-rose-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <CardContent className="p-5 relative z-10">
              <p className="text-sm font-semibold text-rose-600 uppercase tracking-wider">Delayed / At-Risk</p>
              <p className="text-3xl font-black text-rose-700 mt-2 tracking-tight">
                {tasks.filter((t: any) => {
                  const d = t.dueDate || t.due_date;
                  if (!d || ["done", "completed", "cancelled"].includes((t.status || "").toLowerCase())) return false;
                  const m = String(d).match(/^(\d{2})-(\d{2})-(\d{4})$/);
                  const dt = m ? new Date(`${m[3]}-${m[2]}-${m[1]}`) : new Date(d);
                  return !isNaN(dt.getTime()) && dt <= new Date(Date.now() + 86400000);
                }).length}
              </p>
            </CardContent>
          </Card>
        </div>
        {isSiteAdmin && (
          <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-lg border-0 shadow-sm mt-2">
            <div className="flex items-center gap-1.5 px-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Admin Filters</span>
            </div>
            <Select value={adminFilterCreatedBy} onValueChange={setAdminFilterCreatedBy}>
              <SelectTrigger className="w-[150px] h-9 text-xs bg-slate-50 border-slate-200">
                <SelectValue placeholder="Created By" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Creators</SelectItem>
                {employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={adminFilterAssignedTo} onValueChange={setAdminFilterAssignedTo}>
              <SelectTrigger className="w-[150px] h-9 text-xs bg-slate-50 border-slate-200">
                <SelectValue placeholder="Assigned To" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                {employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={`h-9 text-xs px-3 w-[130px] justify-start text-left font-normal bg-slate-50 border-slate-200 ${!adminFilterStartDate && "text-muted-foreground"}`}>
                    <Calendar className="mr-2 h-3.5 w-3.5 shrink-0" />
                    {adminFilterStartDate ? format(new Date(adminFilterStartDate), "MMM d, yyyy") : <span>Start date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={adminFilterStartDate ? new Date(adminFilterStartDate) : undefined}
                    onSelect={(d) => setAdminFilterStartDate(d ? format(d, "yyyy-MM-dd") : "")}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <span className="text-xs text-muted-foreground font-medium px-1">to</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={`h-9 text-xs px-3 w-[130px] justify-start text-left font-normal bg-slate-50 border-slate-200 ${!adminFilterEndDate && "text-muted-foreground"}`}>
                    <Calendar className="mr-2 h-3.5 w-3.5 shrink-0" />
                    {adminFilterEndDate ? format(new Date(adminFilterEndDate), "MMM d, yyyy") : <span>End date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={adminFilterEndDate ? new Date(adminFilterEndDate) : undefined}
                    onSelect={(d) => setAdminFilterEndDate(d ? format(d, "yyyy-MM-dd") : "")}
                    initialFocus
                    disabled={(date) => adminFilterStartDate ? date < new Date(adminFilterStartDate) : false}
                  />
                </PopoverContent>
              </Popover>
              {(adminFilterStartDate || adminFilterEndDate) && (
                <Button variant="ghost" size="sm" onClick={() => { setAdminFilterStartDate(""); setAdminFilterEndDate(""); }} className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground">
                  Clear
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 relative transition-all duration-300">
        <div className="space-y-4 transition-all duration-300">
          {/* Quick Add */}
          <Card className="shadow-card">
            <CardContent className="p-3">
              <div className="flex gap-2 items-center">
                <Input placeholder="Search tasks or #ID..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  className="flex-1" />
                
                {isAdmin && (
                  <div className="flex bg-slate-100 p-1 rounded-full border border-slate-200 shadow-sm shrink-0">
                    <button 
                      onClick={() => setViewMode("my_tasks")}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-all ${viewMode === "my_tasks" ? "bg-white text-slate-800 shadow" : "text-slate-500 hover:text-slate-700"}`}
                    >
                      My Tasks
                    </button>
                    <button 
                      onClick={() => setViewMode("team_tasks")}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-all ${viewMode === "team_tasks" ? "bg-white text-slate-800 shadow" : "text-slate-500 hover:text-slate-700"}`}
                    >
                      Team Tasks
                    </button>
                  </div>
                )}
                
                <Button size="sm" onClick={() => { setEditTask(null); setShowCreate(true); }} className="gradient-primary text-primary-foreground gap-1.5 shrink-0">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 bg-slate-50/50 p-2 rounded-lg border border-slate-100">
            <div className="flex items-center gap-1.5 px-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Filter by</span>
            </div>
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="P1">🔴 P1 Critical</SelectItem>
                <SelectItem value="P2">🟠 P2 High</SelectItem>
                <SelectItem value="P3">🔵 P3 Medium</SelectItem>
                <SelectItem value="P4">⚪ P4 Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="todo">Yet to Start</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
            {isSiteAdmin && viewMode === 'team_tasks' && (
              <>
                <Select value={filterAssignee} onValueChange={setFilterAssignee}>
                  <SelectTrigger className="w-[150px] h-8 text-xs">
                    <SelectValue placeholder="Filter By Assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Assignees</SelectItem>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={filterCreator} onValueChange={setFilterCreator}>
                  <SelectTrigger className="w-[150px] h-8 text-xs">
                    <SelectValue placeholder="Filter By Creator" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Creators</SelectItem>
                    {employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="hidden sm:block w-px h-5 bg-slate-200 mx-1"></div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={`h-8 text-xs px-2.5 w-[130px] justify-start text-left font-normal ${!filterStartDate && "text-muted-foreground"}`}>
                        <Calendar className="mr-2 h-3.5 w-3.5 shrink-0" />
                        {filterStartDate ? format(new Date(filterStartDate), "MMM d, yyyy") : <span>Start date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={filterStartDate ? new Date(filterStartDate) : undefined}
                        onSelect={(d) => setFilterStartDate(d ? format(d, "yyyy-MM-dd") : "")}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  {(filterStartDate || filterEndDate) && (
                    <Button variant="ghost" size="sm" onClick={() => { setFilterStartDate(""); setFilterEndDate(""); }} className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground">
                      Clear
                    </Button>
                  )}
                </div>
              </>
            )}
            <Badge variant="secondary" className="text-xs h-8 px-3 flex items-center">{displayedTasks.length} tasks</Badge>
          </div>

          {/* Task List */}
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-primary" /> {viewMode === 'team_tasks' ? 'Team Tasks' : 'Tasks'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border max-h-[650px] overflow-y-auto custom-scrollbar">
                {(isLoadingTasks && tasks.length === 0) || (isAuthLoading && tasks.length === 0) ? (
                  <div className="p-12 flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : displayedTasks.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center">
                    <CheckSquare className="h-10 w-10 text-slate-200 mb-3" />
                    <p className="text-sm font-medium">{viewMode === 'team_tasks' ? 'No team task' : 'No task'}</p>
                  </div>
                ) : (
                  <>
                    {isLoadingTasks && (
                      <div className="h-0.5 w-full bg-primary/20 overflow-hidden">
                        <div className="h-full bg-primary animate-pulse w-full" />
                      </div>
                    )}
                    {displayedTasks.map((task) => {
                  const done = task.status === "done";
                  const pConfig = priorityConfig[task.priority] || priorityConfig.P4;
                  const checklistDone = (task.checklist || []).filter(c => c.completed).length;
                  const checklistTotal = (task.checklist || []).length;
                  return (
                    <div key={task.id}
                      className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-4 py-3 hover:bg-white hover:shadow-md hover:border-primary/20 transition-all duration-200 transform hover:-translate-y-0.5 group cursor-pointer rounded-lg border border-transparent mb-1 mx-1 ${done ? "opacity-50 grayscale-[0.3]" : ""} ${task.isUrgent && !done ? "bg-destructive/5 border-l-2 border-l-destructive shadow-sm" : ""}`}
                      onClick={() => setSelectedTask(task)}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-[250px]">
                        <div className={`w-2 h-2 rounded-full shrink-0 mt-2 ${
                          task.healthStatus === 'red' ? 'bg-destructive' :
                          task.healthStatus === 'yellow' ? 'bg-amber-500' :
                          task.healthStatus === 'green' ? 'bg-emerald-500' : 'bg-primary/40'
                        }`} />
                        <div className="flex flex-col min-w-0 w-full gap-2.5">
                          {/* Title and Badges */}
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {task.isQueued && (
                                <Badge variant="outline" className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0 border-slate-200 uppercase tracking-wider">Queued</Badge>
                              )}
                              {task.isUrgent && <AlertTriangle className="h-3 w-3 text-destructive shrink-0" />}
                              <p className={`text-sm font-medium flex items-center gap-1.5 ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                {task.title}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <Badge className={`${pConfig.color} text-[10px] px-1.5 py-0 font-semibold`}>{task.priority}</Badge>
                              {task.project && <span className="text-xs text-muted-foreground">{task.project}</span>}
                              {(task.dependencies || []).length > 0 && (
                                <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground"><Link2 className="h-2.5 w-2.5" />{(task.dependencies || []).length} deps</span>
                              )}
                              {task.repeat?.enabled && (
                                <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground"><RotateCcw className="h-2.5 w-2.5" />{task.repeat.type}</span>
                              )}
                              {checklistTotal > 0 && (
                                <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground"><CheckSquare className="h-2.5 w-2.5" />{checklistDone}/{checklistTotal}</span>
                              )}
                              {(task.subtasks || []).length > 0 && (
                                <span className="text-[10px] text-muted-foreground">{(task.subtasks || []).filter(s => s.status === "done").length}/{(task.subtasks || []).length} subtasks</span>
                              )}
                            </div>
                          </div>

                          {/* Metadata on the Left Hand Side */}
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-500">Created by:</span> 
                                <span className="text-foreground">{task.createdBy?.name || (task as any).created_by_name || "System"}</span>
                              </span>
                              <span className="flex items-center gap-1.5 border-l pl-4 border-border/60">
                                <span className="font-semibold text-slate-500">Created on:</span> 
                                <span className="text-foreground text-xs">
                                  {(task as any).created_at && !isNaN(new Date((task as any).created_at).getTime())
                                    ? new Date((task as any).created_at).toLocaleString(undefined, { 
                                        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' 
                                      }) 
                                    : (task.createdDate && !isNaN(new Date(task.createdDate).getTime()) ? new Date(task.createdDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : "Unknown")}
                                </span>
                              </span>
                              {viewMode !== 'my_tasks' && (
                                <span className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-500">Assigned to:</span> 
                                  {isSiteAdmin ? (
                                    <Popover>
                                      <PopoverTrigger asChild>
                                        <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity min-w-[60px] min-h-[24px]">
                                          {(!task.assignees || task.assignees.length === 0) ? (
                                            <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-500 border-dashed">Unassigned</Badge>
                                          ) : task.assignees.length <= 2 ? (
                                            <span className="text-xs font-medium text-foreground">{task.assignees.map((a: any) => a.name).join(', ')}</span>
                                          ) : (
                                            <span className="text-xs font-medium text-foreground bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 flex items-center gap-1">
                                              {task.assignees.slice(0, 2).map((a: any) => a.name).join(', ')} <span className="text-slate-500 font-bold ml-0.5 text-[10px]">+{task.assignees.length - 2} more</span>
                                            </span>
                                          )}
                                        </div>
                                      </PopoverTrigger>
                                      <PopoverContent className="w-[260px] p-2" align="start" onClick={(e) => e.stopPropagation()}>
                                        <div className="space-y-2">
                                          <h4 className="font-medium text-xs text-muted-foreground uppercase tracking-wider mb-2">Assign Users</h4>
                                          <div className="max-h-[200px] overflow-y-auto space-y-1 custom-scrollbar">
                                            {employees.map(e => {
                                              const isSelected = (task.assignees || []).some(a => a.id?.toString() === e.id.toString());
                                              return (
                                                <div 
                                                  key={e.id} 
                                                  className="flex items-center gap-3 p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                                                  onClick={() => {
                                                    const newAssignees = isSelected 
                                                      ? (task.assignees || []).filter(a => a.id?.toString() !== e.id.toString()).map(a => parseInt(a.id as string))
                                                      : [...(task.assignees || []).map(a => parseInt(a.id as string)), parseInt(e.id.toString())];
                                                    updateTask(task.id, { assigneeIds: newAssignees } as any);
                                                  }}
                                                >
                                                  <Checkbox checked={isSelected} className="h-4 w-4" />
                                                  <span className="text-sm">{e.name}</span>
                                                </div>
                                              )
                                            })}
                                          </div>
                                        </div>
                                      </PopoverContent>
                                    </Popover>
                                  ) : (
                                    <div className="flex items-center min-w-[60px] min-h-[24px]">
                                      {(!task.assignees || task.assignees.length === 0) ? (
                                        <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-500 border-dashed">Unassigned</Badge>
                                      ) : task.assignees.length <= 2 ? (
                                        <span className="text-xs font-medium text-foreground">{task.assignees.map((a: any) => a.name).join(', ')}</span>
                                      ) : (
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                                            <span className="text-xs font-medium text-foreground bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 flex items-center gap-1 cursor-pointer hover:bg-slate-200 transition-colors">
                                              {task.assignees.slice(0, 2).map((a: any) => a.name).join(', ')} <span className="text-slate-500 font-bold ml-0.5 text-[10px]">+{task.assignees.length - 2} more</span>
                                            </span>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent onClick={e => e.stopPropagation()}>
                                            {task.assignees.map((a: any, idx: number) => (
                                              <DropdownMenuItem key={a.id || idx} className="text-xs">
                                                {a.name}
                                              </DropdownMenuItem>
                                            ))}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      )}
                                    </div>
                                  )}
                                </span>
                              )}
                              <span className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-500">Due Date:</span> 
                                <span className={getDueColor(task.dueDate || (task as any).due_date, (task as any).status === 'delayed' || (task as any).status === 'delay' || task.healthStatus === 'red', done)}>
                                  {(task.dueDate || (task as any).due_date) && !isNaN(new Date(task.dueDate || (task as any).due_date).getTime())
                                    ? new Date(task.dueDate || (task as any).due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                                    : "No due date"}
                                </span>
                              </span>
                            </div>
                            
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground mt-0.5">
                              <div className="flex items-center gap-2.5">
                                <span className="font-medium text-slate-500 text-xs tracking-wide">Task ID - {task.id}</span>
                                {task.dueTime && (
                                  <div className="flex items-center gap-1 text-[13px] text-muted-foreground font-medium">
                                    <Clock className="h-3.5 w-3.5" />{task.dueTime}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                        
                      {/* Right Hand Side: Status & Actions */}
                      <div className="flex items-center shrink-0 gap-3 ml-auto">
                        {/* Status Dropdown */}
                        <div className="shrink-0" onClick={e => e.stopPropagation()}>
                          <Select value={task.status} onValueChange={v => handleTaskStatusChange(task.id, v as any, task.status)}>
                            <SelectTrigger className={`w-[105px] h-7 text-[10px] font-semibold border-none ${task.status === 'done' ? 'bg-success/10 text-success' : task.status === 'in-progress' ? 'bg-primary/10 text-primary' : task.status === 'blocked' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                              <SelectItem value="todo">Yet to Start</SelectItem>
                              <SelectItem value="in-progress">In Progress</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                              <SelectItem value="blocked">Blocked</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        {/* Actions */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                            <Button size="icon" variant="ghost" className="h-7 w-7 opacity-0 group-hover:opacity-100">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSelectedTask(task); }}><Eye className="h-3.5 w-3.5 mr-1.5" /> Open</DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setEditTask(task); setShowCreate(true); }}><Edit className="h-3.5 w-3.5 mr-1.5" /> Edit</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteTask(task.id); }}><Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}
                  </>
                )}
              </div>

              <PagedPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </CardContent>
          </Card>
        </div>

        {false && isSidebarOpen && (
          <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Mini Calendar */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />{monthName}
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
                  <div key={d} className="py-1 font-semibold text-muted-foreground">{d}</div>
                ))}
                {Array.from({ length: firstDay }).map((_, i) => <div key={`e-${i}`} />)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const isToday = day === today.getDate();
                  return (
                    <div key={day} className={`py-1 rounded-md cursor-pointer transition-colors ${isToday ? "gradient-primary text-primary-foreground font-bold" : "hover:bg-muted text-foreground"}`}>
                      {day}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Meetings */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Video className="h-4 w-4 text-accent" /> Meetings Today
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {meetings.length > 0 ? meetings.map(m => {
                const timeString = m.time.includes('T') ? new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : m.time;
                return (
                <div key={m.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="h-8 w-1 rounded-full gradient-primary shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{m.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />{timeString} · {m.duration}
                    </div>
                    <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                      <Users className="h-3 w-3" />{m.attendees?.length || m.attendees || 0} attendees
                      {m.type === "recurring" && <span className="flex items-center gap-0.5 ml-1"><RotateCcw className="h-3 w-3" /> Recurring</span>}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="text-xs h-7 shrink-0" onClick={() => {
                    if (m.meeting_link) {
                      window.open(m.meeting_link, '_blank');
                    } else {
                      window.location.href = `/tasks/calendar`;
                    }
                  }}>Join</Button>
                </div>
              )}) : (
                <p className="text-xs text-muted-foreground">No meetings for today.</p>
              )}
            </CardContent>
          </Card>

          {/* Upcoming Birthdays */}
          <Card className="shadow-card overflow-hidden">
            <CardHeader className="pb-2 bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-b border-amber-500/20">
              <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-500">
                <PartyPopper className="h-4 w-4" /> Upcoming Birthdays
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {birthdays.length > 0 ? (
                birthdays.map(b => (
                  <div key={b.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7 border border-amber-200">
                        {b.avatar ? <img src={b.avatar.startsWith('http') ? b.avatar : `${MEDIA_BASE}${b.avatar}`} alt={b.name} className="object-cover" /> : <AvatarFallback className="bg-amber-100 text-amber-700 text-[10px]">{b.name.substring(0, 2).toUpperCase()}</AvatarFallback>}
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-foreground">{b.name}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {b.days_until === 0 ? "Today!" : b.days_until === 1 ? "Tomorrow" : `In ${b.days_until} days`}
                        </span>
                      </div>
                    </div>
                    {b.days_until === 0 && <Cake className="h-4 w-4 text-amber-500 animate-pulse" />}
                  </div>
                ))
              ) : (
                <div className="text-xs text-muted-foreground text-center py-2 flex flex-col items-center gap-1">
                  <Cake className="h-5 w-5 text-muted/50" />
                  No upcoming birthdays
                </div>
              )}
            </CardContent>
          </Card>
          </div>
        )}
      </div>

      <ErrorBoundary><TaskCreateDialog open={showCreate} onOpenChange={setShowCreate} editTask={editTask} /></ErrorBoundary>
      <TaskWorkspacePanel />

      <Dialog open={meetingsOpen} onOpenChange={setMeetingsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Video className="h-4 w-4 text-primary" /> Meetings Today
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2 max-h-80 overflow-y-auto">
            {meetings.length > 0 ? (
              meetings.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20 text-xs">
                  <span className="font-medium">{m.title}</span>
                  <span className="text-muted-foreground">{m.time}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6">No meetings for today.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={birthdaysOpen} onOpenChange={setBirthdaysOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-amber-600">
              <PartyPopper className="h-4 w-4" /> Upcoming Birthdays
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2 max-h-80 overflow-y-auto">
            {birthdays.length > 0 ? (
              birthdays.map((b) => (
                <div key={b.id} className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20 text-xs">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-muted-foreground">{b.date || "Upcoming"}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6">No upcoming birthdays.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
