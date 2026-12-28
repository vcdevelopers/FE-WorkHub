import React, { useState } from "react";
import { SlidersHorizontal, Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { DragDropFieldBuilder, BuilderSection } from "./DragDropFieldBuilder";
import {
  FormEntity,
  DEFAULT_ENTITY_SECTIONS,
  loadFormBuilderConfig,
} from "./ConfiguredFieldsRenderer";

interface FormBuilderButtonProps {
  entity: FormEntity;
  label?: string;
  className?: string;
}

export const FormBuilderButton: React.FC<FormBuilderButtonProps> = ({
  entity,
  label = "Configure Form",
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<BuilderSection[]>(() =>
    loadFormBuilderConfig()[entity]
  );

  const handleOpen = () => {
    setSections(loadFormBuilderConfig()[entity]);
    setOpen(true);
  };

  const handleSave = () => {
    const all = loadFormBuilderConfig();
    all[entity] = sections;
    localStorage.setItem("workhub_form_builder_config", JSON.stringify(all));
    window.dispatchEvent(new CustomEvent("workhub:form-builder-updated", { detail: { entity } }));
    toast.success("Form fields configured & saved!");
    setOpen(false);
  };

  const handleReset = () => {
    const def = DEFAULT_ENTITY_SECTIONS[entity];
    setSections(def);
    const all = loadFormBuilderConfig();
    all[entity] = def;
    localStorage.setItem("workhub_form_builder_config", JSON.stringify(all));
    window.dispatchEvent(new CustomEvent("workhub:form-builder-updated", { detail: { entity } }));
    toast.info("Reset fields to default.");
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={handleOpen}
        title={label}
        className={
          className ||
          "h-9 w-9 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-primary shadow-sm shrink-0"
        }
      >
        <SlidersHorizontal className="w-4 h-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="flex flex-row items-center justify-between gap-4 pr-8">
            <div>
              <DialogTitle className="text-base capitalize">
                {entity} Form Builder
              </DialogTitle>
              <DialogDescription className="text-xs">
                Pre-loaded with existing {entity} fields. Edit, add, or remove fields and click Configure &amp; Save.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Reset
              </Button>
              <Button type="button" size="sm" onClick={handleSave}>
                <Save className="w-3.5 h-3.5 mr-1.5" />
                Configure &amp; Save
              </Button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-2">
            <DragDropFieldBuilder sections={sections} onChange={setSections} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
