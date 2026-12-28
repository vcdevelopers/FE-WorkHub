import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DragDropFieldBuilder, BuilderSection } from "@/components/shared/DragDropFieldBuilder";
import {
  FormEntity,
  DEFAULT_ENTITY_SECTIONS,
  loadFormBuilderConfig,
} from "@/components/shared/ConfiguredFieldsRenderer";

export const FormBuilderSetupTab: React.FC = () => {
  const [entity, setEntity] = useState<FormEntity>("project");
  const [config, setConfig] = useState<Record<FormEntity, BuilderSection[]>>(() =>
    loadFormBuilderConfig()
  );

  const handleSave = () => {
    localStorage.setItem("workhub_form_builder_config", JSON.stringify(config));
    toast.success("Form Builder configuration saved! New fields will appear in Projects, Templates, and Task Details.");
  };

  const handleReset = () => {
    const next = {
      ...config,
      [entity]: DEFAULT_ENTITY_SECTIONS[entity],
    };
    setConfig(next);
    localStorage.setItem("workhub_form_builder_config", JSON.stringify(next));
    toast.info(`Reset ${entity} fields to default.`);
  };

  return (
    <Card className="shadow-sm border border-border/60 rounded-2xl">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <CardTitle className="text-base">Form Builder</CardTitle>
          <CardDescription className="text-xs">
            Pre-loaded with existing fields. Edit, add, or remove fields for Create Project, Create Template, and Task Details.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Reset
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            <Save className="w-3.5 h-3.5 mr-1.5" />
            Configure &amp; Save
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="inline-flex rounded-lg border bg-muted/40 p-1 gap-1">
          {(
            [
              { key: "project", label: "Create Project" },
              { key: "template", label: "Create Template" },
              { key: "task", label: "Task Detail" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setEntity(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                entity === tab.key
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <DragDropFieldBuilder
          sections={config[entity] || []}
          onChange={(sections) =>
            setConfig((prev) => ({ ...prev, [entity]: sections }))
          }
        />
      </CardContent>
    </Card>
  );
};
