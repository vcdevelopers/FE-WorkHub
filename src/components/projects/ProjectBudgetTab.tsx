import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calculator,
  Users,
  Wrench,
  Target,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Loader2,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  getProjectBudgetSummary,
  createTaskRequirement,
  reviewTaskRequirement,
} from "@/api/projects";
import { toast } from "sonner";

interface BudgetSummary {
  currency: string;
  calculated_budget: number;
  resource_cost: number;
  approved_requirements_cost: number;
  pending_requirements_cost: number;
  rejected_requirements_cost: number;
  reference_budget: number | null;
  variance: number | null;
  is_over_reference: boolean;
  resource_breakdown: Array<{
    user_id: number;
    name: string;
    initials?: string;
    avatar_url?: string | null;
    monthly_salary: number;
    working_days_per_month: number;
    hourly_rate: number;
    total_days: number;
    total_hours: number;
    cost: number;
    task_count: number;
  }>;
  requirements: Array<{
    id: number;
    task_id: number;
    task_title: string;
    requirement_type: string;
    title: string;
    description: string;
    amount: number;
    status: "pending" | "approved" | "rejected";
    requested_by: string | null;
    reviewed_by: string | null;
    reviewed_at: string | null;
    rejection_reason: string;
    created_at: string | null;
  }>;
}

interface ProjectBudgetTabProps {
  projectId: number;
  tasks: Array<{ id: number; title: string }>;
  onBudgetUpdated?: (summary: BudgetSummary) => void;
}

