import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { API_BASE } from "@/config";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart3,
  Kanban,
  Search,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Eye,
  Ban,
  ListTodo,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  Legend,
} from "recharts";
import { TaskDetailsModal } from "@/components/tasks/TaskDetailsModal";
import ProjectBoard from "@/components/tasks/ProjectBoard";
import { PagedPagination } from "@/components/ui/PagedPagination";

interface ProjectTaskItem {
  id: number;
  title: string;
  status?: string;
  priority?: string;
  due_date?: string | null;
  estimated_days?: number | string;
  estimated_effort?: number;
  effort_unit?: string;
  resource_cost?: number | string;
  qc_status?: string;
  assignee_detail?: { name?: string; initials?: string } | null;
  assigned_to?: any;
  created_at?: string;
  completion_date?: string | null;
}

interface ProjectTasksTabProps {
  projectId: number;
  tasks: ProjectTaskItem[];
  currency?: string;
  onBack: () => void;
}

const formatMoney = (val: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 0,
  }).format(val || 0);

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const STATUS_BADGE: Record<string, string> = {
  completed: "bg-emerald-500/12 text-emerald-700 border-emerald-500/20",
  done: "bg-emerald-500/12 text-emerald-700 border-emerald-500/20",
  in_progress: "bg-blue-500/12 text-blue-700 border-blue-500/20",
  "in-progress": "bg-blue-500/12 text-blue-700 border-blue-500/20",
  review: "bg-violet-500/12 text-violet-700 border-violet-500/20",
  delayed: "bg-amber-500/12 text-amber-700 border-amber-500/20",
  on_hold: "bg-amber-500/12 text-amber-700 border-amber-500/20",
  closed: "bg-rose-500/12 text-rose-700 border-rose-500/20",
  cancelled: "bg-rose-500/12 text-rose-700 border-rose-500/20",
  pending: "bg-slate-500/12 text-slate-700 border-slate-500/20",
  open: "bg-indigo-500/12 text-indigo-700 border-indigo-500/20",
  planning: "bg-slate-500/12 text-slate-700 border-slate-500/20",
};

const PRIORITY_BADGE: Record<string, string> = {
  P1: "bg-rose-500/12 text-rose-700 border-rose-500/20",
  P2: "bg-amber-500/12 text-amber-700 border-amber-500/20",
  P3: "bg-blue-500/12 text-blue-700 border-blue-500/20",
  P4: "bg-slate-500/12 text-slate-600 border-slate-500/20",
};

