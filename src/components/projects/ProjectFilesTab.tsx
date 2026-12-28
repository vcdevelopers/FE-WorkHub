import React, { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FileText, Upload, Download, Search, Loader2, FolderOpen } from "lucide-react";
import { getProjectFiles, uploadProjectFile } from "@/api/projects";
import { toast } from "sonner";

interface ProjectFileItem {
  id: string;
  name: string;
  file_type: string;
  size: number;
  url: string | null;
  source: "project" | "task";
  task_id: number | null;
  task_title: string | null;
  uploaded_by: string;
  uploaded_at: string | null;
}

const formatSize = (bytes: number) => {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function ProjectFilesTab({ projectId }: { projectId: number }) {
  const [files, setFiles] = useState<ProjectFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "project" | "task">("all");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadFiles = async () => {
    setLoading(true);
    try {
      const data = await getProjectFiles(projectId);
      setFiles(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load project files.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [projectId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name);
      await uploadProjectFile(projectId, formData);
      toast.success("File uploaded to project repository.");
      await loadFiles();
    } catch (err: any) {
      toast.error(err?.message || "File upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filtered = files.filter((f) => {
    if (sourceFilter !== "all" && f.source !== sourceFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        f.name.toLowerCase().includes(q) ||
        (f.task_title || "").toLowerCase().includes(q) ||
        (f.uploaded_by || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <Card className="shadow-sm hover:shadow-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-2">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
        <div>
          <CardTitle className="text-base">Project Files Repository</CardTitle>
          <CardDescription>
            Centralized view of all direct project uploads and task attachments.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleUpload}
          />
          <Button
            size="sm"
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-1.5" />
            )}
            Upload File
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search files, tasks, or uploaders..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="inline-flex rounded-lg border bg-muted/40 p-1 gap-1">
            {(["all", "project", "task"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSourceFilter(key)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  sourceFilter === key
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center text-muted-foreground gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading files...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 flex flex-col items-center justify-center text-center border border-dashed rounded-xl bg-muted/20 gap-2.5 animate-in fade-in zoom-in-95 duration-300">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <FolderOpen className="h-6 w-6 text-primary" />
            </div>
            <p className="text-sm font-semibold">No files found</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Upload a project file or attach evidence to a task to see it here.
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-xl border overflow-hidden">
            {filtered.map((f, idx) => (
              <div
                key={f.id}
                style={{ animationDelay: `${Math.min(idx * 40, 240)}ms` }}
                className="flex items-center justify-between gap-4 p-3.5 hover:bg-muted/40 transition-all duration-200 animate-in fade-in slide-in-from-bottom-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{f.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {formatSize(f.size)} • {f.uploaded_by}
                      {f.task_title ? ` • Task: ${f.task_title}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {f.source}
                  </Badge>
                  {f.url && (
                    <a href={f.url} target="_blank" rel="noreferrer">
                      <Button size="icon" variant="ghost" className="h-8 w-8">
                        <Download className="h-4 w-4" />
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
