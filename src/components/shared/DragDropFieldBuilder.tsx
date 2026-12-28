import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  Settings2,
  GripVertical,
  Plus,
  Search,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type FieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "textarea"
  | "email"
  | "phone";

export interface BuilderField {
  id: string;
  label: string;
  type: FieldType;
  visible: boolean;
  mandatory: boolean;
  color?: string;
  options?: string[];
  placeholder?: string;
}

export interface BuilderSection {
  id: string;
  title: string;
  fields: BuilderField[];
}

export const DEFAULT_AVAILABLE_FIELDS: Omit<BuilderField, "visible" | "mandatory">[] = [
  { id: "address", label: "Address", type: "text" },
  { id: "analysis", label: "Analysis", type: "textarea" },
  { id: "current_version", label: "Current Version", type: "text" },
  { id: "destination", label: "Destination", type: "text" },
  { id: "division", label: "Division", type: "text" },
  { id: "email_id", label: "Email ID", type: "email" },
  { id: "employee_id", label: "Employee ID", type: "text" },
  { id: "employee_name", label: "Employee Name", type: "text" },
  { id: "employee_type", label: "Employee Type", type: "select", options: ["Full-Time", "Contract", "Intern"] },
  { id: "environment_impacted", label: "Environment Impacted", type: "select", options: ["Production", "Staging", "Dev"] },
  { id: "impact_start_time", label: "Impact Start Time", type: "date" },
  { id: "impact_end_time", label: "Impact End Time", type: "date" },
  { id: "client_priority", label: "Client Priority", type: "select", options: ["Low", "Medium", "High", "Critical"] },
  { id: "budget_code", label: "Budget Code", type: "text" },
];

const FIELD_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#64748b",
];

interface DragDropFieldBuilderProps {
  sections: BuilderSection[];
  onChange: (sections: BuilderSection[]) => void;
  availableFields?: Omit<BuilderField, "visible" | "mandatory">[];
  className?: string;
}

