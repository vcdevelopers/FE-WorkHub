import React, { useEffect, useMemo, useState } from "react";
import { API_BASE } from "@/config";
import { useParams, useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  ArrowLeft,
  LayoutDashboard,
  CheckSquare,
  Calculator,
  FolderOpen,
  Users,
  FileText,
  Calendar,
  Clock,
  Flag,
  Loader2,
  Activity,
  Wrench,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ProjectTasksTab } from "@/components/projects/ProjectTasksTab";
import { ProjectBudgetTab } from "@/components/projects/ProjectBudgetTab";
import { ProjectFilesTab } from "@/components/projects/ProjectFilesTab";
import { TaskDetailsModal } from "@/components/tasks/TaskDetailsModal";
import { apiClient } from "@/api/client";
import { getProjectBudgetSummary } from "@/api/projects";

const fmtPoints = (val: number | null | undefined) =>
  val === null || val === undefined
    ? "Not Set"
    : `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(val)} pts`;

const fmtMoney = (val: number | null | undefined, currency = "INR") =>
  val === null || val === undefined
    ? "Not Set"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      }).format(val);

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const projectId = id ? parseInt(id, 10) : 0;

  const [project, setProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [budget, setBudget] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [pointsModalOpen, setPointsModalOpen] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [projData, budgetData] = await Promise.all([
          apiClient(`/projects/${projectId}/`),
          getProjectBudgetSummary(projectId).catch(() => null),
        ]);
        if (!active) return;
        setProject(projData);
        const taskList = Array.isArray(projData?.imported_tasks)
          ? projData.imported_tasks
          : Array.isArray(projData?.tasks_list)
            ? projData.tasks_list
            : Array.isArray(projData?.tasks)
              ? projData.tasks
              : Array.isArray(projData?.api_tasks)
                ? projData.api_tasks
                : [];
        setTasks(taskList);
        setBudget(budgetData);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [projectId]);

  const progress = useMemo(() => {
    if (typeof project?.progress === "number" && tasks.length === 0) return project.progress;
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => ["done", "completed"].includes((t.status || "").toLowerCase())).length;
    return Math.round((done / tasks.length) * 100);
  }, [project, tasks]);

  const countdownDays = useMemo(() => {
    const due = project?.due_date || project?.dueDate;
    if (!due) return null;
    return Math.ceil((new Date(due).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }, [project?.due_date, project?.dueDate]);

  const upcomingDeadlines = useMemo(() => {
    return [...tasks]
      .filter((t) => !["done", "completed", "cancelled", "closed"].includes((t.status || "").toLowerCase()))
      .sort((a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999"))
      .slice(0, 5);
  }, [tasks]);

  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; time: string; icon: "task" | "tool" }> = [];
    tasks.slice(0, 4).forEach((t) => {
      items.push({
        id: `t-${t.id}`,
        title: t.title,
        subtitle: `Status: ${(t.status || "pending").replace(/_/g, " ")}`,
        time: t.due_date || "Updated recently",
        icon: "task",
      });
    });
    (budget?.requirements || []).slice(0, 3).forEach((r: any) => {
      items.push({
        id: `r-${r.id}`,
        title: r.title,
        subtitle: `Tool request • ${r.status}`,
        time: fmtMoney(r.amount, budget?.currency),
        icon: "tool",
      });
    });
    return items.slice(0, 6);
  }, [tasks, budget]);

  if (!id) return null;

  const progressRing = [
    { name: "Completed", value: progress, color: "#6366f1" },
    { name: "Remaining", value: Math.max(0, 100 - progress), color: "#e2e8f0" },
  ];

  const currency = budget?.currency || project?.currency || "INR";
  const briefFields = Array.isArray(project?.custom_fields_config) ? project.custom_fields_config : [];
  const briefData = project?.brief_data && typeof project.brief_data === "object" ? project.brief_data : {};
  const importedTemplates = Array.isArray(project?.workflow_config?.templates)
    ? project.workflow_config.templates
    : [];

  return (
    <div className="space-y-4 px-4 pt-2 pb-6 md:px-6 max-w-[1440px] mx-auto animate-in fade-in duration-300">
      {/* Compact Header (No bulky card box) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg shrink-0 hover:bg-muted transition-colors"
            onClick={() => navigate("/tasks/projects")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold tracking-tight truncate text-foreground">
                {project?.name || "Project Details"}
              </h1>
              {project?.project_code && (
                <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 h-5">
                  {project.project_code}
                </Badge>
              )}
              {project?.status && (
                <Badge className="capitalize text-[10px] px-2 py-0 h-5 bg-primary/10 text-primary hover:bg-primary/15 border-0 gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                  {project.status}
                </Badge>
              )}
              {project?.company_account_name && (
                <Badge variant="secondary" className="text-[10px] px-2 py-0 h-5 bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                  {project.company_account_name}
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5 ml-1"
                onClick={() => navigate(`/collaboration/moms/create?project=${projectId}`)}
              >
                <FileText className="h-3.5 w-3.5 text-primary" />
                MOM
              </Button>
            </div>
          </div>
        </div>

        {/* Team Avatar Stack */}
        {budget?.resource_breakdown?.length > 0 && (
          <div className="flex items-center -space-x-2 shrink-0">
            {budget.resource_breakdown.slice(0, 5).map((r: any) => (
              <Avatar
                key={r.user_id}
                className="h-8 w-8 border-2 border-background ring-1 ring-border hover:scale-110 hover:z-20 transition-transform cursor-pointer"
                title={r.name}
              >
                {r.avatar_url && <AvatarImage src={r.avatar_url} alt={r.name} className="object-cover" />}
                <AvatarFallback className="text-[10px] font-semibold bg-primary/10 text-primary">
                  {r.initials || getInitials(r.name)}
                </AvatarFallback>
              </Avatar>
            ))}
            {budget.resource_breakdown.length > 5 && (
              <div className="h-8 w-8 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[10px] font-semibold">
                +{budget.resource_breakdown.length - 5}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto h-auto p-1 rounded-xl bg-muted/60 border border-border/60">
          <TabsTrigger value="overview" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <LayoutDashboard className="h-3.5 w-3.5" /> Overview
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <CheckSquare className="h-3.5 w-3.5" /> Tasks
            <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">{tasks.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="budget" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <Calculator className="h-3.5 w-3.5" /> Points & Tools
          </TabsTrigger>
          <TabsTrigger value="files" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <FolderOpen className="h-3.5 w-3.5" /> Files
          </TabsTrigger>
          <TabsTrigger value="team" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <Users className="h-3.5 w-3.5" /> Team
          </TabsTrigger>
          <TabsTrigger value="summary" className="gap-1.5 text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
            <FileText className="h-3.5 w-3.5" /> Summary
          </TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
          {loading ? (
            <div className="py-16 flex items-center justify-center text-muted-foreground gap-2 text-sm">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading project overview...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Main Column */}
              <div className="lg:col-span-8 space-y-6">
                {/* Project Summary Card */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Project Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {project?.description || "No project description provided yet."}
                    </p>
                    <div className="divide-y rounded-xl border bg-muted/15">
                      <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-4 w-4 text-primary" /> Start Date
                        </span>
                        <span className="font-medium">{project?.start_date || "Not set"}</span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-4 w-4 text-primary" /> Target Due Date
                        </span>
                        <span className="font-medium">{project?.due_date || project?.dueDate || "Not set"}</span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4 text-primary" /> Estimated Effort
                        </span>
                        <span className="font-medium">
                          {budget?.resource_breakdown?.reduce((acc: number, r: any) => acc + (r.total_days || 0), 0) || 0} Days
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Calculator className="h-4 w-4 text-primary" /> Calculated Cost
                        </span>
                        <span className="font-bold text-primary">
                          {fmtMoney(budget?.calculated_budget ?? 0, currency)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Live Budget Snapshot */}
                <Card className="shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <div>
                      <CardTitle className="text-base">Dynamic Budget Snapshot</CardTitle>
                      <CardDescription className="text-xs">
                        Auto-computed from Resource CTC hours and approved tool requests.
                      </CardDescription>
                    </div>
                    {project?.company_account_name && (
                <Badge variant="secondary" className="text-[10px] px-2 py-0 h-5 bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                  {project.company_account_name}
                </Badge>
              )}
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setPointsModalOpen(true)}>
                      View Details
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl border p-3.5 bg-primary/5 border-primary/20">
                        <p className="text-[11px] text-muted-foreground">Calculated Points</p>
                        <p className="text-lg font-bold text-primary mt-1">
                          {fmtPoints(budget?.calculated_budget ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3.5">
                        <p className="text-[11px] text-muted-foreground">Resource Points</p>
                        <p className="text-lg font-bold mt-1">
                          {fmtPoints(budget?.resource_cost ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3.5">
                        <p className="text-[11px] text-muted-foreground">Approved Tools</p>
                        <p className="text-lg font-bold text-emerald-600 mt-1">
                          {fmtPoints(budget?.approved_requirements_cost ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3.5">
                        <p className="text-[11px] text-muted-foreground">Reference Points</p>
                        <p className="text-lg font-bold mt-1">
                          {fmtPoints(budget?.reference_budget)}
                        </p>
                        {budget?.variance !== null && budget?.variance !== undefined && (
                          <p className={`text-[10px] font-medium flex items-center gap-0.5 mt-0.5 ${budget.is_over_reference ? "text-destructive" : "text-emerald-600"}`}>
                            {budget.is_over_reference ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {budget.is_over_reference ? `Over ${fmtPoints(Math.abs(budget.variance))}` : `Under ${fmtPoints(budget.variance)}`}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Upcoming Deadlines */}
                <Card className="shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
                    {project?.company_account_name && (
                <Badge variant="secondary" className="text-[10px] px-2 py-0 h-5 bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                  {project.company_account_name}
                </Badge>
              )}
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setActiveTab("tasks")}>
                      Manage Tasks
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {upcomingDeadlines.length === 0 ? (
                      <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-xl bg-muted/20">
                        No upcoming open tasks. Switch to Tasks to add one.
                      </div>
                    ) : (
                      <div className="overflow-auto max-h-[290px] rounded-lg border">
                        <table className="w-full text-sm">
                          <thead className="sticky top-0 bg-muted/95 backdrop-blur-sm z-10">
                            <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                              <th className="py-2.5 px-3 font-semibold">Assignee</th>
                              <th className="py-2.5 px-3 font-semibold">Task</th>
                              <th className="py-2.5 px-3 font-semibold">Priority</th>
                              <th className="py-2.5 px-3 font-semibold">Deadline</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {upcomingDeadlines.map((t: any) => {
                              const name = t.assignee_detail?.name || "Unassigned";
                              return (
                                <tr
                                  key={t.id}
                                  onClick={() => setSelectedTaskId(t.id)}
                                  className="hover:bg-muted/50 cursor-pointer transition-colors"
                                >
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2">
                                      <Avatar className="h-7 w-7 border">
                                        <AvatarFallback className="text-[10px] font-semibold bg-primary/10 text-primary">
                                          {getInitials(name)}
                                        </AvatarFallback>
                                      </Avatar>
                                      <span className="text-xs font-medium truncate max-w-[110px]">{name}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-xs">{t.title}</td>
                                  <td className="py-2.5 px-3">
                                    <Badge variant="outline" className="text-[10px]">{t.priority || "P3"}</Badge>
                                  </td>
                                  <td className="py-2.5 px-3 text-xs text-muted-foreground whitespace-nowrap">
                                    {t.due_date || "—"}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <Badge variant="secondary" className="text-[10px] capitalize whitespace-nowrap">
                                      {(t.status || "pending").replace(/_/g, " ")}
                                    </Badge>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Sidebar Column */}
              <div className="lg:col-span-4 space-y-6">
                {/* Launch / Target Date Gradient Banner */}
                <Card className="overflow-hidden border-0 shadow-md gradient-primary text-primary-foreground">
                  <CardContent className="p-5 flex items-start justify-between">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium opacity-85">Target Launch Date</p>
                      <p className="text-3xl font-bold tracking-tight">
                        {countdownDays === null
                          ? "Not Set"
                          : countdownDays > 0
                            ? `${countdownDays} Days`
                            : countdownDays === 0
                              ? "Due Today"
                              : `${Math.abs(countdownDays)}d Overdue`}
                      </p>
                      <p className="text-[11px] opacity-85 pt-1">
                        {project?.start_date || "—"} → {project?.due_date || "—"}
                      </p>
                      {project?.delay_date && (
                        <p className="text-[11px] opacity-90 font-medium">
                          Delay Date: {project.delay_date}
                        </p>
                      )}
                    </div>
                    <div className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                      <Flag className="h-5 w-5" />
                    </div>
                  </CardContent>
                </Card>

                {/* Overall Progress Donut Ring */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-base">Overall Progress</CardTitle>
                    <CardDescription className="text-xs">{tasks.length} total tasks</CardDescription>
                  </CardHeader>
                  <CardContent className="h-[220px] relative flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={progressRing}
                          dataKey="value"
                          innerRadius={64}
                          outerRadius={84}
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                        >
                          {progressRing.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: any) => `${v}%`} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-bold text-foreground">{progress}%</span>
                      <span className="text-[11px] text-muted-foreground">Complete</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Activity */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" /> Recent Activity
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {recentActivity.length === 0 ? (
                      <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                        No recent activity yet.
                      </div>
                    ) : (
                      <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
                        {recentActivity.map((item) => (
                          <div key={item.id} className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${item.icon === "tool" ? "bg-emerald-500/10 text-emerald-600" : "bg-primary/10 text-primary"}`}>
                                {item.icon === "tool" ? <Wrench className="h-3.5 w-3.5" /> : <CheckSquare className="h-3.5 w-3.5" />}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{item.title}</p>
                                <p className="text-[11px] text-muted-foreground capitalize">{item.subtitle}</p>
                              </div>
                            </div>
                            <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
                              {item.time}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* TASKS TAB */}
        <TabsContent value="tasks" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <ProjectTasksTab
            projectId={projectId}
            tasks={tasks}
            currency={currency}
            onBack={() => navigate("/tasks/projects")}
          />
        </TabsContent>

        {/* BUDGET & TOOLS TAB */}
        <TabsContent value="budget" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <ProjectBudgetTab
            projectId={projectId}
            tasks={tasks}
            onBudgetUpdated={(b) => setBudget(b)}
          />
        </TabsContent>

        {/* FILES TAB */}
        <TabsContent value="files" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <ProjectFilesTab projectId={projectId} />
        </TabsContent>

        {/* TEAM TAB */}
        <TabsContent value="team" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Assigned Team & Points Allocation</CardTitle>
              <CardDescription>
                Live resource workload derived from assigned tasks and dynamic hourly points.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!budget?.resource_breakdown?.length ? (
                <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                  No team members assigned to project tasks yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {budget.resource_breakdown.map((r: any, idx: number) => (
                    <div
                      key={r.user_id}
                      style={{ animationDelay: `${Math.min(idx * 50, 250)}ms` }}
                      className="rounded-xl border p-4 flex items-center gap-3 hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/30 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2"
                    >
                      <Avatar className="h-10 w-10 border">
                        {(r.photo_url || r.avatar_url) && (
                          <AvatarImage
                            src={(r.photo_url || r.avatar_url).startsWith("http") ? (r.photo_url || r.avatar_url) : `${API_BASE.replace(/\/api\/?$/, "")}${(r.photo_url || r.avatar_url).startsWith("/") ? "" : "/"}${r.photo_url || r.avatar_url}`}
                            alt={r.name}
                            className="object-cover"
                          />
                        )}
                        <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                          {r.initials || getInitials(r.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate">{r.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.task_count} tasks • {r.total_days}d ({r.total_hours}h)
                        </div>
                      </div>
                      <div className="text-sm font-bold text-primary shrink-0">
                        {fmtPoints(r.cost)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SUMMARY TAB (Enhanced 2-Column Dynamic Cards Layout) */}
        <TabsContent value="summary" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Main Column: Dynamic Brief Cards */}
            <div className="lg:col-span-8 space-y-5">
              {(briefFields.length > 0
                ? briefFields
                : [
                    { key: "project_description", label: "Project Description" },
                    { key: "target_audience", label: "Target Audience" },
                    { key: "competition", label: "Competition" },
                  ]
              ).map((field: any) => {
                const value =
                  field.key === "project_description"
                    ? briefData[field.key] || project?.description
                    : briefData[field.key];
                return (
                  <Card
                    key={field.key}
                    className="shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/30 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2"
                  >
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base font-semibold text-foreground">
                        {field.label || field.key}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {value || `No ${String(field.label || field.key).toLowerCase()} configured yet.`}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Right Sidebar Column */}
            <div className="lg:col-span-4 space-y-5">
              {/* Project Owner */}
              <Card className="shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Owner</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center gap-3">
                  <Avatar className="h-11 w-11 border">
                    <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                      {getInitials(project?.created_by_name || "Owner")}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-semibold">{project?.created_by_name || "Project Owner"}</p>
                    <p className="text-xs text-muted-foreground">Project Lead</p>
                  </div>
                </CardContent>
              </Card>

              {/* Team Stack */}
              <Card className="shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Team</CardTitle>
                </CardHeader>
                <CardContent>
                  {budget?.resource_breakdown?.length ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {budget.resource_breakdown.map((r: any) => (
                        <Avatar key={r.user_id} className="h-9 w-9 border ring-1 ring-border" title={r.name}>
                          {(r.photo_url || r.avatar_url) && (
                          <AvatarImage
                            src={(r.photo_url || r.avatar_url).startsWith("http") ? (r.photo_url || r.avatar_url) : `${API_BASE.replace(/\/api\/?$/, "")}${(r.photo_url || r.avatar_url).startsWith("/") ? "" : "/"}${r.photo_url || r.avatar_url}`}
                            alt={r.name}
                            className="object-cover"
                          />
                        )}
                          <AvatarFallback className="text-[10px] font-bold bg-primary/10 text-primary">
                            {r.initials || getInitials(r.name)}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No team members assigned yet.</p>
                  )}
                </CardContent>
              </Card>

              {/* Key Dates & Cost */}
              <Card className="shadow-sm">
                <CardContent className="p-0 divide-y">
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" /> Start Date
                    </span>
                    <span className="font-medium">{project?.start_date || "Not set"}</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" /> End Date
                    </span>
                    <span className="font-medium">{project?.due_date || "Not set"}</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4 text-primary" /> Estimate Time
                    </span>
                    <span className="font-medium">
                      {budget?.resource_breakdown?.reduce((acc: number, r: any) => acc + (r.total_days || 0), 0) || 0} Days
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Calculator className="h-4 w-4 text-primary" /> Cost
                    </span>
                    <span className="font-bold text-primary">
                      {fmtMoney(budget?.calculated_budget ?? 0, currency)}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Progress Card */}
              <Card className="shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Progress</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-center text-sm font-bold text-primary">{progress}%</p>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full gradient-primary transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
      {selectedTaskId !== null && (
        <TaskDetailsModal
          taskId={selectedTaskId}
          open={selectedTaskId !== null}
          onOpenChange={(open) => {
            if (!open) setSelectedTaskId(null);
          }}
          projectTasks={tasks}
        />
      )}

      <Dialog open={pointsModalOpen} onOpenChange={setPointsModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resource Points Breakdown</DialogTitle>
            <DialogDescription>
              Detailed visualization of points used across project resources.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {(budget?.resource_breakdown || []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No resource points recorded yet.
              </p>
            ) : (
              <>
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border p-3 bg-primary/5 border-primary/20">
                    <p className="text-[11px] text-muted-foreground">Total Points</p>
                    <p className="text-base font-bold text-primary mt-0.5">
                      {fmtPoints(budget?.calculated_budget ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[11px] text-muted-foreground">Resource Points</p>
                    <p className="text-base font-bold mt-0.5">
                      {fmtPoints(budget?.resource_cost ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[11px] text-muted-foreground">Approved Tools</p>
                    <p className="text-base font-bold text-emerald-600 mt-0.5">
                      {fmtPoints(budget?.approved_requirements_cost ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[11px] text-muted-foreground">Resources</p>
                    <p className="text-base font-bold mt-0.5">
                      {budget.resource_breakdown.length}
                    </p>
                  </div>
                </div>

                {/* Explanation Note */}
                <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg border">
                  Points are auto-computed from each resource&apos;s allocated task hours (including any overdue delay hours on incomplete tasks) multiplied by their hourly rate, plus approved tool requests.
                </p>

                {/* Chart */}
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={budget.resource_breakdown} margin={{ top: 10, right: 16, left: 8, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: any) => [`${Number(v).toLocaleString("en-IN")} pts`, "Points Used"]} />
                      <Bar dataKey="cost" fill="#6366f1" maxBarSize={56} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Detailed Breakdown Table */}
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2.5 px-3 text-left">Resource</th>
                        <th className="py-2.5 px-3 text-right">Tasks</th>
                        <th className="py-2.5 px-3 text-right">Hours</th>
                        <th className="py-2.5 px-3 text-right">Rate / Hr</th>
                        <th className="py-2.5 px-3 text-right">Points Used</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {budget.resource_breakdown.map((r: any) => {
                        const hrs = r.total_hours ?? r.hours ?? r.estimated_hours ?? 0;
                        const rate = r.hourly_rate ?? (hrs > 0 ? Math.round((r.cost ?? 0) / hrs) : 0);
                        return (
                          <tr key={r.user_id} className="hover:bg-muted/30">
                            <td className="py-2.5 px-3 font-medium">{r.name}</td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">{r.task_count ?? "—"}</td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">{hrs}h</td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">{rate} pts/h</td>
                            <td className="py-2.5 px-3 text-right font-semibold text-primary">
                              {fmtPoints(r.cost ?? 0)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
