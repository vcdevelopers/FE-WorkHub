import { useState, useEffect } from "react";
import { ConfiguredFieldsRenderer, useFormFieldConfig } from "@/components/shared/ConfiguredFieldsRenderer";
import { FormBuilderButton } from "@/components/shared/FormBuilderButton";
import {
  FolderKanban,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Edit,
  Calendar,
  Download,
  LineChart as LineChartIcon,
  ChevronsUpDown,
  Check,
  X,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { PagedPagination } from "@/components/ui/PagedPagination";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getProjects, createProject, updateProject, deleteProject as deleteProjectApi, getDepartments, getTemplates, getTemplateDetail, importTemplate, importMultipleTemplates, duplicateProject, exportProject, exportProjectsExcel, getAllProjectsAnalytics, getProjectAnalytics } from "@/api/projects";
import { apiClient } from "@/api/client";
import { toast } from "sonner";
import { PermissionGuard } from "@/components/auth/PermissionGuard";

interface Project {
  id: string;
  name: string;
  description: string;
  status: "active" | "on-hold" | "completed" | "planning";
  progress: number;
  department: string;
  template_type: string;
  team: Array<{ name: string; initials: string }>;
  dueDate: string | null;
  tasks: any;
  imported_tasks?: any[];
  created_by_name?: string;
}

const DEFAULT_COLUMNS = [
  { id: "planning", title: "Planning", color: "bg-slate-400" },
  { id: "open", title: "Open", color: "bg-blue-400" },
  { id: "started", title: "Started", color: "bg-indigo-400" },
  { id: "pending", title: "Pending", color: "bg-yellow-500" },
  { id: "review", title: "Review", color: "bg-purple-500" },
  { id: "completed", title: "Completed", color: "bg-green-500" },
  { id: "closed", title: "Closed", color: "bg-red-500" },
];

const STATUS_MAPPING: Record<string, string> = {
  "in_progress": "open",
  "done": "completed",
  "hold": "pending",
  "on_hold": "pending",
  "delay": "review",
  "delayed": "review",
  "todo": "planning",
  "not_started": "planning",
  "not started": "planning",
};

const getMappedStatus = (status: string, columns: Array<{ id: string }>) => {
  if (!status) return "pending";
  const s = status.toLowerCase();
  if (columns.some(c => c.id === s)) return s;
  return STATUS_MAPPING[s] || s;
};

const getStatusStyles = (status: string) => {
  const s = status.toLowerCase();
  if (s.includes('planning')) return { backgroundColor: '#e0f2fe', color: '#0369a1' }; // Sky blue
  if (s.includes('open') && !s.includes('re-open')) return { backgroundColor: '#fce7f3', color: '#be185d' }; // Pink
  if (s.includes('pending')) return { backgroundColor: '#fee2e2', color: '#b91c1c' }; // Red
  if (s.includes('wip') || s.includes('progress')) return { backgroundColor: '#ede9fe', color: '#6d28d9' }; // Purple
  if (s.includes('review')) return { backgroundColor: '#fef3c7', color: '#b45309' }; // Amber
  if (s.includes('complete') || s.includes('done')) return { backgroundColor: '#dcfce7', color: '#15803d' }; // Green
  if (s.includes('closed')) return { backgroundColor: '#ccfbf1', color: '#0f766e' }; // Teal
  if (s.includes('re-open') || s.includes('delayed')) return { backgroundColor: '#ffedd5', color: '#c2410c' }; // Orange
  return { backgroundColor: '#f3f4f6', color: '#374151' }; // Gray
};