export function ProjectTasksTab({ projectId, tasks, currency = "INR", onBack }: ProjectTasksTabProps) {
  const [viewMode, setViewMode] = useState<"dashboard" | "kanban" | "list">("dashboard");
  const [listSearch, setListSearch] = useState("");
  const [listPage, setListPage] = useState(1);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    let inProgress = 0;
    let completed = 0;
    let completedToday = 0;
    let overdue = 0;
    let inReview = 0;
    let returned = 0;
    let cancelled = 0;
    let pending = 0;

    tasks.forEach((t) => {
      const s = (t.status || "pending").toLowerCase();
      const isDone = s === "done" || s === "completed";
      if (isDone) {
        completed++;
        if (t.completion_date && t.completion_date.startsWith(todayStr)) completedToday++;
      } else if (s === "in_progress" || s === "in-progress" || s === "started") {
        inProgress++;
      } else if (s === "review") {
        inReview++;
      } else if (s === "cancelled" || s === "closed") {
        cancelled++;
      } else {
        pending++;
      }

      if (t.qc_status === "returned") returned++;
      if (!isDone && s !== "cancelled" && s !== "closed" && t.due_date && t.due_date < todayStr) {
        overdue++;
      }
    });

    return {
      total: tasks.length,
      inProgress,
      completed,
      completedToday,
      overdue,
      inReview,
      returned,
      cancelled,
      pending,
    };
  }, [tasks]);

  // Task Summary Bar + Line chart (grouped by weekday of due_date or created_at)
  const weeklyData = useMemo(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const counts = days.map((day) => ({ day, Tasks: 0, Completed: 0 }));
    tasks.forEach((t) => {
      const rawDate = t.due_date || t.created_at;
      if (!rawDate) return;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return;
      const idx = (d.getDay() + 6) % 7;
      counts[idx].Tasks += 1;
      const s = (t.status || "").toLowerCase();
      if (s === "done" || s === "completed") counts[idx].Completed += 1;
    });
    return counts;
  }, [tasks]);

  // Completion Donut Data
  const completionData = useMemo(() => {
    const incomplete = Math.max(0, stats.total - stats.completed);
    if (stats.total === 0) return [{ name: "No Tasks", value: 1, color: "#e2e8f0" }];
    return [
      { name: "Completed", value: stats.completed, color: "#6366f1" },
      { name: "Incomplete", value: incomplete, color: "#06b6d4" },
    ];
  }, [stats]);

  // Priority Breakdown Radial Data
  const priorityData = useMemo(() => {
    const buckets: Record<string, { name: string; count: number; fill: string }> = {
      P1: { name: "P1 Critical", count: 0, fill: "#f43f5e" },
      P2: { name: "P2 High", count: 0, fill: "#f59e0b" },
      P3: { name: "P3 Medium", count: 0, fill: "#6366f1" },
      P4: { name: "P4 Low", count: 0, fill: "#10b981" },
    };
    tasks.forEach((t) => {
      const p = (t.priority || "P3").toUpperCase();
      if (buckets[p]) buckets[p].count += 1;
      else buckets.P3.count += 1;
    });
    return Object.values(buckets).filter((b) => b.count > 0);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== "all" && (t.status || "pending").toLowerCase() !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const assigneeName = t.assignee_detail?.name || "";
        return (
          t.title.toLowerCase().includes(q) ||
          assigneeName.toLowerCase().includes(q) ||
          (t.priority || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / itemsPerPage));
  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTasks.slice(start, start + itemsPerPage);
  }, [filteredTasks, currentPage]);

  const kpiCards = [
    { key: "all", label: "Total Tasks", sub: "All tasks in project", value: stats.total, color: "text-foreground", border: "border-t-primary", icon: ListTodo, iconColor: "text-primary bg-primary/10" },
    { key: "in_progress", label: "In Progress", sub: "Currently active", value: stats.inProgress, color: "text-blue-600", border: "border-t-blue-500", icon: Clock, iconColor: "text-blue-600 bg-blue-500/10" },
    { key: "completed", label: "Completed", sub: `${stats.completedToday} completed today`, value: stats.completed, color: "text-emerald-600", border: "border-t-emerald-500", icon: CheckCircle2, iconColor: "text-emerald-600 bg-emerald-500/10" },
    { key: "overdue", label: "Overdue", sub: "Past due date", value: stats.overdue, color: "text-amber-600", border: "border-t-amber-500", icon: AlertTriangle, iconColor: "text-amber-600 bg-amber-500/10" },
    { key: "in_review", label: "In Review", sub: "Pending QC / review", value: stats.inReview, color: "text-violet-600", border: "border-t-violet-500", icon: Eye, iconColor: "text-violet-600 bg-violet-500/10" },
    { key: "returned", label: "Returned / Re-Open", sub: "Needs revision", value: stats.returned, color: "text-slate-800", border: "border-t-slate-500", icon: RotateCcw, iconColor: "text-slate-700 bg-slate-500/10" },
    { key: "cancelled", label: "Closed / Cancelled", sub: "No longer active", value: stats.cancelled, color: "text-rose-600", border: "border-t-rose-500", icon: Ban, iconColor: "text-rose-600 bg-rose-500/10" },
  ];

  return (
    <div className="space-y-6">
      {/* View Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Task Analytics & Execution</h2>
          <p className="text-xs text-muted-foreground">
            Monitor progress, deadlines, completion trends, and switch to Kanban / List anytime.
          </p>
        </div>
        <div className="inline-flex items-center rounded-xl border bg-muted/50 p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("dashboard")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === "dashboard"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
              }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Dashboard
          </button>
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === "kanban"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
              }`}
          >
            <Kanban className="h-3.5 w-3.5" /> Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === "list"
                ? "bg-background text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground"
              }`}
          >
            List
          </button>
        </div>
      </div>

      {viewMode === "list" ? (
        <div className="w-full space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <input
              type="text"
              value={listSearch}
              onChange={(e) => {
                setListSearch(e.target.value);
                setListPage(1);
              }}
              placeholder="Search tasks by title or #ID..."
              className="h-9 w-full sm:max-w-sm rounded-lg border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          {(() => {
            const q = listSearch.trim().toLowerCase();
            const matched = q
              ? filteredTasks.filter(
                  (t: any) =>
                    (t.title || "").toLowerCase().includes(q) ||
                    String(t.id).includes(q)
                )
              : filteredTasks;
            const totalListPages = Math.max(1, Math.ceil(matched.length / 10));
            const safePage = Math.min(listPage, totalListPages);
            const paginated = matched.slice((safePage - 1) * 10, safePage * 10);

            if (matched.length === 0) {
              return (
                <div className="text-center p-10 bg-card rounded-xl border border-dashed text-sm text-muted-foreground">
                  No tasks found.
                </div>
              );
            }

            return (
              <>
                <div className="space-y-2">
                  {paginated.map((t: any) => {
                    let statusColor: string | undefined;
                    try {
                      const prefs = JSON.parse(localStorage.getItem("workhub_status_preferences") || "[]");
                      const st = (t.status || "pending").toLowerCase();
                      const match = prefs.find((p: any) =>
                        p.key === st ||
                        (st === "pending" && p.key === "yet_to_start") ||
                        (st === "done" && p.key === "completed")
                      );
                      if (match?.color) statusColor = match.color;
                    } catch {
                      // ignore
                    }
                    return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      style={statusColor ? { borderLeft: `4px solid ${statusColor}` } : undefined}
                      className="w-full flex items-center justify-between gap-4 p-3.5 rounded-xl border bg-card hover:bg-muted/40 hover:border-primary/40 cursor-pointer transition-all shadow-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-xs font-mono text-muted-foreground shrink-0">#{t.id}</span>
                        <span className="text-sm font-medium truncate">{t.title}</span>
                        {t.priority && (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {t.priority}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {t.due_date && (
                          <span className="text-xs text-muted-foreground">{t.due_date}</span>
                        )}
                        <Badge
                          variant="secondary"
                          className="text-[10px] capitalize"
                          style={statusColor ? { backgroundColor: `${statusColor}20`, color: statusColor, borderColor: `${statusColor}40` } : undefined}
                        >
                          {(t.status || "pending").replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </div>
                  );
                  })}
                </div>
                {totalListPages > 1 && (
                  <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                    <span>
                      Showing {(safePage - 1) * 10 + 1}–{Math.min(safePage * 10, matched.length)} of {matched.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={safePage <= 1}
                        onClick={() => setListPage(safePage - 1)}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {safePage} of {totalListPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={safePage >= totalListPages}
                        onClick={() => setListPage(safePage + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      ) : viewMode === "kanban" ? (
        <ProjectBoard projectId={projectId} onBack={onBack} hideHeader />
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {kpiCards.map((k) => {
              const Icon = k.icon;
              return (
                <Card
                  key={k.label}
                  onClick={() => {
                    setStatusFilter(statusFilter === k.key ? "all" : k.key);
                    setCurrentPage(1);
                  }}
                  className={`border-t-2 ${k.border} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
                    statusFilter === k.key ? "ring-2 ring-primary/60 shadow-md" : ""
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground/85">{k.label}</p>
                      <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${k.iconColor}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                    </div>
                    <div className="mt-3 text-center">
                      <p className={`text-3xl font-bold tracking-tight ${k.color}`}>{k.value}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">{k.sub}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Upcoming Tasks by Assignee (Using Actual System Fields) */}
          <Card className="shadow-sm">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
              <div>
                <CardTitle className="text-sm font-semibold">Upcoming Tasks by Assignee</CardTitle>
                <CardDescription className="text-xs">
                  Live project tasks with due dates, effort days, dynamic CTC cost, and QC status.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter tasks..."
                    className="h-8 pl-8 w-44 text-xs"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-36 text-xs">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="review">In Review</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="delayed">Delayed</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setViewMode("kanban")}>
                  Open Board
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {filteredTasks.length === 0 ? (
                <div className="py-12 text-center border border-dashed rounded-xl bg-muted/20">
                  <p className="text-sm font-medium text-foreground">No matching tasks found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Switch to Kanban & List to create tasks or adjust your filters.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3 font-semibold">Task</th>
                        <th className="py-2.5 px-3 font-semibold">Priority</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold">Due Date</th>
                        <th className="py-2.5 px-3 font-semibold">Est. Hours</th>
                        <th className="py-2.5 px-3 font-semibold">CTC Cost</th>
                        <th className="py-2.5 px-3 font-semibold">Assignee</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {paginatedTasks.map((t) => {
                        const s = (t.status || "pending").toLowerCase();
                        const p = (t.priority || "P3").toUpperCase();
                        const assigneeName = t.assignee_detail?.name || "Unassigned";
                        const initials = t.assignee_detail?.initials || getInitials(assigneeName);
                        const daysNum = Number(t.estimated_days || 0);
                        const costNum = Number(t.resource_cost || 0);
                        return (
                          <tr
                            key={t.id}
                            className="group hover:bg-primary/[0.04] transition-all duration-200 cursor-pointer animate-in fade-in slide-in-from-bottom-1"
                            style={{ animationDelay: `${Math.min(10, paginatedTasks.indexOf(t)) * 30}ms` }}
                            onClick={() => setSelectedTaskId(Number(t.id))}
                          >
                            <td className="py-3 px-3">
                              <div className="font-medium text-sm text-foreground">{t.title}</div>
                              {t.qc_status && t.qc_status !== "none" && (
                                <span className="text-[10px] text-violet-600 font-medium capitalize">
                                  QC: {t.qc_status}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant="outline" className={`text-[10px] font-semibold ${PRIORITY_BADGE[p] || PRIORITY_BADGE.P3}`}>
                                {p}
                              </Badge>
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant="outline" className={`text-[10px] capitalize ${STATUS_BADGE[s] || STATUS_BADGE.pending}`}>
                                {s.replace(/_/g, " ")}
                              </Badge>
                            </td>
                            <td className="py-3 px-3 text-xs text-muted-foreground whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {t.due_date || "—"}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs whitespace-nowrap">
                              {Number((t as any).estimated_hours || 0) > 0 ? `${(t as any).estimated_hours}h` : daysNum > 0 ? `${Math.round(daysNum * 8 * 10) / 10}h` : t.estimated_effort ? `${t.estimated_effort} ${t.effort_unit || "h"}` : "—"}
                            </td>
                            <td className="py-3 px-3 text-xs font-semibold text-primary whitespace-nowrap">
                              {costNum > 0 ? formatMoney(costNum, currency) : "—"}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <Avatar className="h-7 w-7 border">
                                  {(t.assignee_detail as any)?.photo_url && (
                                    <AvatarImage
                                      src={(t.assignee_detail as any).photo_url.startsWith("http") ? (t.assignee_detail as any).photo_url : `${API_BASE.replace(/\/api\/?$/, "")}${(t.assignee_detail as any).photo_url.startsWith("/") ? "" : "/"}${(t.assignee_detail as any).photo_url}`}
                                      alt={assigneeName}
                                      className="object-cover"
                                    />
                                  )}
                                  <AvatarFallback className="text-[10px] font-semibold bg-primary/10 text-primary">
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-xs font-medium truncate max-w-[130px]">{assigneeName}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {filteredTasks.length > itemsPerPage && (
                <div className="mt-4 flex justify-center">
                  <PagedPagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    itemsPerPage={itemsPerPage}
                  />
                </div>
              )}
            </CardContent>
          </Card>
          {/* 3 Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Task Summary Bar + Line */}
            <Card className="lg:col-span-5 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Task Summary</CardTitle>
                <CardDescription className="text-xs">Weekly task volume & completion trend</CardDescription>
              </CardHeader>
              <CardContent className="h-[250px] pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/60" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip />
                    <Bar dataKey="Tasks" fill="#a78bfa" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Line type="monotone" dataKey="Completed" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3.5, fill: "#4f46e5" }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Task Completion Status Donut */}
            <Card className="lg:col-span-3 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Task Completion Status</CardTitle>
                <CardDescription className="text-xs">Completed vs remaining</CardDescription>
              </CardHeader>
              <CardContent className="h-[250px] flex flex-col items-center justify-center relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={completionData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={80}
                      paddingAngle={stats.total > 0 ? 3 : 0}
                    >
                      {completionData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute top-[44%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                  <p className="text-xl font-bold text-foreground">
                    {stats.total > 0 ? `${Math.round((stats.completed / stats.total) * 100)}%` : "0%"}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Done</p>
                </div>
              </CardContent>
            </Card>

            {/* Priority Breakdown Radial Chart */}
            <Card className="lg:col-span-4 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Task Priority Breakdown</CardTitle>
                <CardDescription className="text-xs">Distribution by priority level</CardDescription>
              </CardHeader>
              <CardContent className="h-[250px] relative">
                {priorityData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    No tasks added yet.
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart
                        cx="50%"
                        cy="46%"
                        innerRadius="34%"
                        outerRadius="92%"
                        barSize={10}
                        data={priorityData}
                      >
                        <RadialBar background dataKey="count" cornerRadius={6} />
                        <Tooltip />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                      </RadialBarChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                      <p className="text-[10px] text-muted-foreground">Total</p>
                      <p className="text-lg font-bold leading-none mt-0.5">{stats.total}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

        </>
      )}

      {selectedTaskId !== null && (
        <TaskDetailsModal
          taskId={selectedTaskId}
          open={selectedTaskId !== null}
          onOpenChange={(open) => !open && setSelectedTaskId(null)}
          projectTasks={tasks}
        />
      )}
    </div>
  );
}