export const DragDropFieldBuilder: React.FC<DragDropFieldBuilderProps> = ({
  sections,
  onChange,
  availableFields = DEFAULT_AVAILABLE_FIELDS,
  className,
}) => {
  const [activeTab, setActiveTab] = useState<"available" | "new">("available");
  const [searchQuery, setSearchQuery] = useState("");
  const [draggedField, setDraggedField] = useState<Omit<BuilderField, "visible" | "mandatory"> | null>(null);

  // New custom field state
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<FieldType>("text");
  const [newMandatory, setNewMandatory] = useState(false);

  const usedIds = new Set(sections.flatMap((s) => s.fields.map((f) => f.id)));
  const filteredAvailable = availableFields.filter(
    (f) =>
      !usedIds.has(f.id) &&
      f.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddSection = () => {
    const nextIdx = sections.length + 1;
    onChange([
      ...sections,
      {
        id: `section_${Date.now()}`,
        title: `Untitled Section ${nextIdx}`,
        fields: [],
      },
    ]);
  };

  const handleDropToSection = (sectionId: string) => {
    if (!draggedField) return;
    const newField: BuilderField = {
      ...draggedField,
      visible: true,
      mandatory: false,
      color: "#6366f1",
    };
    onChange(
      sections.map((s) =>
        s.id === sectionId ? { ...s, fields: [...s.fields, newField] } : s
      )
    );
    setDraggedField(null);
  };

  const handleQuickAddToFirstSection = (field: Omit<BuilderField, "visible" | "mandatory">) => {
    let targetSections = sections;
    if (targetSections.length === 0) {
      targetSections = [{ id: `section_${Date.now()}`, title: "General Details", fields: [] }];
    }
    const newField: BuilderField = {
      ...field,
      visible: true,
      mandatory: false,
      color: "#6366f1",
    };
    const updated = targetSections.map((s, idx) =>
      idx === 0 ? { ...s, fields: [...s.fields, newField] } : s
    );
    onChange(updated);
  };

  const handleCreateCustomField = () => {
    if (!newLabel.trim()) return;
    const custom: BuilderField = {
      id: `custom_${Date.now()}`,
      label: newLabel.trim(),
      type: newType,
      visible: true,
      mandatory: newMandatory,
      color: "#6366f1",
    };
    let targetSections = sections;
    if (targetSections.length === 0) {
      targetSections = [{ id: `section_${Date.now()}`, title: "Custom Fields", fields: [] }];
    }
    onChange(
      targetSections.map((s, idx) =>
        idx === 0 ? { ...s, fields: [...s.fields, custom] } : s
      )
    );
    setNewLabel("");
    setNewMandatory(false);
  };

  const updateField = (
    sectionId: string,
    fieldId: string,
    patch: Partial<BuilderField>
  ) => {
    onChange(
      sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              fields: s.fields.map((f) =>
                f.id === fieldId ? { ...f, ...patch } : f
              ),
            }
          : s
      )
    );
  };

  const removeField = (sectionId: string, fieldId: string) => {
    onChange(
      sections.map((s) =>
        s.id === sectionId
          ? { ...s, fields: s.fields.filter((f) => f.id !== fieldId) }
          : s
      )
    );
  };

  const updateSectionTitle = (sectionId: string, title: string) => {
    onChange(sections.map((s) => (s.id === sectionId ? { ...s, title } : s)));
  };

  const removeSection = (sectionId: string) => {
    onChange(sections.filter((s) => s.id !== sectionId));
  };

  return (
    <div className={cn("grid grid-cols-1 lg:grid-cols-12 gap-4", className)}>
      {/* Left Canvas: Sections & Fields */}
      <div className="lg:col-span-8 space-y-4">
        {sections.length === 0 && (
          <div className="border-2 border-dashed border-border/70 rounded-xl p-8 text-center text-sm text-muted-foreground">
            Click <strong>New Section</strong> on the right to start building your form layout.
          </div>
        )}

        {sections.map((section) => (
          <div
            key={section.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDropToSection(section.id)}
            className="rounded-xl border border-border/70 bg-card/60 backdrop-blur-sm p-4 space-y-3 transition-all hover:border-primary/40"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/50">
              <div className="flex items-center gap-2 flex-1">
                <GripVertical className="w-4 h-4 text-muted-foreground" />
                <Input
                  value={section.title}
                  onChange={(e) => updateSectionTitle(section.id, e.target.value)}
                  className="h-8 font-semibold text-sm bg-transparent border-transparent hover:border-border focus:border-primary px-2"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => removeSection(section.id)}
                title="Remove section"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>

            {section.fields.length === 0 ? (
              <div className="border border-dashed border-primary/30 bg-primary/5 rounded-lg py-6 text-center text-xs text-muted-foreground">
                Drop your field here
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {section.fields.map((field) => (
                  <div
                    key={field.id}
                    style={{ borderLeftColor: field.color || "#6366f1" }}
                    className={cn(
                      "group flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border/60 border-l-4 bg-background/80 transition-all",
                      !field.visible && "opacity-55"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={field.label}
                          onChange={(e) =>
                            updateField(section.id, field.id, { label: e.target.value })
                          }
                          className="h-6 px-1.5 text-xs font-medium bg-transparent border-transparent hover:border-border focus:border-primary"
                        />
                        {field.mandatory && (
                          <span className="text-destructive font-bold text-xs shrink-0">*</span>
                        )}
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground px-1.5">
                        {field.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Eye visibility toggle */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          updateField(section.id, field.id, {
                            visible: !field.visible,
                          })
                        }
                        title={field.visible ? "Hide field" : "Show field"}
                      >
                        {field.visible ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />
                        )}
                      </Button>

                      {/* Settings: Mandatory & Color */}
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Field settings"
                          >
                            <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-56 p-3 space-y-3" align="end">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs">Mandatory Field</Label>
                            <Switch
                              checked={field.mandatory}
                              onCheckedChange={(checked) =>
                                updateField(section.id, field.id, {
                                  mandatory: checked,
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Accent Color</Label>
                            <div className="flex flex-wrap gap-1.5">
                              {FIELD_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() =>
                                    updateField(section.id, field.id, { color: c })
                                  }
                                  style={{ backgroundColor: c }}
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-white transition-transform hover:scale-110"
                                >
                                  {field.color === c && (
                                    <Check className="w-3 h-3" />
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => removeField(section.id, field.id)}
                        title="Remove field"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Right Palette: Available / New Fields + New Section */}
      <div className="lg:col-span-4 rounded-xl border border-border/70 bg-card/80 p-4 flex flex-col gap-3 h-fit">
        <div>
          <h4 className="text-sm font-semibold">Drag & Drop Fields</h4>
          <p className="text-xs text-muted-foreground">
            Drag a field into a section or click + to add.
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-border/60">
          <button
            type="button"
            onClick={() => setActiveTab("available")}
            className={cn(
              "pb-2 text-xs font-medium border-b-2 transition-colors",
              activeTab === "available"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground"
            )}
          >
            Available
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("new")}
            className={cn(
              "pb-2 text-xs font-medium border-b-2 transition-colors",
              activeTab === "new"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground"
            )}
          >
            New
          </button>
        </div>

        {activeTab === "available" ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Fields"
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {filteredAvailable.map((field) => (
                <div
                  key={field.id}
                  draggable
                  onDragStart={() => setDraggedField(field)}
                  className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-border/50 bg-background/70 hover:border-primary/50 cursor-grab active:cursor-grabbing text-xs transition-colors"
                >
                  <span className="truncate font-medium">{field.label}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleQuickAddToFirstSection(field)}
                      className="p-0.5 rounded hover:bg-primary/10 text-primary"
                      title="Add field"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <GripVertical className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                </div>
              ))}
              {filteredAvailable.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No matching fields
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Field Label</Label>
              <Input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Client PO Number"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Field Type</Label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as FieldType)}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="email">Email</option>
                <option value="phone">Phone</option>
                <option value="textarea">Multi-line Text</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Mandatory</Label>
              <Switch checked={newMandatory} onCheckedChange={setNewMandatory} />
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={handleCreateCustomField}
              disabled={!newLabel.trim()}
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Add Custom Field
            </Button>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full mt-2 border-dashed"
          onClick={handleAddSection}
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          New Section
        </Button>
      </div>
    </div>
  );
};
