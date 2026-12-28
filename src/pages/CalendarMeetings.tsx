import { useState, useEffect } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
  Video,
  MapPin,
  RotateCcw,
  Plus,
  CheckSquare,
  X,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { API_BASE } from "@/config";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useTaskContext } from "@/context/TaskContext";
import { TaskWorkspacePanel } from "@/components/tasks/TaskWorkspacePanel";

interface CalendarEvent {
  id: string;
  title: string;
  time: string;
  duration: string;
  type: "meeting" | "task" | "reminder" | "block" | "event";
  attendees?: Array<{ name: string; initials: string }>;
  location?: string;
  recurring?: boolean;
  color: string;
  start_time?: string;
  description?: string;
  platform?: string;
  meeting_link?: string;
}

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hours = Array.from({ length: 12 }, (_, i) => i + 7); // 7 AM to 6 PM

export default function CalendarMeetings() {
  const { token } = useAuth();
  const { tasks, setSelectedTask, addTask } = useTaskContext();
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const today = new Date();
  const [currentDate, setCurrentDate] = useState(today);
  const [events, setEvents] = useState<Record<string, CalendarEvent[]>>({});

  // Dialog state
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [dayListModal, setDayListModal] = useState<{ title: string; items: any[]; kind: "task" | "meeting" } | null>(null);
  const [attendeeInput, setAttendeeInput] = useState("");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<{ id: number, name: string, email: string }[]>([]);
  const [projects, setProjects] = useState<{ id: number, name: string }[]>([]);
  const [form, setForm] = useState({
    title: "",
    type: "meeting" as "task" | "event" | "meeting",
    date: "",
    startTime: "10:00",
    endTime: "11:00",
    description: "",
    platform: "Google Meet",
    meetingLink: "",
    recurring: false,
    recurrence_type: "daily",
    recurrence_end_date: "",
    internal_attendees: [] as number[],
    attendees: [] as string[],
    priority: "P3 Medium",
    projectId: "",
    assigneeId: ""
  });

  const fetchEvents = () => {
    if (token) {
      fetch(`${API_BASE}/calendar/events/`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => {
          if (!r.ok) throw new Error("Failed to fetch events");
          return r.json();
        })
        .then(data => {
          const fetchedEvents = data.results || data;
          const grouped: Record<string, CalendarEvent[]> = {};

          if (Array.isArray(fetchedEvents)) {
            fetchedEvents.forEach((ev: any) => {
              const d = ev.start_time ? new Date(ev.start_time) : new Date();
              const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; // proper date grouping

              const isTask = ev.meeting_type === 'task' || ev.type === 'task' || (ev.id && String(ev.id).startsWith("task_"));
              
              if (!grouped[dateKey]) grouped[dateKey] = [];
              grouped[dateKey].push({
                id: ev.id?.toString() || `e${Math.random()}`,
                title: ev.title || "Untitled",
                time: ev.start_time ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "10:00 AM",
                duration: isTask ? "" : (ev.duration || "1h"),
                type: ev.meeting_type || ev.type || "meeting",
                attendees: ev.attendees || [],
                location: ev.location,
                recurring: ev.recurring,
                color: ev.color || "bg-primary",
                start_time: ev.start_time,
                description: ev.description,
                platform: ev.platform,
                meeting_link: ev.meeting_link
              });
            });
          }
          setEvents(grouped);
        })
        .catch(err => {
          console.error(err);
          toast.error("Failed to load events");
        });
    }
  };

  useEffect(() => {
    fetchEvents();
    if (token) {
      fetch(`${API_BASE}/calendar/employees/`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => {
          if (!r.ok) throw new Error("Failed to fetch employees");
          return r.json();
        })
        .then(data => setEmployees(data))
        .catch(err => {
          console.error(err);
          toast.error("Failed to load employees");
        });

      fetch(`${API_BASE}/projects/?paginate=false`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => {
          if (!r.ok) return [];
          return r.json();
        })
        .then(data => {
          const list = Array.isArray(data) ? data : data.results || [];
          setProjects(list);
        })
        .catch(console.error);
        
      const handleSync = () => fetchEvents();
      window.addEventListener('tasks-updated', handleSync);
      window.addEventListener('task-created', handleSync);
      return () => {
        window.removeEventListener('tasks-updated', handleSync);
        window.removeEventListener('task-created', handleSync);
      };
    }
  }, [token]);

  const resetForm = () => {
    setForm({
      title: "",
      type: "meeting",
      date: "",
      startTime: "10:00",
      endTime: "11:00",
      description: "",
      platform: "Google Meet",
      meetingLink: "",
      recurring: false,
      recurrence_type: "daily",
      recurrence_end_date: "",
      internal_attendees: [],
      attendees: [],
      priority: "P3 Medium",
      projectId: projects[0]?.id?.toString() || "",
      assigneeId: ""
    });
    setAttendeeInput("");
    setEditingEventId(null);
  };

  const handleAddEvent = async () => {
    if (!form.title.trim()) {
      toast.error(`${form.type === 'task' ? 'Task title' : 'Topic'} is required`);
      return;
    }

    // 1. Task Creation Flow (Simplified & Directly Synced with Task System)
    if (form.type === 'task' && !editingEventId) {
      try {
        const selectedProject = projects.find(p => p.id.toString() === form.projectId) || projects[0];
        const taskPayload = {
          title: form.title.trim(),
          description: form.description || "",
          dueDate: form.date || (selectedDate ? `${selectedDate.getFullYear()}-${(selectedDate.getMonth() + 1).toString().padStart(2, '0')}-${selectedDate.getDate().toString().padStart(2, '0')}` : new Date().toISOString().split('T')[0]),
          dueTime: form.startTime || "10:00",
          priority: form.priority || "P3 Medium",
          project: selectedProject?.name || "General Workspace",
          project_id: selectedProject ? Number(selectedProject.id) : undefined,
          assignedTo: form.assigneeId ? Number(form.assigneeId) : undefined,
          assigneeIds: form.assigneeId ? [Number(form.assigneeId)] : [],
          status: "todo"
        };
        const success = await addTask(taskPayload as any);
        if (success !== false) {
          setShowAddEvent(false);
          resetForm();
          fetchEvents();
        }
        return;
      } catch (err: any) {
        toast.error(err?.message || "Failed to create task");
        return;
      }
    }

    // 2. Event / Meeting Flow (100% Preserved & Isolated)
    const startD = form.date ? new Date(form.date) : (selectedDate || new Date());
    if (form.startTime) {
      const [h, m] = form.startTime.split(':');
      startD.setHours(parseInt(h, 10));
      startD.setMinutes(parseInt(m, 10));
      startD.setSeconds(0);
    }

    const colorMap: any = {
      meeting: "bg-primary",
      task: "bg-warning",
      event: "bg-info",
      reminder: "bg-accent"
    };

    const payload = {
      title: form.title,
      type: form.type,
      meeting_type: form.type,
      start_time: startD.toISOString(),
      duration: `${form.startTime} - ${form.endTime}`,
      location: form.meetingLink || "TBD",
      color: colorMap[form.type] || "bg-primary",
      description: form.description,
      platform: form.platform,
      meeting_link: form.meetingLink,
      recurring: form.recurring,
      recurrence_type: form.recurring ? form.recurrence_type : "none",
      recurrence_end_date: form.recurring ? form.recurrence_end_date : null,
      internal_attendee_ids: form.internal_attendees,
      external_emails: form.attendees.join(","),
      attendees: form.attendees.map(email => ({ name: email, initials: email.substring(0, 2).toUpperCase() }))
    };

    try {
      const isEditing = !!editingEventId;
      const url = isEditing 
        ? `${API_BASE}/calendar/events/${editingEventId}/update/` 
        : `${API_BASE}/calendar/events/create/`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(`${form.type.charAt(0).toUpperCase() + form.type.slice(1)} ${isEditing ? 'updated' : 'created'} successfully`);
        setShowAddEvent(false);
        resetForm();
        fetchEvents();
      } else {
        toast.error(`Failed to ${isEditing ? 'update' : 'create'} ${form.type}`);
      }
    } catch (err) {
      toast.error("An error occurred");
    }
  };

  const openAddEvent = (date: Date, defaultType?: "task" | "event" | "meeting") => {
    setSelectedDate(date);
    setEditingEventId(null);
    const dateStr = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
    setForm({ 
      title: "", 
      type: defaultType || form.type || "meeting", 
      date: dateStr, 
      startTime: "10:00", 
      endTime: "11:00",
      description: "",
      platform: "Google Meet",
      meetingLink: "",
      recurring: false,
      recurrence_type: "daily",
      recurrence_end_date: "",
      internal_attendees: [],
      attendees: [],
      priority: "P3 Medium",
      projectId: projects[0]?.id?.toString() || "",
      assigneeId: ""
    });
    setAttendeeInput("");
    setShowAddEvent(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    const isTask = ev.type === "task" || (ev.id && ev.id.startsWith("task_"));
    if (isTask) {
      const realId = ev.id.startsWith("task_") ? ev.id.split("_")[1] : ev.id;
      const fullTask = tasks.find(t => t.id.toString() === realId.toString());
      if (fullTask) {
        setSelectedTask(fullTask);
        setSelectedEvent(null);
        return;
      }
    }
    setEditingEventId(ev.id);
    setSelectedEvent(null);
    const d = ev.start_time ? new Date(ev.start_time) : new Date();
    const dateStr = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
    
    // Parse duration string if possible, else default to 1 hr later
    let endTimeStr = "11:00";
    try {
      if (ev.duration && ev.duration.includes('-')) {
        const parts = ev.duration.split('-');
        if (parts.length > 1) {
            endTimeStr = parts[1].trim();
        }
      } else {
          // If duration is like "30 mins" or "1 hour", we can parse it, but for simplicity:
          const [h, m] = ev.time.split(':');
          const isPm = ev.time.includes("PM");
          let hour = parseInt(h);
          if (isPm && hour !== 12) hour += 12;
          if (!isPm && hour === 12) hour = 0;
          endTimeStr = `${(hour + 1).toString().padStart(2, '0')}:${m.substring(0,2)}`;
      }
    } catch(e) {}

    const [startH, startM] = ev.time.split(':');
    const isPmStart = ev.time.includes("PM");
    let sHour = parseInt(startH);
    if (isPmStart && sHour !== 12) sHour += 12;
    if (!isPmStart && sHour === 12) sHour = 0;
    const startTimeStr = `${sHour.toString().padStart(2, '0')}:${startM.substring(0,2)}`;
    
    setForm({
      ...form,
      title: ev.title,
      type: (ev.type === "task" || ev.type === "meeting") ? ev.type : "event",
      date: dateStr,
      startTime: startTimeStr,
      endTime: endTimeStr,
      description: ev.description || "",
      platform: ev.platform || "Zoom",
      meetingLink: ev.meeting_link || "",
      recurring: !!ev.recurring,
    });
    setShowAddEvent(true);
  };

  const handleAddAttendee = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && attendeeInput.trim()) {
      e.preventDefault();
      if (!form.attendees.includes(attendeeInput.trim())) {
        setForm({ ...form, attendees: [...form.attendees, attendeeInput.trim()] });
      }
      setAttendeeInput("");
    }
  };

  const removeAttendee = (email: string) => {
    setForm({ ...form, attendees: form.attendees.filter(a => a !== email) });
  };

  const monthName = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayDate = today.getDate();

  // Week view: generate 7 days starting from Sunday of current week
  const startOfWeek = new Date(currentDate);
  startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());

  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });

  // Month view
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const navigate = (dir: number) => {
    const d = new Date(currentDate);
    if (view === "month") d.setMonth(d.getMonth() + dir);
    else if (view === "week") d.setDate(d.getDate() + dir * 7);
    else d.setDate(d.getDate() + dir);
    setCurrentDate(d);
  };

  const getEventStyles = (colorStr: string) => {
    if (!colorStr) return "bg-muted text-foreground";
    if (colorStr.includes('primary')) return "bg-primary/15 text-primary";
    if (colorStr.includes('warning')) return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
    if (colorStr.includes('info')) return "bg-sky-500/15 text-sky-700 dark:text-sky-400";
    if (colorStr.includes('accent')) return "bg-purple-500/15 text-purple-700 dark:text-purple-400";
    return "bg-muted text-foreground";
  };

  return (
    <div className="space-y-6 animate-fade-in relative">
      {/* Background ambient light */}
      <div className="fixed top-20 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-[120px] pointer-events-none -z-10 animate-pulse" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 p-6 rounded-2xl md:rounded-3xl shadow-sm">
        <div>
          <h1 className="text-3xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-600 flex items-center gap-3">
            <CalendarDays className="h-8 w-8 text-primary animate-bounce-slow" />
            Calendar
          </h1>
        </div>
        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/60 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 backdrop-blur-sm">
          <Button size="sm" variant="outline" className="rounded-xl border-slate-200 dark:border-slate-800 hover:bg-card shadow-xs" onClick={() => setCurrentDate(new Date())}>Today</Button>
          <div className="flex items-center gap-1 mx-2">
            <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full hover:bg-card" onClick={() => navigate(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="text-sm font-bold text-foreground min-w-[140px] text-center">{monthName}</span>
            <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full hover:bg-card" onClick={() => navigate(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="bg-transparent">
            <TabsList className="h-9 bg-card/50 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
              <TabsTrigger value="day" className="text-xs h-7 px-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">Day</TabsTrigger>
              <TabsTrigger value="week" className="text-xs h-7 px-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">Week</TabsTrigger>
              <TabsTrigger value="month" className="text-xs h-7 px-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">Month</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button size="icon" className="bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 text-white shadow-lg shadow-primary/25 h-9 w-9 rounded-xl ml-2 hover:-translate-y-0.5 transition-all" onClick={() => openAddEvent(new Date())}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Month View */}
      {view === "month" && (
        <Card className="shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden bg-card rounded-2xl md:rounded-3xl animate-in fade-in slide-in-from-bottom-4">
          <CardContent className="p-0">
            <div className="grid grid-cols-7 text-center border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 font-semibold">
              {weekDays.map((d) => (
                <div key={d} className="py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider border-r border-slate-200/80 dark:border-slate-800/80 last:border-r-0">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 text-left">
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`e-${i}`} className="min-h-[120px] border-b border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const isToday = day === todayDate && currentDate.getMonth() === today.getMonth() && currentDate.getFullYear() === today.getFullYear();
                const cellDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
                const cellDateStr = `${cellDate.getFullYear()}-${(cellDate.getMonth() + 1).toString().padStart(2, '0')}-${cellDate.getDate().toString().padStart(2, '0')}`;
                const dateKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}-${day}`;
                const dayEvents = events[dateKey] || [];
                return (
                  <div
                    key={day}
                    onClick={() => openAddEvent(cellDate)}
                    className={cn(
                      "min-h-[120px] border-b border-r border-slate-200 dark:border-slate-800 p-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group flex flex-col relative",
                      isToday ? "bg-primary/[0.04]" : "bg-card"
                    )}
                  >
                    <div className="flex justify-between items-center w-full mb-1">
                      <button
                        type="button"
                        title="Create Task for this date"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddEvent(cellDate, "task");
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <span className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs transition-all font-semibold z-10", 
                        isToday ? "bg-primary text-primary-foreground shadow-md font-bold scale-110" : "text-slate-600 dark:text-slate-300 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 group-hover:text-foreground"
                      )}>{day}</span>
                    </div>
                    <div className="space-y-1.5 w-full flex-1 overflow-y-auto custom-scrollbar pr-0.5 z-10">
                      {(() => {
                        const dayTasks = dayEvents.filter(
                          (ev) => ev.type === "task" || (ev.id && String(ev.id).startsWith("task_"))
                        );
                        const dayMeetings = dayEvents.filter(
                          (ev) => !(ev.type === "task" || (ev.id && String(ev.id).startsWith("task_")))
                        );
                        return (
                          <>
                            {dayTasks.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDayListModal({
                                    title: `Tasks (${dayTasks.length})`,
                                    items: dayTasks,
                                    kind: "task",
                                  });
                                }}
                                className="w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-slate-900 dark:text-slate-100 text-[11px] font-semibold transition-all cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <span>📋</span>
                                  <span>Tasks</span>
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                                  {dayTasks.length}
                                </span>
                              </button>
                            )}
                            {dayMeetings.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDayListModal({
                                    title: `Meetings (${dayMeetings.length})`,
                                    items: dayMeetings,
                                    kind: "meeting",
                                  });
                                }}
                                className="w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-slate-900 dark:text-slate-100 text-[11px] font-semibold transition-all cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <span>🎥</span>
                                  <span>Meetings</span>
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                                  {dayMeetings.length}
                                </span>
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Week View */}
      {view === "week" && (
        <Card className="shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden bg-card">
          <CardContent className="p-0">
            {/* Day headers */}
            <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
              <div className="border-r border-slate-200 dark:border-slate-800" />
              {weekDates.map((d, i) => {
                const isToday = d.toDateString() === today.toDateString();
                return (
                  <div key={i} onClick={() => openAddEvent(d)} className={cn("text-center py-2.5 border-r border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex flex-col items-center justify-center", isToday && "bg-primary/5")}>
                    <div className={cn("text-[11px] font-semibold uppercase tracking-wider mb-1", isToday ? "text-primary" : "text-muted-foreground")}>{weekDays[i]}</div>
                    <div className={cn("inline-flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-medium transition-colors", isToday ? "bg-primary text-primary-foreground shadow-md" : "text-foreground bg-muted")}>{d.getDate()}</div>
                  </div>
                );
              })}
            </div>
            {/* Time grid */}
            <div className="grid grid-cols-[60px_repeat(7,1fr)] max-h-[600px] overflow-auto custom-scrollbar bg-slate-50/20 dark:bg-slate-900/20">
              {hours.map((hour) => (
                <div key={hour} className="contents group/row">
                  <div className="h-16 border-r border-b border-slate-200 dark:border-slate-800 flex items-start justify-end pr-2.5 pt-1.5 bg-card">
                    <span className="text-[10px] font-medium text-muted-foreground tracking-wide">{hour > 12 ? hour - 12 : hour} {hour >= 12 ? "PM" : "AM"}</span>
                  </div>
                  {weekDates.map((d, di) => {
                    const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
                    const dayEvents = events[dayKey] || [];
                    const hourEvents = dayEvents.filter((ev) => {
                      const h = parseInt(ev.time);
                      const isPM = ev.time.includes("PM");
                      const eventHour = isPM && h !== 12 ? h + 12 : (h === 12 && !isPM ? 0 : h);
                      return eventHour === hour;
                    });

                    const cellDate = new Date(d);
                    cellDate.setHours(hour);
                    cellDate.setMinutes(0);

                    return (
                      <div key={`${hour}-${di}`} onClick={() => { setForm({ ...form, startTime: `${hour.toString().padStart(2, '0')}:00` }); openAddEvent(cellDate); }} className="h-16 border-r border-b border-slate-200 dark:border-slate-800 relative p-0.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors bg-card/50">
                        {(() => {
                          const hTasks = hourEvents.filter((ev) => ev.type === "task" || (ev.id && String(ev.id).startsWith("task_")));
                          const hMeetings = hourEvents.filter((ev) => !(ev.type === "task" || (ev.id && String(ev.id).startsWith("task_"))));
                          return (
                            <div className="flex flex-col gap-0.5">
                              {hTasks.length > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDayListModal({ title: `Tasks (${hTasks.length})`, items: hTasks, kind: "task" });
                                  }}
                                  className="w-full flex items-center justify-between px-1.5 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-slate-900 dark:text-slate-100 text-[10px] font-semibold"
                                >
                                  <span>📋 Tasks</span>
                                  <span className="px-1 rounded-full bg-indigo-600 text-white text-[9px]">{hTasks.length}</span>
                                </button>
                              )}
                              {hMeetings.length > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDayListModal({ title: `Meetings (${hMeetings.length})`, items: hMeetings, kind: "meeting" });
                                  }}
                                  className="w-full flex items-center justify-between px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-slate-900 dark:text-slate-100 text-[10px] font-semibold"
                                >
                                  <span>🎥 Meetings</span>
                                  <span className="px-1 rounded-full bg-emerald-600 text-white text-[9px]">{hMeetings.length}</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Day View */}
      {view === "day" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card className="shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden bg-card">
              <CardHeader className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 py-4">
                <CardTitle className="text-sm font-semibold flex justify-between items-center text-foreground">
                  <span className="text-primary">{currentDate.toLocaleDateString("en-US", { weekday: "long" })}</span>
                  <span className="text-muted-foreground">{currentDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[600px] overflow-auto custom-scrollbar bg-slate-50/20 dark:bg-slate-900/20">
                  {hours.map((hour) => {
                    const dateKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}-${currentDate.getDate()}`;
                    const dayEvents = events[dateKey] || [];
                    const hourEvents = dayEvents.filter((ev) => {
                      const h = parseInt(ev.time);
                      const isPM = ev.time.includes("PM");
                      const eventHour = isPM && h !== 12 ? h + 12 : (h === 12 && !isPM ? 0 : h);
                      return eventHour === hour;
                    });

                    const cellDate = new Date(currentDate);
                    cellDate.setHours(hour);
                    cellDate.setMinutes(0);

                    return (
                      <div key={hour} onClick={() => { setForm({ ...form, startTime: `${hour.toString().padStart(2, '0')}:00` }); openAddEvent(cellDate); }} className="grid grid-cols-[80px_1fr] border-b border-slate-200 dark:border-slate-800 min-h-[80px] hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group">
                        <div className="border-r border-slate-200 dark:border-slate-800 p-3 text-right bg-card">
                          <span className="text-[11px] font-medium text-muted-foreground">{hour > 12 ? hour - 12 : hour} {hour >= 12 ? "PM" : "AM"}</span>
                        </div>
                        <div className="relative p-2 bg-card/50 flex flex-wrap gap-2 items-start">
                          {(() => {
                            const hTasks = hourEvents.filter((ev) => ev.type === "task" || (ev.id && String(ev.id).startsWith("task_")));
                            const hMeetings = hourEvents.filter((ev) => !(ev.type === "task" || (ev.id && String(ev.id).startsWith("task_"))));
                            return (
                              <>
                                {hTasks.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDayListModal({ title: `Tasks (${hTasks.length})`, items: hTasks, kind: "task" });
                                    }}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-slate-900 dark:text-slate-100 text-xs font-semibold"
                                  >
                                    <span>📋 Tasks</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">{hTasks.length}</span>
                                  </button>
                                )}
                                {hMeetings.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDayListModal({ title: `Meetings (${hMeetings.length})`, items: hMeetings, kind: "meeting" });
                                    }}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-slate-900 dark:text-slate-100 text-xs font-semibold"
                                  >
                                    <span>🎥 Meetings</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">{hMeetings.length}</span>
                                  </button>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
          {/* Day sidebar */}
          <div className="space-y-4">
            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2"><Video className="h-4 w-4 text-accent" /> Today's Schedule</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(events[`${currentDate.getFullYear()}-${currentDate.getMonth()}-${currentDate.getDate()}`] || []).map((m) => (
                  <div key={m.id} onClick={(e) => { e.stopPropagation(); setSelectedEvent(m); }} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
                    <div className={`h-8 w-1 rounded-full ${m.color} shrink-0 mt-0.5`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{m.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.duration?.includes('-') ? m.duration : `${m.time} · ${m.duration}`}
                      </p>
                    </div>
                    {m.type === "meeting" && <Button size="sm" variant="outline" className="text-xs h-7 shrink-0">Join</Button>}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Add Event Toggle/Dialog */}
      <Dialog open={showAddEvent} onOpenChange={setShowAddEvent}>
        <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto p-0 border border-slate-200 dark:border-slate-800 bg-card shadow-2xl rounded-2xl">
          {/* Header Segmented Control */}
          <div className="pt-6 pb-3 px-6 flex justify-between items-center bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
            <div className="w-full flex justify-center px-2">
              <div className="bg-slate-200/70 dark:bg-slate-800 p-1 rounded-full flex items-center shadow-inner w-full max-w-md border border-slate-300/60 dark:border-slate-700 gap-1">
                {(editingEventId ? ["Event", "Meeting"] : ["Task", "Event", "Meeting"]).map((t) => {
                  const typeKey = t.toLowerCase() as "task" | "event" | "meeting";
                  const isActive = form.type === typeKey;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setForm({ ...form, type: typeKey })}
                      className={cn(
                        "flex-1 py-2 text-xs md:text-sm font-semibold rounded-full transition-all text-center flex items-center justify-center gap-1.5",
                        isActive
                          ? "bg-white dark:bg-slate-900 text-foreground shadow-sm scale-[1.01]"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t === "Task" && <CheckSquare className="h-3.5 w-3.5 text-primary" />}
                      {t === "Event" && <CalendarDays className="h-3.5 w-3.5 text-info" />}
                      {t === "Meeting" && <Video className="h-3.5 w-3.5 text-accent" />}
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Form Body */}
          <div className="px-6 py-5 space-y-4 text-foreground">
            {/* Title / Topic */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                {form.type === 'meeting' ? 'Meeting Topic' : form.type === 'event' ? 'Event Title' : 'Task Title'} <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder={form.type === 'meeting' ? 'e.g., Q4 Planning & Strategy Sync' : form.type === 'event' ? 'e.g., Annual Company Townhall' : 'e.g., Review & submit audit documentation'}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-sm font-medium"
                autoFocus
              />
            </div>

            {/* Date & Time Window */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Date</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:[color-scheme:dark]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Time</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value, endTime: `${(parseInt(e.target.value.split(':')[0]) + 1).toString().padStart(2, '0')}:${e.target.value.split(':')[1]}` })}
                    className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:[color-scheme:dark] flex-1 text-center font-medium"
                  />
                  <span className="text-muted-foreground font-semibold text-xs uppercase px-1">to</span>
                  <Input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:[color-scheme:dark] flex-1 text-center font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Task-Specific Simplified Fields */}
            {form.type === 'task' ? (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Priority</Label>
                    <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                      <SelectTrigger className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "h-2.5 w-2.5 rounded-full shrink-0",
                            form.priority?.includes("1") ? "bg-red-500" :
                            form.priority?.includes("2") ? "bg-orange-500" :
                            form.priority?.includes("3") ? "bg-blue-500" : "bg-emerald-500"
                          )} />
                          <SelectValue placeholder="Priority" />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="P1 Critical">P1 Critical</SelectItem>
                        <SelectItem value="P2 High">P2 High</SelectItem>
                        <SelectItem value="P3 Medium">P3 Medium</SelectItem>
                        <SelectItem value="P4 Low">P4 Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Project</Label>
                    <Select 
                      value={form.projectId || (projects[0]?.id?.toString() || "")} 
                      onValueChange={(v) => setForm({ ...form, projectId: v })}
                    >
                      <SelectTrigger className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background">
                        <SelectValue placeholder="Select Project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.length > 0 ? (
                          projects.map(p => (
                            <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                          ))
                        ) : (
                          <SelectItem value="general">General Workspace</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Assignee</Label>
                  <Select 
                    value={form.assigneeId || "self"} 
                    onValueChange={(v) => setForm({ ...form, assigneeId: v === "self" ? "" : v })}
                  >
                    <SelectTrigger className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background">
                      <SelectValue placeholder="Assign to Myself" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="self">Assign to Myself</SelectItem>
                      {employees.map(emp => (
                        <SelectItem key={emp.id} value={emp.id.toString()}>{emp.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Description</Label>
                  <Textarea
                    placeholder="Add details, notes, or instructions for this task..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={3}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-background resize-none text-sm"
                  />
                </div>
              </div>
            ) : (
              /* Event / Meeting Specific Fields - Simplified & User-Friendly */
              <div className="space-y-4 pt-1">
                {/* Meeting: Platform & Link Generation */}
                {form.type === 'meeting' ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wide">
                        <Video className="h-3.5 w-3.5 text-accent" />
                        Meeting Platform & Link
                      </Label>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch(`${API_BASE}/calendar/generate-link/`, {
                              method: "POST",
                              headers: {
                                'Authorization': `Bearer ${token}`,
                                'Content-Type': 'application/json'
                              },
                              body: JSON.stringify({ platform: form.platform })
                            });
                            const data = await res.json();
                            if (data.link) {
                              setForm({ ...form, meetingLink: data.link });
                              if (data.source === 'jitsi_fallback' && data.note) {
                                toast.info(`Using Jitsi fallback. ${data.note}`);
                              } else if (data.source === 'google_calendar_api') {
                                toast.success("Real Google Meet link generated!");
                              } else if (data.source === 'teams_graph_api') {
                                toast.success("Real Microsoft Teams link generated!");
                              } else {
                                toast.success("Meeting link generated!");
                              }
                            }
                          } catch (err) {
                            toast.error("Failed to generate link");
                          }
                        }}
                        className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1 transition-colors px-2.5 py-1 rounded-md hover:bg-primary/10"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Generate Link
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-1">
                        <Select value={form.platform} onValueChange={(v) => setForm({ ...form, platform: v })}>
                          <SelectTrigger className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-xs font-medium">
                            <SelectValue placeholder="Platform" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Google Meet">Google Meet</SelectItem>
                            <SelectItem value="Microsoft Teams">Microsoft Teams</SelectItem>
                            <SelectItem value="Jitsi Meet">Jitsi Meet</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          placeholder="Paste or click Generate"
                          value={form.meetingLink}
                          onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                          className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Event: Location or Link */
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-info" />
                      Location or Event Link
                    </Label>
                    <Input
                      placeholder="e.g. Conference Room A, HQ Floor 3 or Virtual Link"
                      value={form.meetingLink}
                      onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                      className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-sm"
                    />
                  </div>
                )}

                {/* Description / Agenda */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    {form.type === 'meeting' ? 'Agenda / Description' : 'Event Description'}
                  </Label>
                  <Textarea
                    placeholder="Add agenda, notes, or details..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={2}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-background resize-none text-sm"
                  />
                </div>

                {/* Attendees & Guests Section */}
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-primary" />
                      Internal Team Members
                    </Label>
                    <Select
                      onValueChange={(v) => {
                        const id = parseInt(v);
                        if (!form.internal_attendees.includes(id)) {
                          setForm({ ...form, internal_attendees: [...form.internal_attendees, id] });
                        }
                      }}
                    >
                      <SelectTrigger className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-sm">
                        <SelectValue placeholder="Select team member to add..." />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map(emp => (
                          <SelectItem key={emp.id} value={emp.id.toString()}>{emp.name} ({emp.email})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {form.internal_attendees.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        {form.internal_attendees.map(id => {
                          const emp = employees.find(e => e.id === id);
                          return emp ? (
                            <Badge key={id} variant="secondary" className="px-2.5 py-1 rounded-lg text-xs font-medium gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                              {emp.name}
                              <button
                                type="button"
                                onClick={() => setForm({ ...form, internal_attendees: form.internal_attendees.filter(i => i !== id) })}
                                className="text-muted-foreground hover:text-foreground ml-1"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>

                  {/* External Guest Emails */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                      External Guests (Email)
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="guest@example.com (press Enter to add)"
                        value={attendeeInput}
                        onChange={(e) => setAttendeeInput(e.target.value)}
                        onKeyDown={handleAddAttendee}
                        className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-background flex-1 text-sm"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddAttendee({ key: 'Enter', preventDefault: () => {} } as any)}
                        className="h-10 px-4 rounded-xl border-slate-200 dark:border-slate-700 font-semibold shrink-0"
                      >
                        Add
                      </Button>
                    </div>

                    {form.attendees.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        {form.attendees.map(email => (
                          <Badge key={email} variant="secondary" className="px-2.5 py-1 rounded-lg text-xs font-medium gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            {email}
                            <button
                              type="button"
                              onClick={() => removeAttendee(email)}
                              className="text-muted-foreground hover:text-foreground ml-1"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recurrence Section - Clean & Uncluttered */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                        <RotateCcw className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Repeat {form.type}</p>
                        <p className="text-[11px] text-muted-foreground">Schedule this as a recurring {form.type}</p>
                      </div>
                    </div>
                    <Switch
                      checked={form.recurring}
                      onCheckedChange={(c) => setForm({ ...form, recurring: c })}
                    />
                  </div>

                  {form.recurring && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-muted-foreground uppercase">Frequency</Label>
                        <Select value={form.recurrence_type} onValueChange={(v) => setForm({ ...form, recurrence_type: v })}>
                          <SelectTrigger className="h-9 rounded-lg border-slate-200 dark:border-slate-700 bg-background text-xs">
                            <SelectValue placeholder="Daily" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="monthly">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-muted-foreground uppercase">Repeat Until</Label>
                        <Input
                          type="date"
                          value={form.recurrence_end_date}
                          onChange={(e) => setForm({ ...form, recurrence_end_date: e.target.value })}
                          className="h-9 rounded-lg border-slate-200 dark:border-slate-700 bg-background text-xs dark:[color-scheme:dark]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowAddEvent(false);
                  resetForm();
                }}
                className="h-11 px-5 rounded-xl border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleAddEvent}
                className="flex-1 gradient-primary text-primary-foreground font-semibold h-11 rounded-xl shadow-md transition-all hover:opacity-95 text-sm"
              >
                {editingEventId ? "Save Changes" : `Create ${form.type.charAt(0).toUpperCase() + form.type.slice(1)}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Event Details Dialog */}
      <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-2">
              <div className={`h-3 w-3 rounded-full ${selectedEvent?.color}`} />
              <Badge variant="outline" className="capitalize text-xs">{selectedEvent?.type}</Badge>
            </div>
            <DialogTitle className="text-xl">{selectedEvent?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Clock className="h-4 w-4 text-primary" />
              <span>{selectedEvent?.duration?.includes('-') ? selectedEvent?.duration : (selectedEvent?.duration ? `${selectedEvent?.time} · ${selectedEvent?.duration}` : selectedEvent?.time)}</span>
            </div>
            {selectedEvent?.location && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary" />
                {selectedEvent.location.startsWith('http') ? (
                  <a href={selectedEvent.location} target="_blank" rel="noreferrer" className="text-primary hover:underline truncate block">
                    {selectedEvent.location}
                  </a>
                ) : (
                  <span>{selectedEvent.location}</span>
                )}
              </div>
            )}
            {selectedEvent?.recurring && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <RotateCcw className="h-4 w-4 text-primary" />
                <span>Recurring Event</span>
              </div>
            )}
            
            {selectedEvent?.platform && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Video className="h-4 w-4 text-primary" />
                <span>{selectedEvent.platform}</span>
              </div>
            )}
            
            {selectedEvent?.description && (
              <div className="flex items-start gap-3 text-sm text-muted-foreground mt-4 border-t border-border pt-4">
                <div className="max-h-[150px] overflow-y-auto w-full pr-2 custom-scrollbar">
                  <p className="whitespace-pre-wrap">{selectedEvent.description}</p>
                </div>
              </div>
            )}
            
            {selectedEvent?.attendees && selectedEvent.attendees.length > 0 && (
              <div className="space-y-2 mt-4 pt-4 border-t border-border">
                <p className="text-sm font-semibold flex items-center gap-2"><Users className="h-4 w-4" /> Attendees ({selectedEvent.attendees.length})</p>
                <div className="flex flex-wrap gap-2">
                  {selectedEvent.attendees.map((a, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-muted rounded-full px-2 py-1">
                      <Avatar className="h-5 w-5"><AvatarFallback className="text-[8px] bg-primary/20 text-primary">{a.initials}</AvatarFallback></Avatar>
                      <span className="text-xs">{a.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedEvent(null)}>Close</Button>
            {selectedEvent && (
              <Button variant="secondary" onClick={() => openEditEvent(selectedEvent)}>Edit Event</Button>
            )}
            {selectedEvent?.type === "meeting" && selectedEvent?.location?.startsWith('http') && (
              <Button onClick={() => window.open(selectedEvent.location, "_blank")}>Join Meeting</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!dayListModal} onOpenChange={(open) => !open && setDayListModal(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-slate-900 dark:text-slate-100">
              {dayListModal?.title}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 overflow-y-auto py-2 pr-1">
            {dayListModal?.items.map((ev) => (
              <div
                key={ev.id}
                onClick={() => {
                  const kind = dayListModal.kind;
                  setDayListModal(null);
                  if (kind === "task") {
                    const realId = ev.id && String(ev.id).startsWith("task_") ? String(ev.id).split("_")[1] : ev.id;
                    const fullTask = tasks.find((t) => t.id.toString() === String(realId));
                    if (fullTask) {
                      setSelectedTask(fullTask);
                      return;
                    }
                  }
                  setSelectedEvent(ev);
                }}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-all"
              >
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {ev.title}
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                  {ev.time}
                </span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <TaskWorkspacePanel />
    </div>
  );
}
