import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { BuilderSection } from "./DragDropFieldBuilder";

export type FormEntity = "project" | "template" | "task";

export const DEFAULT_ENTITY_SECTIONS: Record<FormEntity, BuilderSection[]> = {
  project: [
    {
      id: "proj_identity",
      title: "1. Project Identity",
      fields: [
        { id: "name", label: "Project Name", type: "text", visible: true, mandatory: true, color: "#6366f1" },
        { id: "description", label: "Description", type: "textarea", visible: true, mandatory: false, color: "#0ea5e9" },
        { id: "company_name", label: "New Company Name", type: "text", visible: true, mandatory: false, color: "#10b981" },
        { id: "contact_person", label: "Contact Person Name", type: "text", visible: true, mandatory: false, color: "#10b981" },
        { id: "contact_email", label: "Contact Email", type: "email", visible: true, mandatory: false, color: "#10b981" },
        { id: "contact_phone", label: "Contact Phone", type: "phone", visible: true, mandatory: false, color: "#10b981" },
      ],
    },
    {
      id: "proj_schedule",
      title: "2. Schedule & Governance",
      fields: [
        { id: "department", label: "Access Scope", type: "select", visible: true, mandatory: false, color: "#6366f1" },
        { id: "status", label: "Status", type: "select", visible: true, mandatory: false, color: "#f59e0b" },
        { id: "start_date", label: "Start Date", type: "date", visible: true, mandatory: false, color: "#64748b" },
        { id: "dueDate", label: "Target Due Date", type: "date", visible: true, mandatory: false, color: "#ef4444" },
      ],
    },
    {
      id: "proj_budget",
      title: "3. Budget Reference",
      fields: [
        { id: "currency", label: "Currency", type: "select", visible: true, mandatory: false, color: "#10b981" },
        { id: "reference_budget", label: "Reference Budget", type: "number", visible: true, mandatory: false, color: "#10b981" },
      ],
    },
    {
      id: "proj_brief",
      title: "4. Configurable Summary & Brief Fields",
      fields: [
        { id: "target_audience", label: "Target Audience", type: "textarea", visible: true, mandatory: false, color: "#8b5cf6" },
        { id: "competition", label: "Competition", type: "textarea", visible: true, mandatory: false, color: "#8b5cf6" },
      ],
    },
    {
      id: "proj_templates",
      title: "5. Workflow Templates",
      fields: [
        { id: "selectedTemplates", label: "Workflow Templates", type: "select", visible: true, mandatory: false, color: "#0ea5e9" },
      ],
    },
  ],
  template: [
    {
      id: "tpl_identity",
      title: "Template Details",
      fields: [
        { id: "title", label: "Template Title", type: "text", visible: true, mandatory: true, color: "#6366f1" },
        { id: "category", label: "Category", type: "select", visible: true, mandatory: true, color: "#0ea5e9" },
        { id: "status", label: "Version Status", type: "select", visible: true, mandatory: false, color: "#10b981" },
        { id: "description", label: "Description", type: "textarea", visible: true, mandatory: false, color: "#64748b" },
      ],
    },
    {
      id: "tpl_brief",
      title: "1. Dynamic Brief Fields",
      fields: [
        { id: "brief_fields", label: "Custom Brief Fields", type: "textarea", visible: true, mandatory: false, color: "#8b5cf6" },
      ],
    },
    {
      id: "tpl_steps",
      title: "1. Workflow Steps, RBAC Roles & QC Gates",
      fields: [
        { id: "step_title", label: "Step Title", type: "text", visible: true, mandatory: true, color: "#6366f1" },
        { id: "responsible_role", label: "Responsible Role", type: "select", visible: true, mandatory: false, color: "#0ea5e9" },
        { id: "reviewer_role", label: "Reviewer Role", type: "select", visible: true, mandatory: false, color: "#f59e0b" },
        { id: "is_gate", label: "QC Gate", type: "select", visible: true, mandatory: false, color: "#ef4444" },
        { id: "required_evidence", label: "Evidence Required", type: "select", visible: true, mandatory: false, color: "#10b981" },
        { id: "estimated_hours", label: "Est. Hrs", type: "number", visible: true, mandatory: false, color: "#64748b" },
      ],
    },
  ],
  task: [
    {
      id: "task_header",
      title: "Task Header & Assignment",
      fields: [
        { id: "title", label: "Task Title", type: "text", visible: true, mandatory: true, color: "#6366f1" },
        { id: "assign_to", label: "Assign To", type: "select", visible: true, mandatory: false, color: "#0ea5e9" },
        { id: "capacity_timer", label: "Capacity Timer", type: "text", visible: true, mandatory: false, color: "#10b981" },
        { id: "due_date", label: "Due Date", type: "date", visible: true, mandatory: false, color: "#ef4444" },
        { id: "status", label: "Status", type: "select", visible: true, mandatory: false, color: "#f59e0b" },
      ],
    },
    {
      id: "task_meta",
      title: "Task Details & Dependencies",
      fields: [
        { id: "dependencies", label: "Dependencies", type: "text", visible: true, mandatory: false, color: "#8b5cf6" },
        { id: "description", label: "Description", type: "textarea", visible: true, mandatory: false, color: "#0ea5e9" },
        { id: "created_by", label: "Created By", type: "text", visible: true, mandatory: false, color: "#64748b" },
        { id: "created_date", label: "Created Date", type: "date", visible: true, mandatory: false, color: "#64748b" },
      ],
    },
    {
      id: "task_tabs",
      title: "Checklist, Sub Tasks, Attachments & Man in the Loop",
      fields: [
        { id: "checklist", label: "Checklist", type: "textarea", visible: true, mandatory: false, color: "#10b981" },
        { id: "sub_tasks", label: "Sub Tasks", type: "textarea", visible: true, mandatory: false, color: "#0ea5e9" },
        { id: "attachments", label: "Attachments", type: "text", visible: true, mandatory: false, color: "#64748b" },
        { id: "man_in_the_loop", label: "Man in the Loop", type: "select", visible: true, mandatory: false, color: "#f59e0b" },
      ],
    },
  ],
};

