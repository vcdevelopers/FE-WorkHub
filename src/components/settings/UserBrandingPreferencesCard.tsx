import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Type, Palette, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "@/config";

const TEXT_SIZES = [
  { key: "xs", label: "Extra Small (12px)", px: "12px" },
  { key: "sm", label: "Small (14px)", px: "14px" },
  { key: "md", label: "Medium (16px)", px: "16px" },
  { key: "lg", label: "Large (18px)", px: "18px" },
  { key: "xl", label: "Extra Large (20px)", px: "20px" },
];

const FONTS = ["Inter", "Roboto", "Poppins", "Plus Jakarta Sans", "System UI"];

const DEFAULT_STATUSES = [
  { key: "yet_to_start", label: "Yet to Start", color: "#64748b", keywords: "new, start, todo" },
  { key: "open", label: "Open", color: "#3b82f6", keywords: "open, ready" },
  { key: "in_progress", label: "In Progress", color: "#f59e0b", keywords: "working, wip, active" },
  { key: "in_review", label: "In Review", color: "#8b5cf6", keywords: "review, qc, check" },
  { key: "completed", label: "Completed", color: "#10b981", keywords: "done, complete, finished" },
];

export const UserBrandingPreferencesCard: React.FC = () => {
  const [fontFamily, setFontFamily] = useState("Inter");
  const [textSize, setTextSize] = useState("md");
  const [statuses, setStatuses] = useState<any[]>(DEFAULT_STATUSES);
  const [saving, setSaving] = useState(false);

  const token = localStorage.getItem("token") || localStorage.getItem("access_token");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const applyToDOM = (font: string, sizeKey: string) => {
    const sizeObj = TEXT_SIZES.find((s) => s.key === sizeKey) || TEXT_SIZES[2];
    document.documentElement.style.fontSize = sizeObj.px;

    if (font && font !== "System UI") {
      const fontId = `gf-${font.toLowerCase().replace(/\s+/g, "-")}`;
      if (!document.getElementById(fontId)) {
        const link = document.createElement("link");
        link.id = fontId;
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}:wght@400;500;600;700&display=swap`;
        document.head.appendChild(link);
      }
      const cssFont = `'${font}', -apple-system, BlinkMacSystemFont, sans-serif`;
      document.documentElement.style.fontFamily = cssFont;
      document.body.style.fontFamily = cssFont;
    } else {
      const sysFont = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      document.documentElement.style.fontFamily = sysFont;
      document.body.style.fontFamily = sysFont;
    }
  };

  useEffect(() => {
    if (!token) return;
    fetch(`${API_BASE}/auth/me/preferences/`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const f = d.ui_font_family || "Inter";
        const s = d.ui_text_size || "md";
        setFontFamily(f);
        setTextSize(s);
        if (Array.isArray(d.status_preferences) && d.status_preferences.length > 0) {
          setStatuses(d.status_preferences);
          localStorage.setItem("workhub_status_preferences", JSON.stringify(d.status_preferences));
        }
        applyToDOM(f, s);
      })
      .catch(() => {});
  }, [token]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/auth/me/preferences/`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          ui_font_family: fontFamily,
          ui_text_size: textSize,
          status_preferences: statuses,
        }),
      });
      if (res.ok) {
        applyToDOM(fontFamily, textSize);
        localStorage.setItem("workhub_status_preferences", JSON.stringify(statuses));
        window.dispatchEvent(new CustomEvent("workhub:status-prefs-updated"));
        toast.success("Personal UI & Status Scope preferences saved!");
      } else {
        toast.error("Failed to save preferences");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const moveStatus = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= statuses.length) return;
    const next = [...statuses];
    [next[idx], next[target]] = [next[target], next[idx]];
    setStatuses(next);
  };

  return (
    <Card className="shadow-sm border border-border/60 rounded-2xl">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Type className="h-4 w-4 text-primary" /> Personal Font, Text Size &amp; Status Scope
        </CardTitle>
        <CardDescription className="text-xs">
          Applies only to your user profile. Configure font, text size, status order, keywords, and colors.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Font Family</Label>
            <Select value={fontFamily} onValueChange={(v) => { setFontFamily(v); applyToDOM(v, textSize); }}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FONTS.map((f) => <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Text Size</Label>
            <Select value={textSize} onValueChange={(v) => { setTextSize(v); applyToDOM(fontFamily, v); }}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TEXT_SIZES.map((s) => <SelectItem key={s.key} value={s.key} className="text-xs">{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-primary" /> Status Scope, Keywords &amp; Colors
            </Label>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1"
              onClick={() =>
                setStatuses([
                  ...statuses,
                  { key: `custom_${Date.now()}`, label: "New Status", color: "#6366f1", keywords: "" },
                ])
              }
            >
              <Plus className="h-3 w-3" /> Add Status
            </Button>
          </div>

          <div className="space-y-2">
            {statuses.map((st, idx) => (
              <div key={st.key} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl border bg-muted/20">
                <div className="w-36 shrink-0">
                  <Input
                    value={st.label}
                    onChange={(e) => {
                      const next = [...statuses];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setStatuses(next);
                    }}
                    placeholder="Status label"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex-1 min-w-[140px]">
                  <Input
                    value={st.keywords || ""}
                    onChange={(e) => {
                      const next = [...statuses];
                      next[idx] = { ...next[idx], keywords: e.target.value };
                      setStatuses(next);
                    }}
                    placeholder="Keywords (e.g. done, complete)"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="color"
                    value={st.color || "#3b82f6"}
                    onChange={(e) => {
                      const next = [...statuses];
                      next[idx] = { ...next[idx], color: e.target.value };
                      setStatuses(next);
                    }}
                    className="h-8 w-10 rounded cursor-pointer border"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0" title="SLA Alert Threshold">
                  <Input
                    type="number"
                    min={0}
                    value={st.sla_value ?? ""}
                    onChange={(e) => {
                      const next = [...statuses];
                      next[idx] = { ...next[idx], sla_value: e.target.value ? Number(e.target.value) : null };
                      setStatuses(next);
                    }}
                    placeholder="SLA"
                    className="h-8 w-16 text-xs px-2"
                  />
                  <select
                    value={st.sla_unit || "hours"}
                    onChange={(e) => {
                      const next = [...statuses];
                      next[idx] = { ...next[idx], sla_unit: e.target.value };
                      setStatuses(next);
                    }}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="minutes">min</option>
                    <option value="hours">hr</option>
                    <option value="days">day</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-1 ml-auto shrink-0">
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => moveStatus(idx, -1)}>
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => moveStatus(idx, 1)}>
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive"
                    onClick={() => setStatuses(statuses.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <Button size="sm" onClick={handleSave} disabled={saving} className="text-xs">
          {saving ? "Saving..." : "Save Personal Preferences"}
        </Button>
      </CardContent>
    </Card>
  );
};
