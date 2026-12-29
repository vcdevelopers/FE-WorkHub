import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Filter,
  Star,
  Download,
  LayoutTemplate,
  CheckCircle2,
  Users,
  Clock,
  ArrowRight,
  Plus,
  Copy,
  Trash2,
  Edit,
  FileSpreadsheet,
  Briefcase,
  GraduationCap,
  Code,
  Palette,
  Camera,
  DollarSign,
  Megaphone,
  Headphones,
  User,
  Target,
  Zap,
  CheckSquare,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ConfiguredFieldsRenderer } from "@/components/shared/ConfiguredFieldsRenderer";
import { FormBuilderButton } from "@/components/shared/FormBuilderButton";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProjectTemplate } from "@/types/tasks";
import { useAuth } from "@/context/AuthContext";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { API_BASE } from "@/config";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PagedPagination } from "@/components/ui/PagedPagination";
import { Switch } from "@/components/ui/switch";
import { getRBACRoles, getTemplateDetail, updateTemplate, publishTemplate, createTemplateVersion } from "@/api/projects";
import { ArrowUp, ArrowDown, ShieldCheck, GitBranch } from "lucide-react";

const categoryIcons: Record<string, any> = {
  "Team Management": Users, "Productivity": Zap, "Business": Briefcase,
  "Education": GraduationCap, "Project Management": Target, "Engineering": Code,
  "Design": Palette, "Creative": Camera, "Finance": DollarSign,
  "Marketing": Megaphone, "Support": Headphones, "Personal": User,
};

const categories = [
  "All", "Team Management", "Productivity", "Business", "Education",
  "Project Management", "Engineering", "Design", "Creative",
  "Finance", "Marketing", "Support", "Personal",
];