export function loadFormBuilderConfig(): Record<FormEntity, BuilderSection[]> {
  try {
    const raw = localStorage.getItem("workhub_form_builder_config");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        project: parsed.project || DEFAULT_ENTITY_SECTIONS.project,
        template: parsed.template || DEFAULT_ENTITY_SECTIONS.template,
        task: parsed.task || DEFAULT_ENTITY_SECTIONS.task,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_ENTITY_SECTIONS;
}

export function useFormFieldConfig(entity: FormEntity) {
  const [config, setConfig] = useState<BuilderSection[]>(() => loadFormBuilderConfig()[entity] || []);

  useEffect(() => {
    const sync = () => setConfig(loadFormBuilderConfig()[entity] || []);
    sync();
    window.addEventListener("workhub:form-builder-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("workhub:form-builder-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [entity]);

  const allFields = config.flatMap((s) => s.fields);
  const findField = (id: string) => allFields.find((f) => f.id === id);

  return {
    isVisible: (id: string) => {
      if (config.length === 0) return true;
      const f = findField(id);
      return f ? f.visible : false;
    },
    isMandatory: (id: string) => {
      const f = findField(id);
      return f ? f.mandatory : false;
    },
    getLabel: (id: string, fallback: string) => {
      const f = findField(id);
      return f?.label || fallback;
    },
  };
}

export const ConfiguredFieldsRenderer: React.FC<{
  entity: FormEntity;
  sectionId?: string;
  recordId?: number | string;
}> = ({
  entity,
  sectionId,
  recordId,
}) => {
    const storageKey = `workhub_custom_field_values_${entity}_${recordId ?? "default"}`;
    const [values, setValues] = useState<Record<string, string>>(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    });
    const [config, setConfig] = useState<BuilderSection[]>(() => loadFormBuilderConfig()[entity] || []);

    useEffect(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        setValues(raw ? JSON.parse(raw) : {});
      } catch {
        setValues({});
      }
    }, [storageKey]);

    useEffect(() => {
      const sync = () => setConfig(loadFormBuilderConfig()[entity] || []);
      sync();
      window.addEventListener("workhub:form-builder-updated", sync);
      window.addEventListener("storage", sync);
      return () => {
        window.removeEventListener("workhub:form-builder-updated", sync);
        window.removeEventListener("storage", sync);
      };
    }, [entity]);

    const defaultIds = new Set(DEFAULT_ENTITY_SECTIONS[entity].flatMap((s) => s.fields.map((f) => f.id)));

    const targetSections = sectionId
      ? config.filter((s) => s.id === sectionId)
      : config.filter((s) => s.id !== "proj_identity");

    const extraFields = targetSections
      .flatMap((s) => s.fields)
      .filter((f) => f.visible && !defaultIds.has(f.id));

    if (extraFields.length === 0) return null;

    const handleSaveValues = () => {
      localStorage.setItem(storageKey, JSON.stringify(values));
      toast.success("Custom fields saved!");
    };

    return (
      <div className="space-y-3 pt-3 border-t border-border/60">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Configured Custom Fields
          </p>
          {entity === "task" && (
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleSaveValues}>
              <Save className="w-3 h-3" /> Save
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {extraFields.map((f) => (
            <div key={f.id} className="space-y-1">
              <Label className="text-xs font-medium">
                {f.label} {f.mandatory && <span className="text-destructive">*</span>}
              </Label>
              <Input
                type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                required={f.mandatory}
                value={values[f.id] || ""}
                onChange={(e) => setValues((prev) => ({ ...prev, [f.id]: e.target.value }))}
                placeholder={`Enter ${f.label.toLowerCase()}...`}
                className="h-8 text-xs bg-muted/40"
                style={{ borderLeft: `3px solid ${f.color || "#6366f1"}` }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  };
