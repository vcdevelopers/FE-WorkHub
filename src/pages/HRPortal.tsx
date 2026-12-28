import React, { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Calendar, Clock, FileText, Download, Plus, Plane, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "@/config";

export default function HRPortal({ defaultTab = "attendance" }: { defaultTab?: string }) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [attendance, setAttendance] = useState<any[]>([]);
  const [regularizations, setRegularizations] = useState<any[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [hrmsEmployee, setHrmsEmployee] = useState<any>(null);

  // Regularization modal
  const [regOpen, setRegOpen] = useState(false);
  const [regMode, setRegMode] = useState<"single" | "range">("single");
  const [regDate, setRegDate] = useState("");
  const [regStartDate, setRegStartDate] = useState("");
  const [regEndDate, setRegEndDate] = useState("");
  const [includeSaturdays, setIncludeSaturdays] = useState(false);
  const [regIn, setRegIn] = useState("09:00:00");
  const [regOut, setRegOut] = useState("18:00:00");
  const [regReason, setRegReason] = useState("");
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Leave modal
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [balanceOpen, setBalanceOpen] = useState(false);
  const [payslipPeriod, setPayslipPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [viewPayslip, setViewPayslip] = useState<any | null>(null);
  const [hrSearch, setHrSearch] = useState("");
  const [hrStatusFilter, setHrStatusFilter] = useState("all");
  const [hrPage, setHrPage] = useState(1);
  const HR_PAGE_SIZE = 10;

  useEffect(() => {
    setHrPage(1);
  }, [activeTab, hrSearch, hrStatusFilter, payslipPeriod]);
  const [leaveType, setLeaveType] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);

  const token = localStorage.getItem("token") || localStorage.getItem("access_token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const loadTab = async (tab: string) => {
    setLoading(true);
    setErrorMsg(null);
    setAttendance([]);
    try {
      if (tab === "attendance") {
        const res = await fetch(`${API_BASE}/hr/hrms/attendance/`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load attendance");
        setAttendance(data.records || []);
      } else if (tab === "regularization") {
        const res = await fetch(`${API_BASE}/hr/hrms/regularization/`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load regularizations");
        setRegularizations(data.requests || []);
      } else if (tab === "leaves") {
        const [res, ltRes] = await Promise.all([
          fetch(`${API_BASE}/hr/hrms/leaves/`, { headers }),
          fetch(`${API_BASE}/hr/hrms/leave-types/`, { headers }),
        ]);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load leaves");
        setLeaveBalances(data.balances || []);
        setLeaves(data.requests || []);
        if (ltRes.ok) setLeaveTypes(await ltRes.json());
      } else if (tab === "payslips") {
        const res = await fetch(`${API_BASE}/hr/hrms/payslips/`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load payslips");
        setPayslips(data.payslips || []);
        if (data.employee) setHrmsEmployee(data.employee);
      }
    } catch (e: any) {
      setErrorMsg(e?.message || "Unable to connect to HRMS.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTab(activeTab);
  }, [activeTab]);

  const submitRegularization = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegSubmitting(true);
    try {
      const dates: string[] = [];
      if (regMode === "single") {
        const dObj = new Date(regDate);
        if (!includeSaturdays && dObj.getDay() === 6) {
          toast.error("Saturdays are skipped. Enable 'Include Saturdays' to regularize a Saturday.");
          setRegSubmitting(false);
          return;
        }
        dates.push(regDate);
      } else {
        const cur = new Date(regStartDate);
        const end = new Date(regEndDate);
        while (cur <= end) {
          const day = cur.getDay();
          if (day !== 0 && (includeSaturdays || day !== 6)) {
            dates.push(cur.toISOString().slice(0, 10));
          }
          cur.setDate(cur.getDate() + 1);
        }
        if (dates.length === 0) {
          toast.error("No working days in the selected range.");
          setRegSubmitting(false);
          return;
        }
      }
      for (const d of dates) {
        const res = await fetch(`${API_BASE}/hr/hrms/regularization/`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            date: d,
            requestedCheckIn: regIn.length === 5 ? `${regIn}:00` : regIn,
            requestedCheckOut: regOut.length === 5 ? `${regOut}:00` : regOut,
            reason: regReason,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to submit regularization");
      }
      toast.success("Regularization request submitted to HRMS!");
      setRegOpen(false);
      setRegReason("");
      loadTab("regularization");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit regularization");
    } finally {
      setRegSubmitting(false);
    }
  };

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/hr/hrms/leaves/`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          leaveType: Number(leaveType),
          startDate: leaveStart,
          endDate: leaveEnd,
          reason: leaveReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit leave");
      toast.success("Leave request submitted to HRMS!");
      setLeaveOpen(false);
      setLeaveReason("");
      loadTab("leaves");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit leave");
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const downloadPayslip = async (slipId: number, period: string) => {
    try {
      const res = await fetch(`${API_BASE}/hr/hrms/payslips/${slipId}/pdf/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to download payslip PDF");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payslip_${period || slipId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e?.message || "Download failed");
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight capitalize">
            {activeTab === "attendance"
              ? "My Attendance"
              : activeTab === "regularization"
                ? "Attendance Regularization"
                : activeTab === "leaves"
                  ? "Leave Requests & Balances"
                  : "Salary Slips"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {activeTab === "attendance"
              ? "Track your daily check-in, check-out, total hours, and overtime."
              : activeTab === "regularization"
                ? "Submit missed-punch or shift corrections directly to HRMS."
                : activeTab === "leaves"
                  ? "View your live leave balances and submit new leave requests."
                  : "View and download your monthly salary slips."}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">

        {/* ATTENDANCE */}
        <TabsContent value="attendance" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="p-[1.5px] rounded-2xl bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 shadow-sm">
          <Card className="border-0 rounded-[14px] overflow-hidden bg-white">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base">My Attendance</CardTitle>
                <CardDescription className="text-xs"></CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={hrSearch}
                  onChange={(e) => setHrSearch(e.target.value)}
                  placeholder="Search date or status..."
                  className="h-8 w-44 text-xs"
                />
                <Select value={hrStatusFilter} onValueChange={setHrStatusFilter}>
                  <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">All Status</SelectItem>
                    <SelectItem value="Present" className="text-xs">Present</SelectItem>
                    <SelectItem value="Absent" className="text-xs">Absent</SelectItem>
                    <SelectItem value="Half Day" className="text-xs">Half Day</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-xs text-muted-foreground py-8 text-center">Loading attendance...</p>
              ) : attendance.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">No attendance records found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Employee</th>
                        <th className="py-2.5 px-3">Shift Info</th>
                        <th className="py-2.5 px-3">Check-in</th>
                        <th className="py-2.5 px-3">Check-out</th>
                        <th className="py-2.5 px-3">Total Hrs</th>
                        <th className="py-2.5 px-3">OT Hrs</th>
                        <th className="py-2.5 px-3">QR</th>
                        <th className="py-2.5 px-3">Face</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {attendance
                        .filter((r: any) => {
                          const d = r.date || (r.firstCheckIn ? String(r.firstCheckIn).slice(0, 10) : "");
                          const st = r.status || r.attendanceStatus || "Present";
                          const matchSearch = !hrSearch || `${d} ${st}`.toLowerCase().includes(hrSearch.toLowerCase());
                          const matchStatus = hrStatusFilter === "all" || st.toLowerCase() === hrStatusFilter.toLowerCase();
                          return matchSearch && matchStatus;
                        })
                        .slice((hrPage - 1) * HR_PAGE_SIZE, hrPage * HR_PAGE_SIZE)
                        .map((r: any, idx: number) => {
                          const d = r.date || (r.firstCheckIn ? String(r.firstCheckIn).slice(0, 10) : "—");
                          const cin = r.firstCheckIn ? (String(r.firstCheckIn).includes("T") ? String(r.firstCheckIn).slice(11, 16) : r.firstCheckIn) : "—";
                          const cout = r.lastCheckOut ? (String(r.lastCheckOut).includes("T") ? String(r.lastCheckOut).slice(11, 16) : r.lastCheckOut) : "—";
                          const st = r.status || r.attendanceStatus || "Present";
                          const empName = r.employeeName || "Employee";
                          const empRole = r.designationName || r.roleName || "EMPLOYEE";
                          const shiftName = r.shiftName || "General Shift";
                          const shiftTime = r.shiftTime || "10:00 AM - 07:00 PM";
                          const qrOk = Boolean(r.qrVerified ?? r.isQrVerified);
                          const faceOk = Boolean(r.faceVerified ?? r.isFaceVerified);
                          return (
                            <tr
                              key={r.id || idx}
                              style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                              className="group hover:bg-primary/[0.04] transition-all duration-200 animate-in fade-in slide-in-from-bottom-1"
                            >
                              <td className="py-2.5 px-3 font-medium text-xs whitespace-nowrap">{d}</td>
                              <td className="py-2.5 px-3">
                                <div className="text-xs font-semibold">{empName}</div>
                                <div className="text-[10px] text-muted-foreground uppercase">{empRole}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="text-xs font-medium">{shiftName}</div>
                                <div className="text-[10px] text-muted-foreground">{shiftTime}</div>
                              </td>
                              <td className="py-2.5 px-3 text-xs whitespace-nowrap">{cin}</td>
                              <td className="py-2.5 px-3 text-xs whitespace-nowrap">{cout}</td>
                              <td className="py-2.5 px-3 text-xs font-semibold">{r.totalWorkHours || "0"}h</td>
                              <td className="py-2.5 px-3 text-xs">
                                {Number(r.overtimeHours || 0) > 0 ? (
                                  <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/30">
                                    +{r.overtimeHours}h OT
                                  </Badge>
                                ) : "—"}
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge variant="outline" className={`text-[10px] ${qrOk ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30" : "text-muted-foreground"}`}>
                                  {qrOk ? "Verified" : "Not Verified"}
                                </Badge>
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge variant="outline" className={`text-[10px] ${faceOk ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30" : "text-muted-foreground"}`}>
                                  {faceOk ? "Verified" : "Not Verified"}
                                </Badge>
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge variant="secondary" className="text-[10px]">{st}</Badge>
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
        </TabsContent>

        {/* REGULARIZATION */}
        <TabsContent value="regularization" className="animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="p-[1.5px] rounded-2xl bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 shadow-sm">
          <Card className="border-0 rounded-[14px] overflow-hidden bg-white">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base">Regularization Requests</CardTitle>
                <CardDescription className="text-xs">Request missed punch or shift time corrections.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={hrSearch}
                  onChange={(e) => setHrSearch(e.target.value)}
                  placeholder="Search date or reason..."
                  className="h-8 w-44 text-xs"
                />
                <Select value={hrStatusFilter} onValueChange={setHrStatusFilter}>
                  <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">All Status</SelectItem>
                    <SelectItem value="Pending" className="text-xs">Pending</SelectItem>
                    <SelectItem value="Approved" className="text-xs">Approved</SelectItem>
                    <SelectItem value="Rejected" className="text-xs">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={() => setRegOpen(true)} className="gap-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" /> New Regularization
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-xs text-muted-foreground py-8 text-center">Loading requests...</p>
              ) : regularizations.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">No regularization requests yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Requested In</th>
                        <th className="py-2.5 px-3">Requested Out</th>
                        <th className="py-2.5 px-3">Reason</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {regularizations
                        .filter((r: any) => {
                          const d = r.attendanceDate || r.date || (r.requestedCheckIn ? String(r.requestedCheckIn).slice(0, 10) : "");
                          const st = r.status || "Pending";
                          const matchSearch = !hrSearch || `${d} ${r.reason || ""} ${st}`.toLowerCase().includes(hrSearch.toLowerCase());
                          const matchStatus = hrStatusFilter === "all" || st.toLowerCase() === hrStatusFilter.toLowerCase();
                          return matchSearch && matchStatus;
                        })
                        .slice((hrPage - 1) * HR_PAGE_SIZE, hrPage * HR_PAGE_SIZE)
                        .map((r: any, idx: number) => {
                          const d = r.attendanceDate || r.date || (r.requestedCheckIn ? String(r.requestedCheckIn).slice(0, 10) : "—");
                          const cin = r.requestedCheckIn ? (String(r.requestedCheckIn).includes("T") ? String(r.requestedCheckIn).slice(11, 16) : r.requestedCheckIn) : "—";
                          const cout = r.requestedCheckOut ? (String(r.requestedCheckOut).includes("T") ? String(r.requestedCheckOut).slice(11, 16) : r.requestedCheckOut) : "—";
                          return (
                            <tr
                              key={r.id || idx}
                              style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                              className="group hover:bg-primary/[0.04] transition-all duration-200 animate-in fade-in slide-in-from-bottom-1"
                            >
                              <td className="py-2.5 px-3 font-medium text-xs whitespace-nowrap">{d}</td>
                              <td className="py-2.5 px-3 text-xs whitespace-nowrap">{cin}</td>
                              <td className="py-2.5 px-3 text-xs whitespace-nowrap">{cout}</td>
                              <td className="py-2.5 px-3 text-xs">{r.reason}</td>
                              <td className="py-2.5 px-3">
                                <Badge variant="outline" className="text-[10px]">{r.status}</Badge>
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
        </TabsContent>

        {/* LEAVES */}
        <TabsContent value="leaves" className="space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="p-[1.5px] rounded-2xl bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 shadow-sm">
          <Card className="border-0 rounded-[14px] overflow-hidden bg-white">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Leave Requests</CardTitle>
                <CardDescription className="text-xs">Apply for leave and track approval status.</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setBalanceOpen(true)} className="gap-1.5 text-xs">
                  <Calendar className="h-3.5 w-3.5" /> Leave Balance
                </Button>
                <Button size="sm" onClick={() => setLeaveOpen(true)} className="gap-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Apply for Leave
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-xs text-muted-foreground py-8 text-center">Loading leaves...</p>
              ) : leaves.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">No leave requests yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3">From</th>
                        <th className="py-2.5 px-3">To</th>
                        <th className="py-2.5 px-3">Days</th>
                        <th className="py-2.5 px-3">Reason</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {leaves.slice((hrPage - 1) * HR_PAGE_SIZE, hrPage * HR_PAGE_SIZE).map((l: any, idx: number) => (
                        <tr
                          key={l.id || idx}
                          style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                          className="group hover:bg-primary/[0.04] transition-all duration-200 animate-in fade-in slide-in-from-bottom-1"
                        >
                          <td className="py-2.5 px-3 font-medium text-xs">{l.startDate}</td>
                          <td className="py-2.5 px-3 text-xs">{l.endDate}</td>
                          <td className="py-2.5 px-3 text-xs font-semibold">
                            {l.days ?? l.totalDays ?? l.numDays ?? (l.startDate && l.endDate ? Math.max(1, Math.round((new Date(l.endDate).getTime() - new Date(l.startDate).getTime()) / 86400000) + 1) : "—")}
                          </td>
                          <td className="py-2.5 px-3 text-xs">{l.reason}</td>
                          <td className="py-2.5 px-3">
                            <Badge variant="outline" className="text-[10px]">{l.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
          </div>
        </TabsContent>

        {/* PAYSLIPS */}
        <TabsContent value="payslips" className="space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Filter by Month:</Label>
              <Input
                type="month"
                value={payslipPeriod}
                onChange={(e) => setPayslipPeriod(e.target.value)}
                className="h-8 w-44 text-xs"
              />
              {payslipPeriod && (
                <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setPayslipPeriod("")}>
                  Clear
                </Button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              <p className="text-xs text-muted-foreground col-span-full text-center py-8">Loading salary slips...</p>
            ) : payslips.filter((p: any) => !payslipPeriod || String(p.period || "").includes(payslipPeriod)).length === 0 ? (
              <p className="text-xs text-muted-foreground col-span-full text-center py-8">No salary slips found.</p>
            ) : (
              payslips
                .filter((p: any) => !payslipPeriod || String(p.period || "").includes(payslipPeriod))
                .slice((hrPage - 1) * HR_PAGE_SIZE, hrPage * HR_PAGE_SIZE)
                .map((p: any, idx: number) => (
                  <div
                    key={p.id || idx}
                    style={{ animationDelay: `${Math.min(idx, 10) * 50}ms` }}
                    className="p-[1.5px] rounded-2xl bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2"
                  >
                  <Card className="border-0 rounded-[14px] bg-gradient-to-br from-white to-slate-50/80 h-full">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{p.period}</CardTitle>
                        <Badge variant="secondary" className="text-[10px]">
                          {p.paidDays ?? p.daysPaid ?? p.presentDays ?? p.totalDays ?? 0}/{p.totalDays ?? 30} Days
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-xs bg-muted/30 p-2.5 rounded-lg">
                        <div>
                          <p className="text-muted-foreground text-[10px]">Gross</p>
                          <p className="font-semibold">₹{p.gross}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-[10px]">Deductions</p>
                          <p className="font-semibold text-rose-600">₹{p.ded}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-[10px]">Net Pay</p>
                          <p className="font-bold text-emerald-600">₹{p.net}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          className="flex-1 gap-1.5 text-xs"
                          onClick={() => setViewPayslip(p)}
                        >
                          <FileText className="h-3.5 w-3.5" /> View Payslip
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 gap-1.5 text-xs"
                          onClick={() => downloadPayslip(p.id, p.period)}
                        >
                          <Download className="h-3.5 w-3.5" /> Download PDF
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  </div>
                ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Shared 10-per-page Pagination */}
      {(() => {
        const totalItems =
          activeTab === "attendance"
            ? attendance.filter((r: any) => {
              const d = r.date || (r.firstCheckIn ? String(r.firstCheckIn).slice(0, 10) : "");
              const st = r.status || r.attendanceStatus || "Present";
              const matchSearch = !hrSearch || `${d} ${st}`.toLowerCase().includes(hrSearch.toLowerCase());
              const matchStatus = hrStatusFilter === "all" || st.toLowerCase() === hrStatusFilter.toLowerCase();
              return matchSearch && matchStatus;
            }).length
            : activeTab === "regularization"
              ? regularizations.length
              : activeTab === "leaves"
                ? leaves.length
                : payslips.filter((p: any) => !payslipPeriod || String(p.period || "").includes(payslipPeriod)).length;
        const totalPages = Math.max(1, Math.ceil(totalItems / HR_PAGE_SIZE));
        if (totalItems <= HR_PAGE_SIZE) return null;
        return (
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              Showing {(hrPage - 1) * HR_PAGE_SIZE + 1}–{Math.min(hrPage * HR_PAGE_SIZE, totalItems)} of {totalItems} records
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-8 text-xs" disabled={hrPage <= 1} onClick={() => setHrPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-xs font-medium">Page {hrPage} of {totalPages}</span>
              <Button size="sm" variant="outline" className="h-8 text-xs" disabled={hrPage >= totalPages} onClick={() => setHrPage((p) => Math.min(totalPages, p + 1))}>
                Next
              </Button>
            </div>
          </div>
        );
      })()}

      {/* Payslip Voucher Preview Modal */}
      <Dialog open={!!viewPayslip} onOpenChange={(open) => !open && setViewPayslip(null)}>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[92vh] overflow-y-auto p-6">
          {viewPayslip && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
                <div>
                  <h3 className="text-base font-bold">
                    {viewPayslip.employeeName || "Employee"} ({viewPayslip.employeeCode || viewPayslip.empCode || "EMP"})
                  </h3>
                  <p className="text-xs text-muted-foreground">{viewPayslip.period}</p>
                </div>
                <div className="flex items-center gap-6 text-right">
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-semibold">Gross Earned</p>
                    <p className="text-sm font-bold">₹{viewPayslip.gross ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-semibold">Deductions</p>
                    <p className="text-sm font-bold text-rose-600">₹{viewPayslip.ded ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-semibold">Net Payout</p>
                    <p className="text-sm font-bold text-emerald-600">₹{viewPayslip.net ?? 0}</p>
                  </div>
                </div>
              </div>

              <div className="border-2 border-slate-800 rounded-md p-4 bg-white text-slate-900 space-y-4">
                <div className="text-center border-b border-slate-300 pb-2">
                  <p className="text-base font-bold uppercase tracking-wide">PAYSLIP / SALARY VOUCHER</p>
                  <p className="text-xs font-medium text-slate-600">Period: {viewPayslip.period}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs border-b border-slate-300 pb-3">
                  <div className="space-y-1">
                    <div className="flex justify-between"><span className="text-slate-500">Name :</span><span className="font-semibold">{viewPayslip.employeeName || viewPayslip.empName || `${hrmsEmployee?.firstName || ""} ${hrmsEmployee?.lastName || ""}`.trim() || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">EmpCode :</span><span className="font-semibold">{viewPayslip.employeeCode || viewPayslip.empCode || hrmsEmployee?.code || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">No. of Working Days :</span><span className="font-semibold">{viewPayslip.totalDays ?? viewPayslip.workingDays ?? "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">No. of Days Paid :</span><span className="font-semibold">{viewPayslip.paidDays ?? viewPayslip.daysPaid ?? viewPayslip.presentDays ?? "—"}</span></div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between"><span className="text-slate-500">Department :</span><span className="font-semibold">{viewPayslip.department || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Bank Name :</span><span className="font-semibold">{viewPayslip.bankName || "N/A"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">PAN NO :</span><span className="font-semibold">{viewPayslip.pan || "N/A"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">LOP Days :</span><span className="font-semibold">{viewPayslip.lopDays ?? "0.00"}</span></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-slate-300 text-xs">
                  {(() => {
                    const entries = viewPayslip.components && typeof viewPayslip.components === "object"
                      ? Object.entries(viewPayslip.components)
                      : [];
                    const isDed = (k: string) => /tax|tds|pf|provident|deduction|loan|esi|nps/i.test(k);
                    const earnings = entries.filter(([k]) => !isDed(k));
                    const deductions = entries.filter(([k]) => isDed(k));
                    return (
                      <>
                        <div className="border-b md:border-b-0 md:border-r border-slate-300 flex flex-col justify-between">
                          <div>
                            <div className="grid grid-cols-12 font-bold bg-slate-50 border-b border-slate-300 px-3 py-1.5">
                              <span className="col-span-6">Earnings</span>
                              <span className="col-span-3 text-right">Actual</span>
                              <span className="col-span-3 text-right">Earned</span>
                            </div>
                            <div className="divide-y divide-slate-100">
                              {earnings.length > 0 ? earnings.map(([k, v]: any) => (
                                <div key={k} className="grid grid-cols-12 px-3 py-1.5">
                                  <span className="col-span-6">{k}</span>
                                  <span className="col-span-3 text-right font-mono">{v}</span>
                                  <span className="col-span-3 text-right font-mono font-semibold">{v}</span>
                                </div>
                              )) : (
                                <div className="grid grid-cols-12 px-3 py-1.5">
                                  <span className="col-span-6">Gross Earnings</span>
                                  <span className="col-span-3 text-right font-mono">{viewPayslip.gross ?? 0}</span>
                                  <span className="col-span-3 text-right font-mono font-semibold">{viewPayslip.gross ?? 0}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-12 font-bold bg-slate-50 border-t border-slate-300 px-3 py-1.5">
                            <span className="col-span-6">Total Earnings:</span>
                            <span className="col-span-3 text-right font-mono">{viewPayslip.gross ?? 0}</span>
                            <span className="col-span-3 text-right font-mono">{viewPayslip.gross ?? 0}</span>
                          </div>
                        </div>

                        <div className="flex flex-col justify-between">
                          <div>
                            <div className="grid grid-cols-12 font-bold bg-slate-50 border-b border-slate-300 px-3 py-1.5">
                              <span className="col-span-8">Deductions</span>
                              <span className="col-span-4 text-right">Amount</span>
                            </div>
                            <div className="divide-y divide-slate-100">
                              {deductions.length > 0 ? deductions.map(([k, v]: any) => (
                                <div key={k} className="grid grid-cols-12 px-3 py-1.5">
                                  <span className="col-span-8">{k}</span>
                                  <span className="col-span-4 text-right font-mono font-semibold">{v}</span>
                                </div>
                              )) : (
                                <div className="px-3 py-1.5 text-slate-400">No deductions</div>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-12 font-bold bg-slate-50 border-t border-slate-300 px-3 py-1.5">
                            <span className="col-span-8">Total Deductions:</span>
                            <span className="col-span-4 text-right font-mono text-rose-600">{viewPayslip.ded ?? 0}</span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-between p-2.5 rounded border border-slate-300 bg-slate-50 text-xs">
                  <span className="font-bold">Net Pay for the month (Total Earnings - Total Deductions) :</span>
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded">
                    ₹{viewPayslip.net ?? 0}
                  </span>
                </div>
                <p className="text-[10px] text-center text-slate-500 pt-2 border-t border-slate-200">
                  This is a system generated payslip and does not require signature
                </p>
              </div>

              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setViewPayslip(null)}>Close</Button>
                <Button size="sm" className="gap-1.5" onClick={() => downloadPayslip(viewPayslip.id, viewPayslip.period)}>
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Leave Balance Modal */}
      <Dialog open={balanceOpen} onOpenChange={setBalanceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">My Leave Balances</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {leaveBalances.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No leave balance records found.</p>
            ) : (
              leaveBalances.map((b: any, idx: number) => (
                <div key={b.id || idx} className="flex items-center justify-between p-3 rounded-xl border bg-muted/20">
                  <div>
                    <p className="text-sm font-semibold">
                      {b.leaveTypeName || b.leave_type_name || b.leaveType?.name || b.name || "Leave"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Used: {b.used ?? b.used_days ?? 0} / Allocated: {b.allocated ?? b.total_allocated ?? 0}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-sm font-bold px-3 py-1">
                    {b.balance ?? b.remaining ?? b.available ?? 0}
                  </Badge>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setBalanceOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Regularization Modal */}
      <Dialog open={regOpen} onOpenChange={setRegOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">New Regularization</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitRegularization} className="space-y-3">
            <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
              <button
                type="button"
                onClick={() => setRegMode("single")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${regMode === "single" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
                  }`}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setRegMode("range")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${regMode === "range" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
                  }`}
              >
                Multi-Day Range
              </button>
            </div>
            {regMode === "single" ? (
              <div className="space-y-1">
                <Label className="text-xs">Date *</Label>
                <Input type="date" required value={regDate} onChange={(e) => setRegDate(e.target.value)} className="h-9 text-xs" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">From Date *</Label>
                  <Input type="date" required value={regStartDate} onChange={(e) => setRegStartDate(e.target.value)} className="h-9 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">To Date *</Label>
                  <Input type="date" required value={regEndDate} onChange={(e) => setRegEndDate(e.target.value)} className="h-9 text-xs" />
                </div>
              </div>
            )}
            <label className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20 cursor-pointer text-xs">
              <span className="font-medium">Include Saturdays (Working Day)</span>
              <input
                type="checkbox"
                checked={includeSaturdays}
                onChange={(e) => setIncludeSaturdays(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Check-In *</Label>
                <Input type="time" step="1" required value={regIn} onChange={(e) => setRegIn(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Check-Out *</Label>
                <Input type="time" step="1" required value={regOut} onChange={(e) => setRegOut(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reason *</Label>
              <Textarea required value={regReason} onChange={(e) => setRegReason(e.target.value)} placeholder="Reason for regularization..." className="text-xs" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setRegOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={regSubmitting}>{regSubmitting ? "Submitting..." : "Submit"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Apply Leave Modal */}
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Apply for Leave</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitLeave} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Leave Type *</Label>
              <Select value={leaveType} onValueChange={setLeaveType} required>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select leave type..." />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((lt: any) => (
                    <SelectItem key={lt.id} value={String(lt.id)} className="text-xs">
                      {lt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Date *</Label>
                <Input type="date" required value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date *</Label>
                <Input type="date" required value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reason *</Label>
              <Textarea required value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Reason for leave..." className="text-xs" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setLeaveOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={leaveSubmitting}>{leaveSubmitting ? "Submitting..." : "Submit"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