const statusConfig: Record<string, { label: string; color: string }> = {
  active: { label: "Active", color: "bg-success/10 text-success border-success/20" },
  "on-hold": { label: "On Hold", color: "bg-warning/10 text-warning border-warning/20" },
  completed: { label: "Completed", color: "bg-info/10 text-info border-info/20" },
  planning: { label: "Planning", color: "bg-muted text-muted-foreground border-border" },
};

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showDialog, setShowDialog] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    department: "Entire Organization",
    status: "planning" as Project["status"],
    start_date: "",
    dueDate: "",
    delay_date: "",
    currency: "INR",
    reference_budget: "",
    template_type: "blank",
    selectedTemplates: [] as string[],
    target_audience: "",
    competition: "",
    company_account: null as number | null,
    custom_fields: [] as Array<{ key: string; label: string; value: string }>,
  });
  const [companies, setCompanies] = useState<Array<{ id: number; name: string; contact_person_name?: string; contact_email?: string; contact_phone?: string; project_count?: number }>>([]);
  const [companyNameInput, setCompanyNameInput] = useState("");
  const [contactPersonInput, setContactPersonInput] = useState("");
  const [contactEmailInput, setContactEmailInput] = useState("");
  const [contactPhoneInput, setContactPhoneInput] = useState("");
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [viewMode, setViewMode] = useState<"projects" | "clients">("projects");
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [clientProjects, setClientProjects] = useState<any[]>([]);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const projectFieldCfg = useFormFieldConfig("project");

  useEffect(() => {
    if (!selectedClient) {
      setClientProjects([]);
      return;
    }
    apiClient("/projects/?page_size=100")
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.results || [];
        setClientProjects(
          list.filter(
            (p: any) =>
              p.company_account === selectedClient.id ||
              p.company_account?.id === selectedClient.id
          )
        );
      })
      .catch(() => setClientProjects([]));
  }, [selectedClient]);

  const loadCompanies = async () => {
    try {
      const res = await apiClient("/projects/companies/");
      if (Array.isArray(res)) setCompanies(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCompanies();
  }, []);

  const matchedExistingCompany = companies.find(
    (c) => c.name.trim().toLowerCase() === companyNameInput.trim().toLowerCase() && companyNameInput.trim() !== ""
  );
  const closeMatchingCompanies = companyNameInput.trim()
    ? companies.filter((c) =>
      c.name.toLowerCase().includes(companyNameInput.trim().toLowerCase())
    )
    : [];

  const handleCreateAndLinkCompany = async () => {
    if (!companyNameInput.trim()) return;
    setCreatingCompany(true);
    try {
      const created = await apiClient("/projects/companies/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyNameInput.trim(),
          contact_person_name: contactPersonInput.trim(),
          contact_email: contactEmailInput.trim(),
          contact_phone: contactPhoneInput.trim(),
        }),
      });
      await loadCompanies();
      setForm((prev) => ({ ...prev, company_account: created.id }));
      setCompanyNameInput("");
      setContactPersonInput("");
      setContactEmailInput("");
      setContactPhoneInput("");
      toast.success(`Client account "${created.name}" created!`);
    } catch (err: any) {
      if (err?.existing?.id) {
        setForm((prev) => ({ ...prev, company_account: err.existing.id }));
        toast.info(`Linked to existing client "${err.existing.name}".`);
      } else {
        toast.error(err?.message || "Failed to create client account");
      }
    } finally {
      setCreatingCompany(false);
    }
  };
  const [templatePopoverOpen, setTemplatePopoverOpen] = useState(false);
  const [showProjectTemplateEditor, setShowProjectTemplateEditor] = useState(true);
  const [projectTemplateTasks, setProjectTemplateTasks] = useState<Array<{
    title: string;
    dependsOn: string;
    qcGate: boolean;
    evidenceRequired: boolean;
    status: string;
    estimatedHours: number;
    responsibleUserId?: string;
    reviewerUserId?: string;
  }>>([]);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [templateDetailsMap, setTemplateDetailsMap] = useState<Record<string, any>>({});
  const [workspaceUsers, setWorkspaceUsers] = useState<Array<{ id: number; name: string }>>([]);
  const [roleUserMap, setRoleUserMap] = useState<Record<string, string>>({});
  const [templateBriefValues, setTemplateBriefValues] = useState<Record<string, string>>({});

  useEffect(() => {
    apiClient("/auth/employees/")
      .then((res: any) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.results) ? res.results : [];
        setWorkspaceUsers(list.map((u: any) => ({ id: u.id, name: u.name || u.full_name || u.username || `User #${u.id}` })));
      })
      .catch(() => { });
  }, []);

  useEffect(() => {
    form.selectedTemplates.forEach((tid) => {
      if (!templateDetailsMap[tid]) {
        getTemplateDetail(tid)
          .then((detail) => setTemplateDetailsMap((prev) => ({ ...prev, [tid]: detail })))
          .catch(() => { });
      }
    });
  }, [form.selectedTemplates]);

  useEffect(() => {
    if (form.selectedTemplates.length === 0) return;
    const loaded: any[] = [];
    for (const tid of form.selectedTemplates) {
      const tpl = templateDetailsMap[tid];
      const tasks =
        (Array.isArray(tpl?.tasks) && tpl.tasks) ||
        (Array.isArray(tpl?.steps) && tpl.steps) ||
        (Array.isArray(tpl?.workflow_steps) && tpl.workflow_steps) ||
        [];
      tasks.forEach((t: any) => {
        loaded.push({
          title: t.title || t.name || "",
          dependsOn: t.depends_on ? String(t.depends_on) : "",
          qcGate: Boolean(t.is_gate),
          evidenceRequired: Boolean(t.required_evidence),
          status: t.status || "yet_to_start",
          estimatedHours: Number(t.estimated_hours) || 0,
        });
      });
    }
    if (loaded.length > 0) {
      setProjectTemplateTasks(loaded);
    }
  }, [form.selectedTemplates, templateDetailsMap]);
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [selectedExportProjects, setSelectedExportProjects] = useState<string[]>([]);
  const [exportSearch, setExportSearch] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  // Analytics
  const [masterAnalyticsOpen, setMasterAnalyticsOpen] = useState(false);
  const [masterAnalyticsData, setMasterAnalyticsData] = useState<any[]>([]);
  const [masterAnalyticsSearch, setMasterAnalyticsSearch] = useState("");
  const [masterAnalyticsSelected, setMasterAnalyticsSelected] = useState<string[]>([]);

  const [projectAnalyticsOpen, setProjectAnalyticsOpen] = useState(false);
  const [projectAnalyticsData, setProjectAnalyticsData] = useState<any>(null);
  const [projectAnalyticsName, setProjectAnalyticsName] = useState("");

  const navigate = useNavigate();
  const { token } = useAuth();

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const data = await getProjects({ search, status: filterStatus, page: currentPage, page_size: 10 });
      const rawProjects = data.results || (Array.isArray(data) ? data : []);
      const count = data.count !== undefined ? data.count : rawProjects.length;
      setTotalCount(count);

      // If backend returned unpaginated list, slice 10 items
      const paginatedList = data.results ? rawProjects : rawProjects.slice((currentPage - 1) * 10, currentPage * 10);

      setProjects(paginatedList.map((p: any) => ({
        id: p.id.toString(),
        name: p.name,
        description: p.description,
        status: p.status,
        progress: p.progress || 0,
        department: p.department || "",
        template_type: p.template_type || "blank",
        team: p.team || [],
        dueDate: p.dueDate,
        tasks: p.tasks || { total: 0, completed: 0 },
        imported_tasks: p.imported_tasks || [],
        created_by_name: p.created_by_name,
      })));
      setTotalPages(Math.max(1, Math.ceil(count / 10)));
    } catch (error) {
      console.error("Failed to fetch projects", error);
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const data = await getDepartments();
      setDepartments(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTemplates = async () => {
    try {
      const data = await getTemplates();
      setTemplates(data);
    } catch (e) { }
  };

  useEffect(() => {
    fetchTemplates();
    fetchDepartments();
  }, [token]);

  useEffect(() => {
    const delay = setTimeout(() => {
      fetchProjects();
    }, 300);
    return () => clearTimeout(delay);
  }, [token, currentPage, search, filterStatus]);

  const openCreate = () => {
    setEditProject(null);
    setForm({
      name: "",
      description: "",
      department: "Entire Organization",
      status: "planning",
      start_date: "",
      dueDate: "",
      delay_date: "",
      currency: "INR",
      reference_budget: "",
      template_type: "blank",
      selectedTemplates: [],
      target_audience: "",
      competition: "",
      company_account: null,
      custom_fields: [],
    });
    setNewFieldLabel("");
    setShowDialog(true);
  };

  const openEdit = (e: React.MouseEvent, p: any) => {
    e.stopPropagation();
    setEditProject(p);
    const brief = p.brief_data && typeof p.brief_data === "object" ? p.brief_data : {};
    const cfg = Array.isArray(p.custom_fields_config) ? p.custom_fields_config : [];
    const extras = cfg
      .filter((f: any) => !["target_audience", "competition", "project_description"].includes(f.key))
      .map((f: any) => ({ key: f.key, label: f.label || f.key, value: brief[f.key] || "" }));
    setForm({
      name: p.name,
      description: p.description,
      department: p.department,
      status: p.status,
      start_date: p.start_date || "",
      dueDate: p.dueDate || p.due_date || "",
      delay_date: p.delay_date || "",
      currency: p.currency || "INR",
      reference_budget: p.reference_budget ? String(p.reference_budget) : "",
      template_type: p.template_type || "blank",
      selectedTemplates: [],
      target_audience: brief.target_audience || "",
      competition: brief.competition || "",
      company_account: p.company_account?.id ?? p.company_account ?? null,
      custom_fields: extras,
    });
    setNewFieldLabel("");
    setShowDialog(true);
  };

  const addCustomField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (!key || form.custom_fields.some((f) => f.key === key)) return;
    setForm((prev) => ({
      ...prev,
      custom_fields: [...prev.custom_fields, { key, label, value: "" }],
    }));
    setNewFieldLabel("");
  };

  const toggleTemplateSelection = (templateId: string) => {
    setForm((prev) => {
      const exists = prev.selectedTemplates.includes(templateId);
      const next = exists
        ? prev.selectedTemplates.filter((id) => id !== templateId)
        : [...prev.selectedTemplates, templateId];
      return {
        ...prev,
        selectedTemplates: next,
        template_type: next.length === 0 ? "blank" : next[0],
      };
    });
  };

  const saveProject = async () => {
    if (!form.name.trim()) {
      toast.error("Project name is required");
      return;
    }

    try {
      const mergedTemplateBriefFields: any[] = [];
      const seenKeys = new Set(["project_description", "target_audience", "competition"]);
      form.selectedTemplates.forEach((tid) => {
        const det = templateDetailsMap[tid];
        (det?.dynamic_brief_fields || []).forEach((f: any) => {
          if (f?.key && !seenKeys.has(f.key)) {
            seenKeys.add(f.key);
            mergedTemplateBriefFields.push(f);
          }
        });
      });

      for (const f of mergedTemplateBriefFields) {
        if (f.required && !(templateBriefValues[f.key] || "").trim()) {
          toast.error(`Required brief field "${f.label || f.key}" must be filled.`);
          return;
        }
      }

      const customFieldsConfig = [
        { key: "project_description", label: "Project Description", type: "textarea" },
        { key: "target_audience", label: "Target Audience", type: "textarea" },
        { key: "competition", label: "Competition", type: "textarea" },
        ...mergedTemplateBriefFields,
        ...form.custom_fields.map((f) => ({ key: f.key, label: f.label, type: "textarea" })),
      ];
      const briefData: Record<string, string> = {
        project_description: form.description,
        target_audience: form.target_audience,
        competition: form.competition,
        ...templateBriefValues,
      };
      form.custom_fields.forEach((f) => {
        briefData[f.key] = f.value;
      });

      const payload: any = {
        name: form.name,
        description: form.description,
        department: form.department,
        status: form.status,
        template_type: form.template_type,
        currency: form.currency || "INR",
        custom_fields_config: customFieldsConfig,
        brief_data: briefData,
        company_account: form.company_account ?? null,
      };
      if (form.start_date) payload.start_date = form.start_date;
      if (form.dueDate) payload.dueDate = form.dueDate;
      if (form.delay_date) payload.delay_date = form.delay_date;
      if (form.reference_budget !== "") payload.reference_budget = Number(form.reference_budget);

      let savedProject;
      if (editProject) {
        savedProject = await updateProject(editProject.id, payload);
      } else {
        savedProject = await createProject(payload);
      }
      await loadCompanies();

      if (!editProject && (form.selectedTemplates.length > 0 || projectTemplateTasks.length > 0)) {
        try {
          if (projectTemplateTasks.length > 0) {
            for (const pt of projectTemplateTasks) {
              if (!pt.title.trim()) continue;
              await apiClient("/tasks/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  project: savedProject.id,
                  title: pt.title.trim(),
                  status: pt.status || "yet_to_start",
                  is_gate: pt.qcGate,
                  evidence_required: pt.evidenceRequired,
                  estimated_effort: pt.estimatedHours || 8,
                  ...(pt.responsibleUserId ? { assigned_to: Number(pt.responsibleUserId) } : {}),
                  ...(pt.reviewerUserId ? { reviewer: Number(pt.reviewerUserId) } : {}),
                }),
              });
            }
          } else {
            await importMultipleTemplates(form.selectedTemplates, savedProject.id, roleUserMap);
          }
        } catch (e: any) {
          console.error("Template import failed", e);
          toast.error(`Template import error: ${e.message}`);
        }
      }

      toast.success(`Project ${editProject ? 'updated' : 'created'} successfully`);
      fetchProjects();
      setShowDialog(false);
    } catch (err) {
      toast.error("Failed to save project");
    }
  };

  const deleteProject = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this project?")) return;

    try {
      await deleteProjectApi(id);
      toast.success("Project deleted");
      fetchProjects();
    } catch (err) {
      toast.error("Failed to delete project");
    }
  };

  const handleDuplicate = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await duplicateProject(id);
      toast.success("Project duplicated successfully");
      fetchProjects();
    } catch (err) {
      toast.error("Failed to duplicate project");
    }
  };

  const handleExport = async (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    try {
      await exportProject(project.id, project.name);
      toast.success("Project exported successfully");
    } catch (err) {
      toast.error("Failed to export project");
    }
  };

  const handleBulkExport = async () => {
    if (selectedExportProjects.length === 0) {
      toast.error("Please select at least one project");
      return;
    }
    try {
      setIsExporting(true);
      await exportProjectsExcel(selectedExportProjects);
      toast.success("Projects exported successfully");
      setShowExportDialog(false);
      setSelectedExportProjects([]);
    } catch (err) {
      toast.error("Failed to export projects");
    } finally {
      setIsExporting(false);
    }
  };

  const openMasterAnalytics = async () => {
    setMasterAnalyticsSearch("");
    setMasterAnalyticsSelected([]);
    setMasterAnalyticsOpen(true);
    try {
      const data = await getAllProjectsAnalytics();
      setMasterAnalyticsData(data);
    } catch (e) { console.error(e); }
  };

  const openProjectAnalytics = async (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    setProjectAnalyticsName(name);
    setProjectAnalyticsOpen(true);
    try {
      const data = await getProjectAnalytics(id);
      setProjectAnalyticsData(data);
    } catch (e) { console.error(e); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <FolderKanban className="h-6 w-6 text-primary" /> Projects
          </h1>
          <p className="text-muted-foreground mt-1">Track project progress, teams, and milestones</p>
        </div>
        <PermissionGuard requires="create">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-10 gap-1.5 px-4 text-sm font-medium shadow-sm" onClick={openMasterAnalytics}>
              <LineChartIcon className="h-4 w-4 text-primary" /> Analytics
            </Button>
            <Button variant="outline" className="h-10 gap-1.5 px-4 text-sm font-medium shadow-sm" onClick={() => { setSelectedExportProjects([]); setShowExportDialog(true); }}>
              <Download className="h-4 w-4" /> Download
            </Button>
            <FormBuilderButton entity="project" className="h-10 w-10 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-primary shadow-sm shrink-0" />
            <Button variant="outline" className="h-10 gap-1.5 px-4 text-sm font-medium shadow-sm" onClick={() => setClientModalOpen(true)}>
              <Plus className="h-4 w-4 text-primary" /> New Client
            </Button>
            <Button className="gradient-primary text-primary-foreground h-10 gap-1.5 px-4 text-sm font-semibold shadow-md hover:shadow-lg transition-all" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New Project
            </Button>
          </div>
        </PermissionGuard>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="inline-flex p-1 rounded-xl bg-muted/60 border border-border/60 shrink-0">
          <button
            type="button"
            onClick={() => { setViewMode("projects"); setSelectedClient(null); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === "projects" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
          >
            All Projects
          </button>
          <button
            type="button"
            onClick={() => { setViewMode("clients"); setSelectedClient(null); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === "clients" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
          >
            Client Accounts ({companies.length})
          </button>
        </div>
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/60">
          {[
            { value: "all", label: "All" },
            { value: "active", label: "Active" },
            { value: "on-hold", label: "Closed / Inactive" },
            { value: "completed", label: "Completed" },
            { value: "planning", label: "Planning" },
          ].map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => {
                setFilterStatus(cat.value);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${filterStatus === cat.value
                  ? "bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/70"
                }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === "clients" && !selectedClient ? (
        companies.length === 0 ? (
          <div className="text-center p-12 bg-card rounded-xl border border-dashed border-border shadow-sm">
            <FolderKanban className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-foreground">No client accounts yet</h3>
            <p className="text-muted-foreground mt-1">Click "+ New Client" to create your first client account.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {companies
              .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
              .map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClient(c)}
                  className="p-[1.5px] rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                >
                  <Card className="rounded-[14px] border-0 bg-white p-5 space-y-3 h-full">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base text-foreground">{c.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {c.contact_person_name || "No contact person"}
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-xs font-semibold">
                        {c.project_count ?? 0} Projects
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
                      <div>Email: {c.contact_email || "—"}</div>
                      <div>Phone: {c.contact_phone || "—"}</div>
                    </div>
                  </Card>
                </div>
              ))}
          </div>
        )
      ) : loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center p-12 bg-card rounded-xl border border-dashed border-border shadow-sm">
          <FolderKanban className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium text-foreground">No projects found</h3>
          <p className="text-muted-foreground mt-1">Create a new project to get started.</p>
        </div>
      ) : (
        <>
          {viewMode === "clients" && selectedClient && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border bg-muted/30 mb-4">
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => setSelectedClient(null)}>
                  ← Back
                </Button>
                <div>
                  <h2 className="font-bold text-base">{selectedClient.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {selectedClient.contact_person_name} • {selectedClient.contact_email || "No email"}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  openCreate();
                  setForm((prev) => ({ ...prev, company_account: selectedClient.id }));
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> New Project in {selectedClient.name}
              </Button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {(() => {
              const visibleProjects =
                viewMode === "clients" && selectedClient
                  ? clientProjects
                  : projects;
              if (viewMode === "clients" && selectedClient && visibleProjects.length === 0) {
                return (
                  <div className="col-span-full text-center p-10 bg-card rounded-xl border border-dashed border-border">
                    <p className="text-sm font-medium text-foreground">
                      No projects linked to {selectedClient.name} yet.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Click "+ New Project in {selectedClient.name}" above or edit an existing project to link it.
                    </p>
                  </div>
                );
              }
              return visibleProjects.map((project, idx) => (
              <div
                key={project.id}
                style={{ animationDelay: `${Math.min(idx * 50, 300)}ms` }}
                className="p-[1.5px] rounded-2xl bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer group animate-in fade-in slide-in-from-bottom-3"
                onClick={() => navigate(`/tasks/projects/${project.id}`)}
              >
                <Card
                  className="relative overflow-hidden rounded-[14px] border-0 bg-gradient-to-br from-white to-slate-50/80 h-full"
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-violet-500 to-indigo-400 opacity-75 group-hover:opacity-100 transition-opacity duration-300" />
                  <CardContent className="p-6 flex flex-col h-full">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-5">
                      <div className="flex-1 min-w-0 pr-4">
                        <h3 className="text-[15px] font-bold text-slate-800 group-hover:text-primary transition-colors">{project.name}</h3>
                        <p className="text-[11px] font-medium text-slate-400 mt-1 line-clamp-1">
                          {project.department || 'General'} &middot; {project.template_type === 'blank' ? 'Project' : project.template_type || 'Project'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={`${statusConfig[project.status]?.color || statusConfig['planning'].color} text-[10px] font-semibold border-0 bg-opacity-10 px-2.5 py-1 whitespace-nowrap flex items-center`}>
                          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${statusConfig[project.status]?.color?.replace('text-', 'bg-').replace('border-', 'bg-') || 'bg-slate-400'}`}></span>
                          {statusConfig[project.status]?.label || 'Planning'}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <PermissionGuard requires="edit">
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openEdit(e as any, project); }}>
                                Edit Project
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => openProjectAnalytics(e as any, project.id, project.name)}>
                                Analyze Project
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => handleDuplicate(e as any, project.id)}>
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => handleExport(e as any, project)}>
                                Export
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={(e) => deleteProject(e as any, project.id)}>
                                Delete
                              </DropdownMenuItem>
                            </PermissionGuard>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* 2x2 Grid */}
                    <div className="grid grid-cols-2 gap-y-5 gap-x-2 mb-6">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Access Scope</p>
                        <p className="text-xs font-semibold text-slate-700">{project.department || 'Execution'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Project Head</p>
                        <p className="text-xs font-semibold text-slate-700">{project.created_by_name || 'System'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Tasks</p>
                        <p className="text-xs font-semibold text-slate-700">{project.imported_tasks?.length || 0}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Timeline Status</p>
                        <p className="text-xs font-semibold text-slate-700">
                          {(() => {
                            if (!project.dueDate) return 'TBD';
                            if (['completed', 'closed', 'done'].includes(project.status.toLowerCase())) return 'Completed';

                            const due = new Date(project.dueDate);
                            const today = new Date();
                            due.setHours(0, 0, 0, 0);
                            today.setHours(0, 0, 0, 0);

                            const diffTime = due.getTime() - today.getTime();
                            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                            if (diffDays < 0) return <span className="text-red-500">{Math.abs(diffDays)} day{Math.abs(diffDays) === 1 ? '' : 's'} behind</span>;
                            if (diffDays === 0) return <span className="text-amber-500">Due today</span>;
                            return <span className="text-emerald-500">On Schedule</span>;
                          })()}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    {(() => {
                      const totalTasks = project.imported_tasks?.length || 0;
                      const completedTasks = project.imported_tasks?.filter((t: any) => ['completed', 'done', 'closed'].includes(t.status?.toLowerCase())).length || 0;
                      const progressValue = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

                      let progressColor = "bg-blue-600";
                      if (project.status === "completed") progressColor = "bg-blue-600";
                      else if (project.status === "on-hold" || project.status === "planning") progressColor = "bg-amber-500";
                      else if (project.status === "active") progressColor = "bg-emerald-500";
                      else progressColor = "bg-red-500";

                      return (
                        <div className="mb-6">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-1.5">
                            <span>Progress</span>
                            <span className="text-slate-700">{progressValue}%</span>
                          </div>
                          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${progressColor} rounded-full`} style={{ width: `${progressValue}%` }} />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="mt-auto">
                      {/* Date & Avatars row */}
                      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                          <Calendar className="h-3.5 w-3.5" />
                          {project.dueDate ? `Due ${project.dueDate}` : 'No Due Date'}
                        </div>

                        <div className="flex items-center gap-1">
                          {(() => {
                            const activeAssignees = new Map();
                            if (project.imported_tasks) {
                              project.imported_tasks.forEach((task: any) => {
                                if (task.assignee_detail) {
                                  activeAssignees.set(task.assignee_detail.id, task.assignee_detail.name);
                                }
                                if (task.assignees_detail) {
                                  task.assignees_detail.forEach((a: any) => activeAssignees.set(a.id, a.name));
                                }
                              });
                            }
                            const assigneesList = Array.from(activeAssignees.values());
                            const displayList = assigneesList.slice(0, 4);
                            const remaining = assigneesList.length - 4;

                            return (
                              <>
                                {displayList.map((name: any, idx) => {
                                  const initials = name.split(" ").map((n: string) => n[0]).join("").substring(0, 2).toUpperCase();
                                  return (
                                    <div key={idx} className="h-5 w-5 rounded flex items-center justify-center bg-blue-50 text-blue-500 text-[8px] font-bold">
                                      {initials}
                                    </div>
                                  );
                                })}
                                {remaining > 0 && (
                                  <div className="h-5 w-5 rounded flex items-center justify-center bg-slate-50 text-slate-400 text-[8px] font-bold">
                                    +{remaining}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Status Counts row */}
                      <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-100">
                        {(() => {
                          const counts: Record<string, number> = {
                            planning: 0, open: 0, pending: 0, review: 0, completed: 0, closed: 0
                          };
                          if (project.imported_tasks) {
                            project.imported_tasks.forEach((t: any) => {
                              const status = getMappedStatus(t.status, DEFAULT_COLUMNS);
                              if (counts[status] === undefined) {
                                counts[status] = 0;
                              }
                              counts[status]++;
                            });
                          }

                          return Object.entries(counts).map(([statusId, count]) => {
                            const defaultCol = DEFAULT_COLUMNS.find(c => c.id === statusId);
                            const title = defaultCol ? defaultCol.title : statusId.charAt(0).toUpperCase() + statusId.slice(1).replace(/_/g, ' ');
                            const color = defaultCol ? defaultCol.color : "bg-slate-500";
                            return (
                              <div key={statusId} className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 min-w-[80px] justify-center shadow-sm">
                                <span className={`w-2 h-2 rounded-full ${color}`}></span>
                                <span className="text-[11px] font-semibold text-slate-700 hidden sm:inline">{title}</span>
                                <span className="text-xs font-bold text-slate-900 ml-auto">{count}</span>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ));
            })()}
          </div>
        </>
      )}

      <Dialog open={clientModalOpen} onOpenChange={setClientModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Client Account</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium">Company / Client Name *</Label>
              <Input
                value={companyNameInput}
                onChange={(e) => setCompanyNameInput(e.target.value)}
                placeholder="e.g. Acme Corp"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Person Name</Label>
              <Input
                value={contactPersonInput}
                onChange={(e) => setContactPersonInput(e.target.value)}
                placeholder="e.g. John Doe"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Email</Label>
              <Input
                type="email"
                value={contactEmailInput}
                onChange={(e) => setContactEmailInput(e.target.value)}
                placeholder="john@acme.com"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Phone</Label>
              <Input
                value={contactPhoneInput}
                onChange={(e) => setContactPhoneInput(e.target.value)}
                placeholder="+91 9876543210"
              />
            </div>
            {closeMatchingCompanies.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
                <p className="font-medium">
                  {matchedExistingCompany
                    ? `A client account named "${matchedExistingCompany.name}" already exists.`
                    : "Similar client accounts found:"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {closeMatchingCompanies.map((c) => (
                    <Badge key={c.id} variant="outline" className="bg-background text-xs">
                      {c.name} ({c.project_count ?? 0} projects)
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClientModalOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              disabled={!companyNameInput.trim() || !!matchedExistingCompany || creatingCompany}
              onClick={async () => {
                await handleCreateAndLinkCompany();
                setClientModalOpen(false);
                setViewMode("clients");
              }}
            >
              {creatingCompany ? "Creating..." : "Create Client Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 pt-4 border-t border-border">
          <p className="text-sm text-muted-foreground font-medium">
            Showing <span className="font-bold text-foreground">{projects.length === 0 ? 0 : (currentPage - 1) * 10 + 1}</span> to{" "}
            <span className="font-bold text-foreground">{Math.min(currentPage * 10, totalCount)}</span> of{" "}
            <span className="font-bold text-foreground">{totalCount}</span> projects (10 per page)
          </p>
          <PagedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            className="border-t-0 mt-0 py-0"
          />
        </div>
      )}

      <Dialog open={clientModalOpen} onOpenChange={setClientModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Client Account</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium">Company / Client Name *</Label>
              <Input
                value={companyNameInput}
                onChange={(e) => setCompanyNameInput(e.target.value)}
                placeholder="e.g. Acme Corp"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Person Name</Label>
              <Input
                value={contactPersonInput}
                onChange={(e) => setContactPersonInput(e.target.value)}
                placeholder="e.g. John Doe"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Email</Label>
              <Input
                type="email"
                value={contactEmailInput}
                onChange={(e) => setContactEmailInput(e.target.value)}
                placeholder="john@acme.com"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Contact Phone</Label>
              <Input
                value={contactPhoneInput}
                onChange={(e) => setContactPhoneInput(e.target.value)}
                placeholder="+91 9876543210"
              />
            </div>
            {closeMatchingCompanies.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
                <p className="font-medium">
                  {matchedExistingCompany
                    ? `A client account named "${matchedExistingCompany.name}" already exists.`
                    : "Similar client accounts found:"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {closeMatchingCompanies.map((c) => (
                    <Badge key={c.id} variant="outline" className="bg-background text-xs">
                      {c.name} ({c.project_count ?? 0} projects)
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClientModalOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              disabled={!companyNameInput.trim() || !!matchedExistingCompany || creatingCompany}
              onClick={async () => {
                await handleCreateAndLinkCompany();
                setClientModalOpen(false);
                setViewMode("clients");
              }}
            >
              {creatingCompany ? "Creating..." : "Create Client Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rich Configurable Create / Edit Project Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-3xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="px-6 pt-6 pb-4 border-b bg-muted/20">
            <DialogTitle className="text-xl font-bold text-foreground">
              {editProject ? "Edit Project Configuration" : "Create New Project"}
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Configure schedule, access scope, reference budget, and optional multi-template workflows.
              A unique Project ID (e.g., <span className="font-mono">PRJ-YYYY-XXXX</span>) is assigned automatically.
            </p>
          </DialogHeader>

          <div className="px-6 py-5 space-y-6 overflow-y-auto flex-1">
            {/* Section 1: Project Identity */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">1. Project Identity</p>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Project Name <span className="text-destructive">*</span></Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter a clear project name"
                  className="bg-muted/50"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Description</Label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="High-level goals, scope, and deliverables"
                  className="bg-muted/50"
                />
              </div>

              {/* Company / Client Account */}
              <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Company / Client Account
                  </Label>
                  {form.company_account && (
                    <span className="text-[11px] font-medium text-emerald-600">
                      Linked: {companies.find((c) => c.id === form.company_account)?.name || `#${form.company_account}`}
                    </span>
                  )}
                </div>

                {companies.length > 0 && (
                  <Select
                    value={form.company_account ? String(form.company_account) : "none"}
                    onValueChange={(v) =>
                      setForm({ ...form, company_account: v === "none" ? null : Number(v) })
                    }
                  >
                    <SelectTrigger className="bg-background h-9 text-xs">
                      <SelectValue placeholder="Select existing company account (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Company Account</SelectItem>
                      {companies.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name} ({c.project_count ?? 0} projects)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <Input
                    value={companyNameInput}
                    onChange={(e) => setCompanyNameInput(e.target.value)}
                    placeholder="New Company Name"
                    className="bg-background h-8 text-xs"
                  />
                  <Input
                    value={contactPersonInput}
                    onChange={(e) => setContactPersonInput(e.target.value)}
                    placeholder="Contact Person Name"
                    className="bg-background h-8 text-xs"
                  />
                  <Input
                    type="email"
                    value={contactEmailInput}
                    onChange={(e) => setContactEmailInput(e.target.value)}
                    placeholder="Contact Email"
                    className="bg-background h-8 text-xs"
                  />
                  {projectFieldCfg.isVisible("contact_phone") && (
                    <Input
                      value={contactPhoneInput}
                      onChange={(e) => setContactPhoneInput(e.target.value)}
                      required={projectFieldCfg.isMandatory("contact_phone")}
                      placeholder={
                        projectFieldCfg.isMandatory("contact_phone")
                          ? `${projectFieldCfg.getLabel("contact_phone", "Contact Phone")} *`
                          : projectFieldCfg.getLabel("contact_phone", "Contact Phone")
                      }
                      className="bg-background h-8 text-xs"
                    />
                  )}
                </div>

                {closeMatchingCompanies.length > 0 ? (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                    <p className="font-medium">
                      {matchedExistingCompany
                        ? `Account "${matchedExistingCompany.name}" already exists. Do you want to add this project to it?`
                        : "Similar client accounts found — select one to link this project:"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {closeMatchingCompanies.map((c) => (
                        <Button
                          key={c.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs bg-background"
                          onClick={() => {
                            setForm({ ...form, company_account: c.id });
                            setCompanyNameInput("");
                          }}
                        >
                          Link to {c.name} ({c.project_count ?? 0})
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  companyNameInput.trim() && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 text-xs"
                      disabled={creatingCompany}
                      onClick={handleCreateAndLinkCompany}
                    >
                      {creatingCompany ? "Creating..." : "Create & Link Company Account"}
                    </Button>
                  )
                )}
              </div>
            </div>

            <ConfiguredFieldsRenderer entity="project" sectionId="proj_identity" />

            {/* Section 2: Schedule & Access Scope */}
            <div className="space-y-3 pt-4 border-t">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">2. Schedule & Governance</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Access Scope</Label>
                  <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Select access scope" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Entire Organization">Entire Organization</SelectItem>
                      {departments.map(d => (
                        <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Project["status"] })}>
                    <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planning">Planning</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="on-hold">On Hold</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Start Date</Label>
                  <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="bg-muted/50" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Target Due Date</Label>
                  <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="bg-muted/50" />
                </div>
              </div>
            </div>

            {/* Section 3: Reference Budget */}
            <div className="space-y-3 pt-4 border-t">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">3. Budget Reference (Optional)</p>
                <span className="text-[11px] text-muted-foreground">Actual cost auto-calculates from CTC + approved tools</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Currency</Label>
                  <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
                    <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                      <SelectItem value="GBP">GBP (£)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label className="text-sm font-medium">Reference Budget (Target Comparison Only)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.reference_budget}
                    onChange={(e) => setForm({ ...form, reference_budget: e.target.value })}
                    placeholder="e.g., 500000 (leave blank for dynamic estimate only)"
                    className="bg-muted/50"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Configurable Summary Fields */}
            <div className="space-y-3 pt-4 border-t">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">4. Configurable Summary & Brief Fields</p>
                <span className="text-[11px] text-muted-foreground">Shown as dynamic cards in Project Summary</span>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Target Audience</Label>
                <textarea
                  rows={2}
                  value={form.target_audience}
                  onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                  placeholder="Describe the primary target audience, segments, or personas..."
                  className="w-full rounded-md border border-input bg-muted/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Competition</Label>
                <textarea
                  rows={2}
                  value={form.competition}
                  onChange={(e) => setForm({ ...form, competition: e.target.value })}
                  placeholder="List key competitors, positioning, and differentiation..."
                  className="w-full rounded-md border border-input bg-muted/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              {form.custom_fields.map((cf, idx) => (
                <div key={cf.key} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">{cf.label}</Label>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, custom_fields: prev.custom_fields.filter((_, i) => i !== idx) }))}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      Remove
                    </button>
                  </div>
                  <Input
                    value={cf.value}
                    onChange={(e) => {
                      const next = [...form.custom_fields];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setForm({ ...form, custom_fields: next });
                    }}
                    placeholder={`Enter ${cf.label.toLowerCase()}...`}
                    className="bg-muted/50"
                  />
                </div>
              ))}
              <ConfiguredFieldsRenderer entity="project" />
              <div className="flex items-center gap-2 pt-1">
                <Input
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomField(); } }}
                  placeholder="Add custom field (e.g., Brand Guidelines, Objectives)"
                  className="h-8 text-xs bg-muted/40"
                />
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs shrink-0" onClick={addCustomField}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Field
                </Button>
              </div>
            </div>

            {/* Section 5: Searchable Multi-Select Workflow Templates */}
            {!editProject && (
              <div className="space-y-3 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">5. Workflow Templates (Search & Multi-Select)</p>
                  <Badge variant="outline" className="text-[10px]">
                    {form.selectedTemplates.length === 0 ? "Blank Project" : `${form.selectedTemplates.length} selected`}
                  </Badge>
                </div>

                <Popover open={templatePopoverOpen} onOpenChange={setTemplatePopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={templatePopoverOpen}
                      className="w-full justify-between bg-muted/50 font-normal"
                    >
                      <span className="truncate text-sm">
                        {form.selectedTemplates.length === 0
                          ? "Search and select one or more templates..."
                          : `${form.selectedTemplates.length} template(s) selected`}
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-[var(--radix-popover-trigger-width)] p-0"
                    align="start"
                    onWheel={(e) => e.stopPropagation()}
                  >
                    <Command>
                      <CommandInput placeholder="Search templates..." />
                      <CommandList className="max-h-56 overflow-y-auto" onWheel={(e) => e.stopPropagation()}>
                        <CommandEmpty>No templates found.</CommandEmpty>
                        <CommandGroup>
                          {templates.map((t) => {
                            const tid = t.id.toString();
                            const isSelected = form.selectedTemplates.includes(tid);
                            return (
                              <CommandItem
                                key={t.id}
                                value={`${t.title} ${t.id}`}
                                onSelect={() => toggleTemplateSelection(tid)}
                                className="flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Check className={`h-4 w-4 shrink-0 ${isSelected ? "opacity-100 text-primary" : "opacity-0"}`} />
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium truncate">{t.title}</p>
                                    <p className="text-[10px] text-muted-foreground">
                                      {t.estimated_tasks || 0} tasks • v{t.version || 1}
                                    </p>
                                  </div>
                                </div>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>

                {form.selectedTemplates.length > 0 && (
                  <div className="mt-2 space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1.5"
                      onClick={async () => {
                        if (!showProjectTemplateEditor && projectTemplateTasks.length === 0) {
                          const loaded: any[] = [];
                          for (const tid of form.selectedTemplates) {
                            let tpl = templateDetailsMap[tid] || templates.find((x: any) => String(x.id) === String(tid));
                            if (!tpl || (!tpl.tasks && !tpl.steps && !tpl.workflow_steps)) {
                              try {
                                tpl = await getTemplateDetail(tid);
                              } catch {
                                // keep fallback
                              }
                            }
                            const tasks =
                              (Array.isArray(tpl?.tasks) && tpl.tasks) ||
                              (Array.isArray(tpl?.steps) && tpl.steps) ||
                              (Array.isArray(tpl?.workflow_steps) && tpl.workflow_steps) ||
                              [];
                            tasks.forEach((t: any) => {
                              loaded.push({
                                title: t.title || t.name || "",
                                dependsOn: t.depends_on ? String(t.depends_on) : "",
                                qcGate: Boolean(t.is_gate),
                                evidenceRequired: Boolean(t.required_evidence),
                                status: t.status || "yet_to_start",
                                estimatedHours: Number(t.estimated_hours) || 0,
                              });
                            });
                          }
                          setProjectTemplateTasks(loaded);
                        }
                        setShowProjectTemplateEditor((v) => !v);
                      }}
                    >
                      <Edit className="h-3.5 w-3.5 text-primary" />
                      {showProjectTemplateEditor ? "Hide Template Customizer" : "Configure Template Tasks (Project Only)"}
                    </Button>
                    {showProjectTemplateEditor && (
                      <div className="p-3.5 rounded-xl border bg-muted/20 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">Workflow Steps for This Project</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-7 text-xs"
                            onClick={() =>
                              setProjectTemplateTasks((prev) => [
                                ...prev,
                                {
                                  title: "",
                                  dependsOn: "",
                                  qcGate: false,
                                  evidenceRequired: false,
                                  status: "yet_to_start",
                                  estimatedHours: 8,
                                },
                              ])
                            }
                          >
                            + Add Step
                          </Button>
                        </div>
                        {projectTemplateTasks.map((pt, idx) => (
                          <div key={idx} className="p-3 rounded-xl border bg-background space-y-2.5">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-muted text-[11px] font-mono font-semibold">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <Input
                                value={pt.title}
                                onChange={(e) => {
                                  const next = [...projectTemplateTasks];
                                  next[idx] = { ...next[idx], title: e.target.value };
                                  setProjectTemplateTasks(next);
                                }}
                                placeholder="Step title"
                                className="h-8 text-xs flex-1"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setProjectTemplateTasks((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-xs text-destructive px-1.5"
                              >
                                ×
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <select
                                value={pt.responsibleUserId || ""}
                                onChange={(e) => {
                                  const next = [...projectTemplateTasks];
                                  next[idx] = { ...next[idx], responsibleUserId: e.target.value };
                                  setProjectTemplateTasks(next);
                                }}
                                className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">Responsible Person (Any)...</option>
                                {workspaceUsers.map((u) => (
                                  <option key={u.id} value={String(u.id)}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={pt.reviewerUserId || ""}
                                onChange={(e) => {
                                  const next = [...projectTemplateTasks];
                                  next[idx] = { ...next[idx], reviewerUserId: e.target.value };
                                  setProjectTemplateTasks(next);
                                }}
                                className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">Reviewer (Optional)...</option>
                                {workspaceUsers.map((u) => (
                                  <option key={u.id} value={String(u.id)}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={pt.dependsOn}
                                onChange={(e) => {
                                  const next = [...projectTemplateTasks];
                                  next[idx] = { ...next[idx], dependsOn: e.target.value };
                                  setProjectTemplateTasks(next);
                                }}
                                className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">Starts Immediately (No Dependency)</option>
                                {projectTemplateTasks.map((other, oIdx) =>
                                  oIdx !== idx ? (
                                    <option key={oIdx} value={String(oIdx + 1)}>
                                      Depends on {String(oIdx + 1).padStart(2, "0")} ({other.title || "Step"})
                                    </option>
                                  ) : null
                                )}
                              </select>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={pt.qcGate}
                                  onChange={(e) => {
                                    const next = [...projectTemplateTasks];
                                    next[idx] = { ...next[idx], qcGate: e.target.checked };
                                    setProjectTemplateTasks(next);
                                  }}
                                />
                                <span>QC Gate</span>
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={pt.evidenceRequired}
                                  onChange={(e) => {
                                    const next = [...projectTemplateTasks];
                                    next[idx] = { ...next[idx], evidenceRequired: e.target.checked };
                                    setProjectTemplateTasks(next);
                                  }}
                                />
                                <span>Evidence Required</span>
                              </label>
                              <select
                                value={pt.status}
                                onChange={(e) => {
                                  const next = [...projectTemplateTasks];
                                  next[idx] = { ...next[idx], status: e.target.value };
                                  setProjectTemplateTasks(next);
                                }}
                                className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="yet_to_start">Yet to Start</option>
                                <option value="open">Open</option>
                                <option value="in_progress">In Progress</option>
                                <option value="in_review">In Review</option>
                                <option value="completed">Completed</option>
                              </select>
                              <div className="inline-flex items-center gap-1">
                                <span className="text-muted-foreground">Est. Hrs:</span>
                                <Input
                                  type="number"
                                  min={0}
                                  value={pt.estimatedHours}
                                  onChange={(e) => {
                                    const next = [...projectTemplateTasks];
                                    next[idx] = { ...next[idx], estimatedHours: Number(e.target.value) || 0 };
                                    setProjectTemplateTasks(next);
                                  }}
                                  className="h-7 w-16 text-xs"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {form.selectedTemplates.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {form.selectedTemplates.map((tid) => {
                        const tpl = templates.find((t) => t.id.toString() === tid);
                        return (
                          <Badge key={tid} variant="secondary" className="gap-1.5 pr-1.5 py-1 text-xs">
                            {tpl?.title || `Template #${tid}`}
                            <button
                              type="button"
                              onClick={() => toggleTemplateSelection(tid)}
                              className="rounded-full hover:bg-muted p-0.5"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        );
                      })}
                    </div>

                    {/* Dynamic Brief Fields from Selected Templates */}
                    {(() => {
                      const fields: any[] = [];
                      const seen = new Set(["project_description", "target_audience", "competition"]);
                      form.selectedTemplates.forEach((tid) => {
                        (templateDetailsMap[tid]?.dynamic_brief_fields || []).forEach((f: any) => {
                          if (f?.key && !seen.has(f.key)) {
                            seen.add(f.key);
                            fields.push(f);
                          }
                        });
                      });
                      if (fields.length === 0) return null;
                      return (
                        <div className="p-3.5 rounded-xl border bg-muted/20 space-y-2.5">
                          <p className="text-xs font-semibold text-primary">Template Dynamic Brief Fields</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {fields.map((f: any) => (
                              <div key={f.key} className="space-y-1">
                                <Label className="text-xs font-medium">
                                  {f.label || f.key} {f.required && <span className="text-destructive">*</span>}
                                </Label>
                                <Input
                                  type={f.type === "date" ? "date" : "text"}
                                  value={templateBriefValues[f.key] || ""}
                                  onChange={(e) => setTemplateBriefValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                                  placeholder={`Enter ${f.label || f.key}...`}
                                  className="h-8 text-xs bg-background"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Dynamic Role-to-User Mapping */}
                    {(() => {
                      const roles = new Set<string>();
                      form.selectedTemplates.forEach((tid) => {
                        (templateDetailsMap[tid]?.template_tasks || []).forEach((t: any) => {
                          if (t.assignee_role) roles.add(t.assignee_role);
                          if (t.reviewer_role) roles.add(t.reviewer_role);
                        });
                      });
                      const roleList = Array.from(roles);
                      if (roleList.length === 0) return null;
                      return (
                        <div className="p-3.5 rounded-xl border bg-muted/20 space-y-2.5">
                          <p className="text-xs font-semibold text-primary">Dynamic Role-to-User Assignment</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {roleList.map((roleName) => (
                              <div key={roleName} className="space-y-1">
                                <Label className="text-xs font-medium">{roleName}</Label>
                                <Select
                                  value={roleUserMap[roleName] || ""}
                                  onValueChange={(val) => setRoleUserMap((prev) => ({ ...prev, [roleName]: val }))}
                                >
                                  <SelectTrigger className="h-8 text-xs bg-background">
                                    <SelectValue placeholder="Assign user..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {workspaceUsers.map((u) => (
                                      <SelectItem key={u.id} value={String(u.id)}>
                                        {u.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/20">
            <DialogClose asChild><Button variant="outline" className="px-5">Cancel</Button></DialogClose>
            <Button className="gradient-primary text-primary-foreground px-6" onClick={saveProject}>
              {editProject ? "Save Changes" : "Create Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="sm:max-w-md p-6 flex flex-col max-h-[85vh]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
              <Download className="h-5 w-5 text-primary" /> Export Projects
            </DialogTitle>
          </DialogHeader>

          <div className="mt-4 relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search projects to export..."
              value={exportSearch}
              onChange={(e) => setExportSearch(e.target.value)}
              className="pl-9 bg-muted/50"
            />
          </div>

          <div className="space-y-4 mt-4 overflow-y-auto pr-2 flex-1 min-h-[200px]">
            <div className="flex items-center space-x-2 mb-4 pb-2 border-b sticky top-0 bg-background z-10 pt-1">
              <Checkbox
                id="select-all-export"
                checked={selectedExportProjects.length === projects.filter(p => p.name.toLowerCase().includes(exportSearch.toLowerCase())).length && projects.filter(p => p.name.toLowerCase().includes(exportSearch.toLowerCase())).length > 0}
                onCheckedChange={(checked) => {
                  const filtered = projects.filter(p => p.name.toLowerCase().includes(exportSearch.toLowerCase()));
                  if (checked) {
                    const newSelected = new Set([...selectedExportProjects, ...filtered.map(p => p.id)]);
                    setSelectedExportProjects(Array.from(newSelected));
                  } else {
                    const filteredIds = new Set(filtered.map(p => p.id));
                    setSelectedExportProjects(selectedExportProjects.filter(id => !filteredIds.has(id)));
                  }
                }}
              />
              <label htmlFor="select-all-export" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                Select All
              </label>
            </div>
            {projects.filter(p => p.name.toLowerCase().includes(exportSearch.toLowerCase())).map(p => (
              <div key={p.id} className="flex items-center space-x-2">
                <Checkbox
                  id={`project-export-${p.id}`}
                  checked={selectedExportProjects.includes(p.id)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedExportProjects([...selectedExportProjects, p.id]);
                    } else {
                      setSelectedExportProjects(selectedExportProjects.filter(id => id !== p.id));
                    }
                  }}
                />
                <label htmlFor={`project-export-${p.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                  {p.name}
                </label>
              </div>
            ))}
            {projects.filter(p => p.name.toLowerCase().includes(exportSearch.toLowerCase())).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No projects found.</p>
            )}
          </div>
          <DialogFooter className="mt-6 pt-4 border-t">
            <DialogClose asChild>
              <Button variant="outline" className="px-5">Cancel</Button>
            </DialogClose>
            <Button
              className="gradient-primary text-primary-foreground px-6 gap-2"
              onClick={handleBulkExport}
              disabled={selectedExportProjects.length === 0 || isExporting}
            >
              {isExporting ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Download className="h-4 w-4" />}
              {isExporting ? "Exporting..." : "Download Excel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Master Analytics Modal */}
      <Dialog open={masterAnalyticsOpen} onOpenChange={setMasterAnalyticsOpen}>
        <DialogContent className="sm:max-w-6xl p-0 overflow-hidden flex flex-col h-[85vh]">
          <DialogHeader className="px-6 py-4 border-b border-slate-100 shrink-0">
            <DialogTitle className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <LineChartIcon className="h-6 w-6 text-indigo-500" /> Global Project Analytics
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar for Project Selection */}
            <div className="w-80 border-r border-slate-100 bg-slate-50/50 flex flex-col h-full">
              <div className="p-4 border-b border-slate-100">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search projects..."
                    className="pl-9 bg-white border-slate-200 focus-visible:ring-indigo-500"
                    value={masterAnalyticsSearch}
                    onChange={(e) => setMasterAnalyticsSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="p-4 flex-1 overflow-y-auto custom-scrollbar">
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Select Projects</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 px-2"
                    onClick={() => {
                      if (masterAnalyticsSelected.length === masterAnalyticsData.length) {
                        setMasterAnalyticsSelected([]);
                      } else {
                        setMasterAnalyticsSelected(masterAnalyticsData.map(p => p.id.toString()));
                      }
                    }}
                  >
                    {masterAnalyticsSelected.length === masterAnalyticsData.length ? 'Deselect All' : 'Select All'}
                  </Button>
                </div>
                <div className="space-y-1.5">
                  {masterAnalyticsData
                    .filter(p => p.projectName.toLowerCase().includes(masterAnalyticsSearch.toLowerCase()))
                    .map(p => (
                      <label
                        key={p.id}
                        className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors border ${masterAnalyticsSelected.includes(p.id.toString()) ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-transparent hover:border-slate-200 hover:bg-slate-100'}`}
                      >
                        <Checkbox
                          checked={masterAnalyticsSelected.includes(p.id.toString())}
                          onCheckedChange={(c) => {
                            if (c) setMasterAnalyticsSelected(prev => [...prev, p.id.toString()]);
                            else setMasterAnalyticsSelected(prev => prev.filter(id => id !== p.id.toString()));
                          }}
                          className="data-[state=checked]:bg-indigo-500 data-[state=checked]:border-indigo-500"
                        />
                        <span className={`text-sm font-medium ${masterAnalyticsSelected.includes(p.id.toString()) ? 'text-indigo-900' : 'text-slate-700'}`}>{p.projectName}</span>
                      </label>
                    ))}
                  {masterAnalyticsData.filter(p => p.projectName.toLowerCase().includes(masterAnalyticsSearch.toLowerCase())).length === 0 && (
                    <div className="text-center py-8 text-slate-400 text-sm">No projects found.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Chart Area */}
            <div className="flex-1 p-6 bg-white flex flex-col h-full overflow-hidden">
              {masterAnalyticsSelected.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                    <LineChartIcon className="h-10 w-10 text-slate-300" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-700 mb-2">No Projects Selected</h3>
                  <p className="text-slate-500 text-sm max-w-md">Please select one or more projects from the list on the left to view their detailed graphical analytics.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-500">Task Breakdown</h3>
                    <div className="flex items-center gap-5 text-sm font-semibold bg-slate-50/80 backdrop-blur-md px-5 py-2 rounded-full border border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-2"><div className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-orange-500 to-orange-300 shadow-sm"></div> Open</div>
                      <div className="flex items-center gap-2"><div className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-blue-600 to-blue-400 shadow-sm"></div> In Progress</div>
                      <div className="flex items-center gap-2"><div className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-emerald-500 to-emerald-300 shadow-sm"></div> Completed</div>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={masterAnalyticsData.filter(p => masterAnalyticsSelected.includes(p.id.toString()))}
                        margin={{ top: 30, right: 30, left: 0, bottom: 40 }}
                        maxBarSize={48}
                      >
                        <defs>
                          <linearGradient id="colorOpen" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#fdba74" stopOpacity={1} />
                            <stop offset="100%" stopColor="#f97316" stopOpacity={1} />
                          </linearGradient>
                          <linearGradient id="colorInProgress" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#93c5fd" stopOpacity={1} />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={1} />
                          </linearGradient>
                          <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6ee7b7" stopOpacity={1} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={1} />
                          </linearGradient>
                          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.15" />
                          </filter>
                        </defs>
                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                        <XAxis
                          dataKey="projectName"
                          stroke="#94a3b8"
                          fontSize={13}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: '#64748b', fontWeight: 600 }}
                          dy={15}
                        />
                        <YAxis
                          stroke="#94a3b8"
                          fontSize={13}
                          tickLine={false}
                          axisLine={false}
                          allowDecimals={false}
                          tick={{ fill: '#64748b', fontWeight: 500 }}
                          dx={-15}
                        />
                        <Tooltip
                          cursor={{ fill: '#f1f5f9', opacity: 0.5 }}
                          contentStyle={{
                            borderRadius: '16px',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
                            padding: '16px',
                            backgroundColor: 'rgba(255, 255, 255, 0.9)',
                            backdropFilter: 'blur(8px)'
                          }}
                          itemStyle={{ fontSize: '14px', fontWeight: 600, padding: '2px 0' }}
                          labelStyle={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: '0 0 10px 0', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}
                        />
                        <Bar dataKey="open" name="Open" stackId="a" fill="url(#colorOpen)" radius={[0, 0, 4, 4]} animationDuration={1500} animationEasing="ease-out" filter="url(#shadow)" />
                        <Bar dataKey="inProgress" name="In Progress" stackId="a" fill="url(#colorInProgress)" radius={[0, 0, 0, 0]} animationDuration={1500} animationEasing="ease-out" />
                        <Bar dataKey="completed" name="Completed" stackId="a" fill="url(#colorCompleted)" radius={[6, 6, 0, 0]} animationDuration={1500} animationEasing="ease-out" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Project Analytics Modal */}
      <Dialog open={projectAnalyticsOpen} onOpenChange={setProjectAnalyticsOpen}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
              <LineChartIcon className="h-5 w-5 text-primary" /> {projectAnalyticsName} - Analysis
            </DialogTitle>
          </DialogHeader>
          {projectAnalyticsData && (
            <div className="flex flex-col items-center justify-center mt-4 space-y-6">
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Open', value: projectAnalyticsData.open, color: '#f59e0b' },
                        { name: 'In Progress', value: projectAnalyticsData.inProgress, color: '#3b82f6' },
                        { name: 'Completed', value: projectAnalyticsData.completed, color: '#10b981' }
                      ].filter(d => d.value > 0)}
                      cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value"
                    >
                      {
                        [
                          { name: 'Open', value: projectAnalyticsData.open, color: '#f59e0b' },
                          { name: 'In Progress', value: projectAnalyticsData.inProgress, color: '#3b82f6' },
                          { name: 'Completed', value: projectAnalyticsData.completed, color: '#10b981' }
                        ].filter(d => d.value > 0).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))
                      }
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-4 w-full justify-center">
                <div className="flex flex-col items-center bg-slate-50 p-3 rounded-lg border border-slate-100 min-w-[80px]">
                  <span className="text-xs font-semibold text-slate-500">Open</span>
                  <span className="text-lg font-bold text-amber-500">{projectAnalyticsData.open}</span>
                </div>
                <div className="flex flex-col items-center bg-slate-50 p-3 rounded-lg border border-slate-100 min-w-[80px]">
                  <span className="text-xs font-semibold text-slate-500">In Progress</span>
                  <span className="text-lg font-bold text-blue-500">{projectAnalyticsData.inProgress}</span>
                </div>
                <div className="flex flex-col items-center bg-slate-50 p-3 rounded-lg border border-slate-100 min-w-[80px]">
                  <span className="text-xs font-semibold text-slate-500">Completed</span>
                  <span className="text-lg font-bold text-emerald-500">{projectAnalyticsData.completed}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