const formatMoney = (value: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const REQUIREMENT_TYPES = [
  "Paid Tool / Subscription",
  "Software License",
  "Stock Assets / Media",
  "API / Cloud Credits",
  "External Vendor / Service",
  "Hardware / Equipment",
  "Training / Course",
  "Other",
];

export function ProjectBudgetTab({ projectId, tasks, onBudgetUpdated }: ProjectBudgetTabProps) {
  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const { accessRoutes, role } = useAuth();
  const canApproveToolRequests =
    (role || "").toLowerCase() === "site_admin" ||
    (accessRoutes || []).some((r: any) => {
      const name = (r.site_name || r.module_name || "").toLowerCase();
      return (
        (name.includes("approve") || name.includes("manage users") || name.includes("users")) &&
        (r.permissions?.edit || r.permissions?.create || r.permissions?.view)
      );
    });
  const [loading, setLoading] = useState(true);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [form, setForm] = useState({
    task_id: "",
    requirement_type: "Paid Tool / Subscription",
    custom_type: "",
    title: "",
    description: "",
    amount: "",
  });

  const loadSummary = async () => {
    setLoading(true);
    try {
      const data = await getProjectBudgetSummary(projectId);
      setSummary(data);
      onBudgetUpdated?.(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load budget estimate.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, [projectId]);

  const handleCreateRequest = async () => {
    if (!form.task_id || !form.title.trim() || !form.amount) {
      toast.error("Please select a task, enter a title, and specify an amount.");
      return;
    }
    setSubmitting(true);
    try {
      const resolvedType =
        form.requirement_type === "Other"
          ? form.custom_type.trim() || "Other"
          : form.requirement_type;
      await createTaskRequirement(form.task_id, {
        requirement_type: resolvedType,
        title: form.title.trim(),
        description: form.description.trim(),
        amount: Number(form.amount),
      });
      toast.success("Requirement request submitted for approval.");
      setShowRequestModal(false);
      setForm({
        task_id: "",
        requirement_type: "Paid Tool / Subscription",
        custom_type: "",
        title: "",
        description: "",
        amount: "",
      });
      await loadSummary();
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit requirement request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (reqId: number, decision: "approve" | "reject", reason?: string) => {
    setReviewingId(reqId);
    try {
      const res = await reviewTaskRequirement(reqId, decision, reason);
      toast.success(
        decision === "approve"
          ? "Requirement approved and added to the calculated budget."
          : "Requirement rejected (excluded from budget)."
      );
      if (res?.budget_summary) {
        setSummary(res.budget_summary);
        onBudgetUpdated?.(res.budget_summary);
      } else {
        await loadSummary();
      }
      setRejectTargetId(null);
      setRejectReason("");
    } catch (err: any) {
      toast.error(err?.message || "You do not have permission to review this request.");
    } finally {
      setReviewingId(null);
    }
  };

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm">Calculating dynamic project budget...</span>
      </div>
    );
  }

  if (!summary) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Unable to calculate budget estimate for this project.
        </CardContent>
      </Card>
    );
  }

  const chartData = summary.resource_breakdown.map((r) => ({
    name: r.name.split(" ")[0],
    Cost: r.cost,
    Hours: r.total_hours,
  }));

  const barDenom = Math.max(
    summary.reference_budget || 0,
    summary.calculated_budget + summary.pending_requirements_cost,
    1
  );
  const resourcePct = Math.min(100, (summary.resource_cost / barDenom) * 100);
  const toolsPct = Math.min(100 - resourcePct, (summary.approved_requirements_cost / barDenom) * 100);
  const pendingPct = Math.min(100 - resourcePct - toolsPct, (summary.pending_requirements_cost / barDenom) * 100);

  return (
    <div className="space-y-6">
      {/* Segmented Budget Utilization Bar */}
      <Card className="shadow-sm">
        <CardContent className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground">
              {formatMoney(summary.calculated_budget, summary.currency)} Calculated Budget
              {summary.reference_budget ? ` of ${formatMoney(summary.reference_budget, summary.currency)} Reference` : ""}
            </span>
            <span className="text-muted-foreground">
              {summary.variance !== null
                ? summary.is_over_reference
                  ? `Over reference by ${formatMoney(Math.abs(summary.variance), summary.currency)}`
                  : `${formatMoney(summary.variance, summary.currency)} remaining vs reference`
                : `${formatMoney(summary.pending_requirements_cost, summary.currency)} pending approval`}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex">
            <div className="bg-primary h-full transition-all" style={{ width: `${resourcePct}%` }} title="Resource CTC Cost" />
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${toolsPct}%` }} title="Approved Tools" />
            <div className="bg-amber-400/70 h-full transition-all" style={{ width: `${pendingPct}%` }} title="Pending Requests (Excluded)" />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Resource CTC</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Approved Tools</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" /> Pending Approval (Excluded from Budget)</span>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Calculated Budget</p>
              <p className="text-2xl font-bold tracking-tight mt-1 text-primary">
                {formatMoney(summary.calculated_budget, summary.currency)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">

              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Calculator className="h-5 w-5 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Resource CTC Cost</p>
              <p className="text-2xl font-bold tracking-tight mt-1">
                {formatMoney(summary.resource_cost, summary.currency)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">

              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
              <Users className="h-5 w-5 text-foreground/70" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Approved Tools</p>
              <p className="text-2xl font-bold tracking-tight mt-1 text-emerald-600">
                {formatMoney(summary.approved_requirements_cost, summary.currency)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                Pending: {formatMoney(summary.pending_requirements_cost, summary.currency)}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Wrench className="h-5 w-5 text-emerald-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Reference Budget</p>
              <p className="text-2xl font-bold tracking-tight mt-1">
                {summary.reference_budget !== null
                  ? formatMoney(summary.reference_budget, summary.currency)
                  : "Not Set"}
              </p>
              {summary.variance !== null && (
                <p
                  className={`text-[11px] font-medium mt-1 flex items-center gap-1 ${summary.is_over_reference ? "text-destructive" : "text-emerald-600"
                    }`}
                >
                  {summary.is_over_reference ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {summary.is_over_reference
                    ? `Over by ${formatMoney(Math.abs(summary.variance), summary.currency)}`
                    : `Under by ${formatMoney(summary.variance, summary.currency)}`}
                </p>
              )}
            </div>
            <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
              <Target className="h-5 w-5 text-foreground/70" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resource Breakdown Table + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Resource CTC Cost Breakdown</CardTitle>
            <CardDescription>
              Dynamically calculated from employee resource hour
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.resource_breakdown.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                No assigned tasks with effort estimates yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2.5 pr-3 font-medium">Resource</th>
                      <th className="py-2.5 px-3 font-medium">Tasks</th>
                      <th className="py-2.5 px-3 font-medium">Days / Hours</th>
                      <th className="py-2.5 px-3 font-medium">Hourly CTC</th>
                      <th className="py-2.5 pl-3 text-right font-medium">Calculated Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {summary.resource_breakdown.map((r) => (
                      <tr key={r.user_id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8 border">
                              {r.avatar_url && <AvatarImage src={r.avatar_url} alt={r.name} className="object-cover" />}
                              <AvatarFallback className="text-[10px] font-bold bg-primary/10 text-primary">
                                {r.initials || r.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium">{r.name}</div>
                              <div className="text-[11px] text-muted-foreground">
                                Monthly CTC: {formatMoney(r.monthly_salary, summary.currency)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">{r.task_count}</td>
                        <td className="py-3 px-3">
                          <span className="font-medium">{r.total_days}d</span>{" "}
                          <span className="text-muted-foreground text-xs">({r.total_hours}h)</span>
                        </td>
                        <td className="py-3 px-3 text-muted-foreground">
                          {formatMoney(r.hourly_rate, summary.currency)}/hr
                        </td>
                        <td className="py-3 pl-3 text-right font-semibold text-primary">
                          {formatMoney(r.cost, summary.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Cost by Resource</CardTitle>
            <CardDescription>Live allocation comparison</CardDescription>
          </CardHeader>
          <CardContent className="h-[240px]">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No chart data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: any) => formatMoney(Number(val), summary.currency)}
                  />
                  <Bar dataKey="Cost" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Configurable Task Requirement / Tool Requests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Task Requirements & Paid Tool Requests</CardTitle>
            <CardDescription>
              Requests (e.g., ChatGPT Plus, Claude Pro, assets, Training / Course, External Vendor)
            </CardDescription>
          </div>
          <Button
            size="sm"
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-sm"
            onClick={() => setShowRequestModal(true)}
            disabled={tasks.length === 0}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Request Tool / Item
          </Button>
        </CardHeader>
        <CardContent>
          {summary.requirements.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
              No tool or requirement requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2.5 pr-3 font-medium">Requirement</th>
                    <th className="py-2.5 px-3 font-medium">Task</th>
                    <th className="py-2.5 px-3 font-medium">Requested By</th>
                    <th className="py-2.5 px-3 font-medium">Amount</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.requirements.map((req) => (
                    <tr key={req.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-3 pr-3">
                        <div className="font-medium">{req.title}</div>
                        <div className="text-[11px] text-muted-foreground">{req.requirement_type}</div>
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">{req.task_title}</td>
                      <td className="py-3 px-3">{req.requested_by || "—"}</td>
                      <td className="py-3 px-3 font-semibold">
                        {formatMoney(req.amount, summary.currency)}
                      </td>
                      <td className="py-3 px-3">
                        {req.status === "approved" && (
                          <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 border-0">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Approved
                          </Badge>
                        )}
                        {req.status === "pending" && (
                          <Badge variant="secondary" className="bg-amber-500/15 text-amber-700 border-0">
                            <Clock className="h-3 w-3 mr-1" /> Pending
                          </Badge>
                        )}
                        {req.status === "rejected" && (
                          <Badge variant="secondary" className="bg-destructive/15 text-destructive border-0">
                            <XCircle className="h-3 w-3 mr-1" /> Rejected
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {req.status === "pending" && canApproveToolRequests ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-emerald-500/40 text-emerald-700 hover:bg-emerald-50"
                              disabled={reviewingId === req.id}
                              onClick={() => handleReview(req.id, "approve")}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                              disabled={reviewingId === req.id}
                              onClick={() => setRejectTargetId(req.id)}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            {req.reviewed_by ? `By ${req.reviewed_by}` : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Modal */}
      <Dialog open={showRequestModal} onOpenChange={setShowRequestModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Task Requirement / Paid Tool</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Task</Label>
              <Select value={form.task_id} onValueChange={(v) => setForm({ ...form, task_id: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a task" />
                </SelectTrigger>
                <SelectContent>
                  {tasks.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Requirement Type</Label>
              <Select
                value={form.requirement_type}
                onValueChange={(v) => setForm({ ...form, requirement_type: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select requirement type" />
                </SelectTrigger>
                <SelectContent>
                  {REQUIREMENT_TYPES.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.requirement_type === "Other" && (
                <Input
                  value={form.custom_type}
                  onChange={(e) => setForm({ ...form, custom_type: e.target.value })}
                  placeholder="Specify custom requirement type..."
                  className="mt-2"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., ChatGPT Plus / Claude Pro"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Amount ({summary.currency})</Label>
              <Input
                type="number"
                min="0"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="2000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Justification (Optional)</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Why is this required to complete the task?"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRequestModal(false)}>
              Cancel
            </Button>
            <Button
              className="bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-sm"
              onClick={handleCreateRequest}
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog open={rejectTargetId !== null} onOpenChange={() => setRejectTargetId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Requirement Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Reason</Label>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this request is declined..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTargetId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={rejectTargetId === null || reviewingId === rejectTargetId}
              onClick={() => rejectTargetId !== null && handleReview(rejectTargetId, "reject", rejectReason)}
            >
              Confirm Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