export default function TemplateMarketplace() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  const [tab, setTab] = useState("marketplace");
  const [myTemplates, setMyTemplates] = useState<ProjectTemplate[]>([]);
  const [backendTemplates, setBackendTemplates] = useState<any[]>([]);
  const [previewTemplate, setPreviewTemplate] = useState<any | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const [projects, setProjects] = useState<any[]>([]);
  const [showUseModal, setShowUseModal] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [projectPopoverOpen, setProjectPopoverOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [createForm, setCreateForm] = useState({ title: "", description: "", category: "", numTasks: 1, status: "published" as "draft" | "published" });
  const [createTasks, setCreateTasks] = useState<Array<{
    temp_id: string;
    title: string;
    status: string;
    assignee_role: string;
    reviewer_role: string;
    estimated_hours: number;
    is_gate: boolean;
    required_evidence: boolean;
    dependencies: string[];
  }>>([{ temp_id: "0", title: "", status: "pending", assignee_role: "", reviewer_role: "", estimated_hours: 8, is_gate: false, required_evidence: false, dependencies: [] }]);
  const [briefFields, setBriefFields] = useState<Array<{ key: string; label: string; type: "text" | "date" | "dropdown" | "richtext"; required: boolean; options?: string }>>([]);
  const [rbacRoles, setRbacRoles] = useState<Array<{ id: number; name: string; code?: string }>>([]);
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const csvImportRef = React.useRef<HTMLInputElement>(null);
  const [isCreating, setIsCreating] = useState(false);

  const openEditTemplate = async (tpl: any) => {
    try {
      const detail = await getTemplateDetail(tpl.id);
      setEditingTemplateId(detail.id);
      setCreateForm({
        title: detail.title || "",
        description: detail.description || "",
        category: detail.category?.title || tpl.category_name || "",
        numTasks: detail.template_tasks?.length || 1,
        status: (detail.status === "draft" ? "draft" : "published") as "draft" | "published",
      });
      setBriefFields(
        (detail.dynamic_brief_fields || []).map((f: any, i: number) => ({
          key: f.key || `field_${i}`,
          label: f.label || "",
          type: f.type || "text",
          required: Boolean(f.required),
          options: Array.isArray(f.options) ? f.options.join(", ") : "",
        }))
      );
      const tasksList = (detail.template_tasks || []).map((t: any) => ({
        temp_id: String(t.id),
        title: t.title || "",
        status: t.default_status || "pending",
        assignee_role: t.assignee_role || "",
        reviewer_role: t.reviewer_role || "",
        estimated_hours: Number(t.estimated_hours || 8),
        is_gate: Boolean(t.is_gate),
        required_evidence: Boolean(t.required_evidence),
        dependencies: Array.isArray(t.dependencies) ? t.dependencies.map(String) : [],
      }));
      setCreateTasks(
        tasksList.length > 0
          ? tasksList
          : [{ temp_id: "0", title: "", status: "pending", assignee_role: "", reviewer_role: "", estimated_hours: 8, is_gate: false, required_evidence: false, dependencies: [] }]
      );
      setPreviewTemplate(null);
      setShowCreate(true);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load template details.");
    }
  };

  const handleImportTasksCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "").replace(/^\uFEFF/, "");
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        toast.error("CSV must include a header row and at least one task row.");
        return;
      }
      const parseRow = (line: string) => {
        const out: string[] = [];
        let cur = "";
        let inQ = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
            else inQ = !inQ;
          } else if (ch === "," && !inQ) {
            out.push(cur.trim());
            cur = "";
          } else {
            cur += ch;
          }
        }
        out.push(cur.trim());
        return out;
      };
      const headers = parseRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
      const imported = lines.slice(1).map((line, idx) => {
        const cols = parseRow(line);
        const row: Record<string, string> = {};
        headers.forEach((h, i) => { row[h] = cols[i] || ""; });
        const stepId = row["step"] || row["id"] || row["stepid"] || String(idx + 1);
        const title = row["title"] || row["tasktitle"] || row["task"] || cols[0] || "";
        const depRaw = row["dependson"] || row["dependency"] || row["dependencies"] || row["predecessor"] || "";
        const deps = depRaw ? depRaw.split(/[;|]/).map((s) => s.trim()).filter(Boolean) : [];
        return {
          temp_id: stepId,
          title,
          status: "pending",
          assignee_role: row["responsiblerole"] || row["role"] || row["assigneerole"] || "",
          reviewer_role: row["reviewerrole"] || row["reviewer"] || "",
          estimated_hours: Number(row["esthours"] || row["estimatedhours"] || row["hours"] || 8) || 8,
          is_gate: ["true", "yes", "1"].includes((row["qcgate"] || row["isgate"] || "").toLowerCase()),
          required_evidence: ["true", "yes", "1"].includes((row["evidencerequired"] || row["requiredevidence"] || "").toLowerCase()),
          dependencies: deps,
        };
      }).filter((t) => t.title.trim().length > 0);

      if (imported.length === 0) {
        toast.error("No valid task rows found in CSV.");
        return;
      }
      setCreateTasks(imported);
      toast.success(`Imported ${imported.length} workflow steps from CSV.`);
    };
    reader.readAsText(file);
    if (csvImportRef.current) csvImportRef.current.value = "";
  };

  useEffect(() => {
    getRBACRoles()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.results) ? res.results : [];
        setRbacRoles(list);
      })
      .catch(() => { });
  }, [token]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchTemplates();
    fetchProjects();
  }, [token]);

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API_BASE}/projects/?paginate=false`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.results || data);
      }
    } catch (e) { console.error(e); }
  };

  const fetchTemplates = async () => {
    try {
      const res = await fetch(`${API_BASE}/templates/`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setBackendTemplates(await res.json());
    } catch (e) { console.error(e); }
  };

  const handlePreviewClick = async (tmpl: any) => {
    setPreviewTemplate(tmpl); // Show immediately with basic info
    if (tmpl.isBackend) {
      try {
        const res = await fetch(`${API_BASE}/templates/${tmpl.id}/`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (res.ok) {
          const fullData = await res.json();
          setPreviewTemplate((prev: any) => prev?.id === tmpl.id ? { ...prev, original: fullData } : prev);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleNumTasksChange = (val: number) => {
    const num = Math.max(1, val);
    setCreateForm(prev => ({ ...prev, numTasks: num }));
    setCreateTasks(prev => {
      const newTasks = [...prev];
      if (num > newTasks.length) {
        while (newTasks.length < num) {
          newTasks.push({
            temp_id: `step-${Date.now()}-${newTasks.length + 1}`,
            title: "",
            status: "pending",
            assignee_role: "",
            reviewer_role: "",
            estimated_hours: 8,
            is_gate: false,
            required_evidence: false,
            dependencies: [],
          });
        }
      } else if (num < newTasks.length) {
        newTasks.length = num;
      }
      return newTasks;
    });
  };

  const handleTaskChange = (idx: number, field: string, val: string) => {
    setCreateTasks(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: val };
      return updated;
    });
  };

  const handleCreateTemplate = async () => {
    if (!createForm.title || !createForm.category) return toast.error("Title and category are required");
    if (createTasks.some(t => !t.title.trim())) return toast.error("Fill in all task titles");
    setIsCreating(true);
    try {
      const payload = {
        title: createForm.title,
        description: createForm.description,
        category: createForm.category,
        status: createForm.status,
        is_public: createForm.status === "published",
        dynamic_brief_fields: briefFields.filter(f => f.label.trim()).map(f => ({
          key: f.key || f.label.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
          label: f.label.trim(),
          type: f.type,
          required: f.required,
          options: f.type === "dropdown" && f.options ? f.options.split(",").map(s => s.trim()).filter(Boolean) : undefined,
        })),
        tasks: createTasks
      };
      const res = editingTemplateId
        ? await fetch(`${API_BASE}/templates/${editingTemplateId}/`, {
          method: "PATCH", headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload)
        })
        : await fetch(`${API_BASE}/templates/`, {
          method: "POST", headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload)
        });
      if (res.ok) {
        toast.success(editingTemplateId ? "Template updated!" : `Template ${createForm.status === "published" ? "published" : "saved as draft"}!`);
        setShowCreate(false);
        setEditingTemplateId(null);
        setCreateForm({ title: "", description: "", category: "", numTasks: 1, status: "published" });
        setCreateTasks([{ temp_id: "0", title: "", status: "pending", assignee_role: "", reviewer_role: "", estimated_hours: 8, is_gate: false, required_evidence: false, dependencies: [] }]);
        setBriefFields([]);
        fetchTemplates();
      } else {
        let errMsg = "Unknown error";
        try {
          const errData = await res.json();
          errMsg = errData.detail || errData.error || (typeof errData === 'object' ? JSON.stringify(errData) : "Invalid payload");
        } catch (e) {
          errMsg = res.statusText;
        }
        toast.error(`Failed to create template: ${errMsg}`);
      }
    } catch (e: any) {
      toast.error(`Error: ${e?.message || "Network issue"}`);
    } finally {
      setIsCreating(false);
    }
  };

  const downloadCsvTemplate = () => {
    const csvRows = [
      "Step,Title,Status,Responsible Role,Reviewer Role,Est Hours,Depends On,QC Gate,Evidence Required",
      "1,Validate Brief and Copy,yet_to_start,,,8,,FALSE,FALSE",
      "2,Concept and Rationale,open,,,16,1,TRUE,TRUE",
      "2.1,Artwork Adaptations,in_progress,,,12,1,FALSE,FALSE",
      "3,Final QC Review and Export,in_review,,,8,2,TRUE,TRUE",
    ].join("\n");
    const blob = new Blob([csvRows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "template_workflow_format.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls")) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch(`${API_BASE}/templates/import_excel_sheets/`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const data = await res.json();
        if (res.ok) {
          toast.success(data.message || `Imported ${data.templates_created} templates from Excel sheets!`);
          setShowImport(false);
          fetchTemplates();
        } else {
          toast.error(data.error || "Failed to import Excel sheets.");
        }
      } catch (err: any) {
        toast.error(err?.message || "Excel upload failed.");
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;
      const lines = text.split('\n').filter(l => l.trim() !== '');
      if (lines.length <= 1) {
        toast.error("CSV file is empty or only contains headers");
        return;
      }

      const parsedRows = lines.slice(1).map(line => {
        let parts = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || line.split(',');
        return parts.map(p => p.replace(/^"|"$/g, '').trim());
      });

      const firstRow = parsedRows[0];
      const templateTitle = firstRow[0] || file.name.replace('.csv', '');
      const templateDesc = firstRow[1] || "";
      const templateCat = firstRow[2] || "All";

      const parsedTasks = parsedRows.map((parts, idx) => ({
        temp_id: `step-${Date.now()}-${idx + 1}`,
        title: parts[3] || "Untitled Task",
        status: parts[5] || "pending",
        assignee_role: "",
        reviewer_role: "",
        estimated_hours: 8,
        is_gate: false,
        required_evidence: false,
        dependencies: [] as string[],
      })).filter(t => t.title && t.title !== "Untitled Task");

      setCreateTasks(parsedTasks);
      setCreateForm(prev => ({
        ...prev,
        numTasks: Math.max(1, parsedTasks.length),
        title: templateTitle,
        description: templateDesc,
        category: templateCat
      }));
      setShowImport(false);
      setShowCreate(true);
      toast.success(`Successfully parsed ${parsedTasks.length} tasks from CSV. Review and save.`);
    };
    reader.readAsText(file);
  };

  const normalizedTemplates = useMemo(() => {
    return backendTemplates.map(t => ({ id: t.id, name: t.title, description: t.description || "", category: t.category_name || "General", tasks: t.estimated_tasks || 0, isBackend: true, popular: t.is_featured || false, original: t }));
  }, [backendTemplates]);

  const filtered = useMemo(() => {
    return normalizedTemplates.filter(t => {
      const matchCat = activeCategory === "All" || t.category === activeCategory;
      const matchSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [search, activeCategory, normalizedTemplates]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentTemplates = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setCurrentPage(1);
  };

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    setCurrentPage(1);
  };

  const handleUseTemplate = async (template: any) => {
    setPreviewTemplate(template);
    setShowUseModal(true);
  };

  const confirmUseTemplate = async () => {
    if (!selectedProjectId) return toast.error("Please select a project");
    setIsImporting(true);
    try {
      const res = await fetch(`${API_BASE}/templates/${previewTemplate.id}/import_template/`, {
        method: "POST",
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ project_id: selectedProjectId })
      });
      if (res.ok) {
        toast.success("Template tasks added to the project successfully!");
        setShowUseModal(false);
        setPreviewTemplate(null);
        navigate(`/admin/projects`); // Or wherever projects are displayed
      } else {
        toast.error("Failed to add template tasks");
      }
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setIsImporting(false);
    }
  };

  const deleteMyTemplate = (id: string) => setMyTemplates(prev => prev.filter(t => t.id !== id));

  return (
    <div className="space-y-4 animate-fade-in relative">
      {/* Background ambient light */}
      <div className="fixed top-20 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-[120px] pointer-events-none -z-10 animate-pulse" />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card/60 backdrop-blur-xl border border-white/10 p-4 sm:p-5 rounded-2xl shadow-sm">
        <div>
          <h1 className="text-2xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-600 flex items-center gap-2.5">
            <LayoutTemplate className="h-7 w-7 text-primary animate-bounce-slow" /> Template Marketplace
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 ml-9.5">{backendTemplates.length} project templates ready to use</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 border-white/10 hover:bg-card/50 rounded-lg h-9 text-xs" onClick={downloadCsvTemplate} title="Download CSV Template Format">
            <Download className="h-3.5 w-3.5" /> Download Format
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5 border-white/10 hover:bg-card/50 rounded-lg h-9 text-xs" onClick={() => setShowImport(true)}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> Import CSV
          </Button>
          <FormBuilderButton entity="template" />
          <Button size="sm" className="gap-1.5 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 text-white shadow-md shadow-primary/25 rounded-lg h-9 text-xs hover:-translate-y-0.5 transition-all" onClick={() => { setEditingTemplateId(null); setShowCreate(true); }}>
            <Plus className="h-3.5 w-3.5" /> Create Template
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="marketplace">Browse Templates</TabsTrigger>
          <TabsTrigger value="my-templates">My Templates <Badge variant="secondary" className="ml-1.5 text-[10px]">{myTemplates.length}</Badge></TabsTrigger>
        </TabsList>

        <TabsContent value="marketplace" className="mt-2.5 space-y-3.5">
          {/* Controls: Search & Template Types Dropdown */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card/60 backdrop-blur-xl border border-white/10 p-3 sm:p-3.5 rounded-xl shadow-sm">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search templates..."
                  value={search}
                  onChange={handleSearchChange}
                  className="!pl-10 h-9 rounded-lg bg-background/50 border-white/10 focus-visible:ring-primary/50 text-xs sm:text-sm"
                />
              </div>

              {/* Template Types Dropdown */}
              <div className="w-full sm:w-72">
                <Select value={activeCategory} onValueChange={handleCategoryChange}>
                  <SelectTrigger className="h-9 rounded-lg bg-background/50 border-white/10 focus:ring-primary/50 text-xs sm:text-sm">
                    <div className="flex items-center gap-2 truncate">
                      {(() => {
                        const SelectedIcon = categoryIcons[activeCategory] || LayoutTemplate;
                        return <SelectedIcon className="h-4 w-4 text-primary shrink-0" />;
                      })()}
                      <span className="font-medium truncate">
                        {activeCategory === "All" ? "All Template Types" : activeCategory}
                      </span>
                    </div>
                  </SelectTrigger>
                  <SelectContent className="max-h-80 rounded-xl border-white/10 backdrop-blur-xl">
                    {categories.map(cat => {
                      const Icon = categoryIcons[cat] || LayoutTemplate;
                      const count = cat === "All" ? normalizedTemplates.length : normalizedTemplates.filter(t => t.category === cat).length;
                      return (
                        <SelectItem key={cat} value={cat} className="rounded-lg py-2.5 cursor-pointer">
                          <div className="flex items-center justify-between w-full gap-4">
                            <div className="flex items-center gap-2.5">
                              <Icon className="h-4 w-4 text-primary shrink-0" />
                              <span className="font-medium text-sm">{cat}</span>
                            </div>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                              {count}
                            </span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="text-xs text-muted-foreground font-medium shrink-0 hidden sm:block">
              Showing <span className="font-bold text-foreground">{filtered.length}</span> templates
            </div>
          </div>

          {/* Full-width Responsive Template Cards Grid */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 bg-card/40 rounded-3xl border border-dashed border-white/10">
              <LayoutTemplate className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-foreground">No templates found</h3>
              <p className="text-xs text-muted-foreground mt-1">Try selecting a different template type or clearing your search.</p>
              {activeCategory !== "All" && (
                <Button variant="outline" size="sm" onClick={() => handleCategoryChange("All")} className="mt-4 rounded-xl">
                  View All Templates
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {currentTemplates.map((tmpl, index) => {
                const CatIcon = categoryIcons[tmpl.category] || LayoutTemplate;
                return (
                  <Card key={tmpl.id} className="relative shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.1)] transition-all duration-500 cursor-pointer group border-white/10 hover:-translate-y-1 overflow-hidden rounded-3xl bg-card/60 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-8 flex flex-col justify-between" style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }} onClick={() => handlePreviewClick(tmpl)}>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none group-hover:bg-primary/20 transition-colors duration-500"></div>
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                    <CardContent className="p-4 sm:p-5 relative z-10 flex flex-col h-full justify-between">
                      <div>
                        <div className="flex items-start gap-4">
                          <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-gradient-to-br group-hover:from-primary group-hover:to-purple-600 group-hover:text-white transition-all duration-300 shadow-sm border border-primary/20">
                            <CatIcon className="h-6 w-6 text-primary group-hover:text-white transition-colors" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg font-bold truncate group-hover:text-primary transition-colors text-foreground leading-snug">{tmpl.name}</h3>
                              {tmpl.popular && <Star className="h-4 w-4 text-warning fill-warning shrink-0 drop-shadow-sm" />}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{tmpl.description}</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-6 pt-4 border-t border-white/5">
                        <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wide bg-primary/10 text-primary border-primary/20">{tmpl.category}</Badge>
                        <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1"><CheckSquare className="h-3.5 w-3.5" /> {tmpl.tasks} tasks</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {filtered.length > 0 && totalPages > 1 && (
            <PagedPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              itemsPerPage={itemsPerPage}
            />
          )}
        </TabsContent>

        <TabsContent value="my-templates" className="mt-4">
          {myTemplates.length === 0 ? (
            <Card className="shadow-card">
              <CardContent className="p-12 text-center">
                <LayoutTemplate className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm font-medium">No saved templates yet</p>
                <p className="text-xs text-muted-foreground mt-1">Browse the marketplace and save templates you like</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {myTemplates.map(tmpl => (
                <Card key={tmpl.id} className="shadow-card">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold">{tmpl.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{tmpl.description}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="secondary" className="text-[10px]">{tmpl.category}</Badge>
                          <span className="text-[10px] text-muted-foreground">{tmpl.tasks} tasks</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7"><Copy className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); deleteMyTemplate(tmpl.id); }}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                      </div>
                    </div>
                    <Button size="sm" className="w-full mt-3 gradient-primary text-primary-foreground text-xs" onClick={(e) => { e.stopPropagation(); handlePreviewClick(tmpl); }}>Preview / Use</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Template Preview Dialog */}
      <Dialog open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{previewTemplate?.name}</DialogTitle>
          </DialogHeader>
          {previewTemplate && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{previewTemplate.description}</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Category</p>
                  <p className="text-sm font-medium">{previewTemplate.category}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Tasks Included</p>
                  <p className="text-sm font-medium">{previewTemplate.tasks} tasks</p>
                </div>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <p className="text-xs font-medium mb-2">Tasks Included in Template</p>
                {previewTemplate.original?.template_tasks?.length > 0 ? (
                  <div className="space-y-1 max-h-[200px] overflow-y-auto pr-2">
                    {previewTemplate.original.template_tasks.map((t: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 py-1">
                        <CheckSquare className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="text-xs">{t.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {previewTemplate.original?.template_tasks ? "No tasks defined." : "Loading tasks..."}
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button variant="outline" className="gap-1.5" onClick={() => previewTemplate && openEditTemplate(previewTemplate)}>
              <Edit className="h-4 w-4" /> Edit / Configure
            </Button>
            <Button className="gradient-primary text-primary-foreground" onClick={() => previewTemplate && handleUseTemplate(previewTemplate)}>Use Template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Use Template Modal */}
      <Dialog open={showUseModal} onOpenChange={setShowUseModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Use Template: {previewTemplate?.name || previewTemplate?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">Select a project to import these template tasks into.</p>
            <div className="space-y-2">
              <Label>Select Project</Label>
              <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" aria-expanded={projectPopoverOpen} className="w-full justify-between font-normal">
                    <span className="truncate">
                      {selectedProjectId ? (projects.find(p => p.id.toString() === selectedProjectId)?.name || projects.find(p => p.id.toString() === selectedProjectId)?.title || "Select a project") : "Select a project"}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search projects..." />
                    <CommandList>
                      <CommandEmpty>No project found.</CommandEmpty>
                      <CommandGroup>
                        {projects.map(p => (
                          <CommandItem
                            key={p.id}
                            value={`${p.name || p.title} ${p.id}`}
                            onSelect={() => {
                              setSelectedProjectId(p.id.toString());
                              setProjectPopoverOpen(false);
                            }}
                          >
                            <div className={cn("mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary shrink-0", selectedProjectId === p.id.toString() ? "bg-primary text-primary-foreground" : "opacity-50 [&_svg]:invisible")}>
                              <Check className="h-3 w-3" />
                            </div>
                            <span className="truncate">{p.name || p.title}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button className="gradient-primary text-primary-foreground" onClick={confirmUseTemplate} disabled={!selectedProjectId || isImporting}>
              {isImporting ? "Importing..." : "Confirm & Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Excel Import Dialog */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-primary" /> Import Template from CSV</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-primary/5 p-4 rounded-lg border border-primary/20">
              <div>
                <p className="text-sm font-semibold text-foreground">Need the correct format?</p>
                <p className="text-xs text-muted-foreground mt-0.5">Download our standard CSV template.</p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadCsvTemplate} className="gap-1.5">
                <Download className="h-4 w-4" /> Template
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Upload a CSV file (.csv) with the following columns:</p>
            <div className="p-3 rounded-lg bg-muted/50 space-y-1">
              {["Template Title", "Template Description", "Template Category", "Task Title", "Task Description", "Task Status"].map(col => (
                <div key={col} className="flex items-center gap-2 text-xs">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  {col}
                </div>
              ))}
            </div>
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileSpreadsheet className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-medium">Click to browse your files</p>
              <p className="text-xs text-muted-foreground mt-1">Accepts .csv format</p>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Animated 2-Column Dynamic Workflow & Brief Builder Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-5xl max-h-[92vh] overflow-hidden flex flex-col p-0 animate-in fade-in zoom-in-95 duration-200">
          <DialogHeader className="px-6 pt-5 pb-4 border-b bg-gradient-to-r from-card via-card to-primary/5">
            <DialogTitle className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-lg font-bold">
                <LayoutTemplate className="h-5 w-5 text-primary" /> Dynamic Template &amp; Workflow Builder
              </span>
              <Badge variant="outline" className="text-[11px] font-mono mr-8">
                {createForm.status === "published" ? "Published" : "Draft"} • v1
              </Badge>
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 py-5 space-y-5">
            {/* Top Metadata Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Template Title *</Label>
                <Input value={createForm.title} onChange={e => setCreateForm(prev => ({ ...prev, title: e.target.value }))} placeholder="e.g. Design + Video Campaign" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category *</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={
                    createForm.category && !categories.filter(c => c !== "All").includes(createForm.category)
                      ? "__custom__"
                      : createForm.category
                  }
                  onChange={e => {
                    const v = e.target.value;
                    if (v === "__custom__") {
                      setCreateForm(prev => ({ ...prev, category: "Custom" }));
                    } else {
                      setCreateForm(prev => ({ ...prev, category: v }));
                    }
                  }}
                >
                  <option value="">Select category...</option>
                  {categories.filter(c => c !== "All").map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="__custom__">+ Custom Category...</option>
                </select>
                {createForm.category && !categories.filter(c => c !== "All").includes(createForm.category) && (
                  <Input
                    value={createForm.category === "Custom" ? "" : createForm.category}
                    onChange={e => setCreateForm(prev => ({ ...prev, category: e.target.value || "Custom" }))}
                    placeholder="Enter custom category..."
                    className="h-9 text-xs mt-1.5"
                  />
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Version Status</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={createForm.status}
                  onChange={e => setCreateForm(prev => ({ ...prev, status: e.target.value as "draft" | "published" }))}
                >
                  <option value="published">Published (Selectable in Projects)</option>
                  <option value="draft">Draft (Work in Progress)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description</Label>
              <Textarea rows={2} value={createForm.description} onChange={e => setCreateForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Describe what this service workflow delivers..." />
            </div>

            {/* Workflow Steps Builder */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t">
              {/* Left: Dynamic Brief Fields (replaced by Form Builder) */}
              {false && (
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">1. Dynamic Brief Fields</h4>
                    <p className="text-[11px] text-muted-foreground">Auto-rendered when creating a project</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => setBriefFields(prev => [...prev, { key: `field_${Date.now()}`, label: "", type: "text", required: false }])}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Field
                  </Button>
                </div>

                {briefFields.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl bg-muted/20">
                    No custom brief fields yet. Click <strong>+ Add Field</strong>.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {briefFields.map((bf, idx) => (
                      <div key={bf.key} className="p-3 rounded-xl border bg-muted/20 space-y-2 animate-in fade-in slide-in-from-left-2 duration-200">
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={bf.label}
                            onChange={e => {
                              const next = [...briefFields];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setBriefFields(next);
                            }}
                            placeholder="Field label (e.g. Brand Name)"
                            className="h-8 text-xs flex-1 bg-background"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...briefFields];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              setBriefFields(next);
                            }}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === briefFields.length - 1}
                            onClick={() => {
                              const next = [...briefFields];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              setBriefFields(next);
                            }}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() => setBriefFields(prev => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <select
                            className="h-7 rounded-md border bg-background px-2 text-xs"
                            value={bf.type}
                            onChange={e => {
                              const next = [...briefFields];
                              next[idx] = { ...next[idx], type: e.target.value as any };
                              setBriefFields(next);
                            }}
                          >
                            <option value="text">Text</option>
                            <option value="date">Date</option>
                            <option value="dropdown">Dropdown</option>
                            <option value="richtext">Rich Text</option>
                          </select>
                          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                            <Switch
                              checked={bf.required}
                              onCheckedChange={v => {
                                const next = [...briefFields];
                                next[idx] = { ...next[idx], required: v };
                                setBriefFields(next);
                              }}
                            />
                            Required
                          </label>
                        </div>
                        {bf.type === "dropdown" && (
                          <Input
                            value={bf.options || ""}
                            onChange={e => {
                              const next = [...briefFields];
                              next[idx] = { ...next[idx], options: e.target.value };
                              setBriefFields(next);
                            }}
                            placeholder="Comma-separated options (e.g. Option A, Option B)"
                            className="h-7 text-xs bg-background"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              )}
              {/* Right: Workflow Steps & Dependencies */}
              <div className="lg:col-span-12 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">2. Workflow Steps, RBAC Roles &amp; QC Gates</h4>
                    <p className="text-[11px] text-muted-foreground">Dynamically bound to workspace RBAC roles</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input ref={csvImportRef} type="file" accept=".csv" className="hidden" onChange={handleImportTasksCsv} />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => csvImportRef.current?.click()}
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Import CSV
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => setCreateTasks(prev => [
                        ...prev,
                        {
                          temp_id: String(prev.length + 1),
                          title: "",
                          status: "pending",
                          assignee_role: "",
                          reviewer_role: "",
                          estimated_hours: 8,
                          is_gate: false,
                          required_evidence: false,
                          dependencies: [],
                        },
                      ])}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Task
                    </Button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {createTasks.map((task, idx) => (
                    <div key={task.temp_id} className="p-3.5 rounded-xl border bg-card shadow-xs hover:shadow-md hover:border-primary/30 transition-all duration-200 space-y-2.5 animate-in fade-in slide-in-from-right-2">
                      <div className="flex items-center gap-2">
                        <Badge className="font-mono text-[10px] shrink-0 bg-primary/10 text-primary border-0">
                          {String(idx + 1).padStart(2, "0")}
                        </Badge>
                        <Input
                          placeholder={`Step ${idx + 1} title`}
                          value={task.title}
                          onChange={e => {
                            const next = [...createTasks];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setCreateTasks(next);
                          }}
                          className="h-8 text-xs flex-1"
                        />
                        {createTasks.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive shrink-0"
                            onClick={() => setCreateTasks(prev => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          className="h-8 rounded-md border bg-background px-2 text-xs"
                          value={task.assignee_role}
                          onChange={e => {
                            const next = [...createTasks];
                            next[idx] = { ...next[idx], assignee_role: e.target.value };
                            setCreateTasks(next);
                          }}
                        >
                          <option value="">Responsible Role (Any)...</option>
                          {rbacRoles.map(r => (
                            <option key={r.id} value={r.name}>{r.name}</option>
                          ))}
                        </select>

                        <select
                          className="h-8 rounded-md border bg-background px-2 text-xs"
                          value={task.reviewer_role}
                          onChange={e => {
                            const next = [...createTasks];
                            next[idx] = { ...next[idx], reviewer_role: e.target.value };
                            setCreateTasks(next);
                          }}
                        >
                          <option value="">Reviewer Role (Optional)...</option>
                          {rbacRoles.map(r => (
                            <option key={r.id} value={r.name}>{r.name}</option>
                          ))}
                        </select>

                        <select
                          className="h-8 rounded-md border bg-background px-2 text-xs"
                          value={task.dependencies[0] || ""}
                          onChange={e => {
                            const next = [...createTasks];
                            next[idx] = { ...next[idx], dependencies: e.target.value ? [e.target.value] : [] };
                            setCreateTasks(next);
                          }}
                        >
                          <option value="">Starts Immediately (No Dependency)</option>
                          {createTasks.slice(0, idx).map((prevTask, pIdx) => (
                            <option key={prevTask.temp_id} value={prevTask.temp_id}>
                              Depends on {prevTask.temp_id} ({prevTask.title || `Step ${String(pIdx + 1).padStart(2, "0")}`})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <Switch
                            checked={task.is_gate}
                            onCheckedChange={v => {
                              const next = [...createTasks];
                              next[idx] = { ...next[idx], is_gate: v };
                              setCreateTasks(next);
                            }}
                          />
                          <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                          <span className="font-medium">QC Gate</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <Switch
                            checked={task.required_evidence}
                            onCheckedChange={v => {
                              const next = [...createTasks];
                              next[idx] = { ...next[idx], required_evidence: v };
                              setCreateTasks(next);
                            }}
                          />
                          <span className="text-muted-foreground">Evidence Required</span>
                        </label>
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-muted-foreground">Status:</span>
                          <select
                            className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                            value={(task as any).status || "yet_to_start"}
                            onChange={e => {
                              const next = [...createTasks];
                              next[idx] = { ...next[idx], status: e.target.value } as any;
                              setCreateTasks(next);
                            }}
                          >
                            <option value="yet_to_start">Yet to Start</option>
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="in_review">In Review</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-muted-foreground">Est. Hrs:</span>
                          <Input
                            type="number"
                            min={0}
                            className="h-7 w-16 text-xs"
                            value={task.estimated_hours}
                            onChange={e => {
                              const next = [...createTasks];
                              next[idx] = { ...next[idx], estimated_hours: Number(e.target.value) || 0 };
                              setCreateTasks(next);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <ConfiguredFieldsRenderer entity="template" />
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/20">
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button className="bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all" onClick={handleCreateTemplate} disabled={isCreating}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {createForm.status === "published" ? "Publish Template" : "Save Draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
