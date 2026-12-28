import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Mail, Send, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "@/config";

export const DailySummarySettingsCard: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [triggerTime, setTriggerTime] = useState("18:30");
  const [skipWeekends, setSkipWeekends] = useState(true);
  const [skipEmpty, setSkipEmpty] = useState(true);
  const [logs, setLogs] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [summaryDate, setSummaryDate] = useState(() => new Date().toISOString().slice(0, 10));

  const token = localStorage.getItem("token") || localStorage.getItem("access_token");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const [cfgRes, logsRes] = await Promise.all([
        fetch(`${API_BASE}/admin_settings/daily-summary/config/`, { headers }),
        fetch(`${API_BASE}/admin_settings/daily-summary/logs/`, { headers }),
      ]);
      if (cfgRes.ok) {
        const c = await cfgRes.json();
        setEnabled(Boolean(c.enabled));
        setTriggerTime(c.trigger_time || "18:30");
        setSkipWeekends(Boolean(c.skip_weekends));
        setSkipEmpty(Boolean(c.skip_empty));
      }
      if (logsRes.ok) {
        setLogs(await logsRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/admin_settings/daily-summary/config/`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          enabled,
          trigger_time: triggerTime.length === 5 ? `${triggerTime}:00` : triggerTime,
          skip_weekends: skipWeekends,
          skip_empty: skipEmpty,
        }),
      });
      if (res.ok) {
        toast.success("Daily Task Summary settings saved!");
        loadData();
      } else {
        toast.error("Failed to save settings");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setSending(true);
    try {
      const res = await fetch(`${API_BASE}/admin_settings/daily-summary/send-test/`, {
        method: "POST",
        headers,
        body: JSON.stringify({ target_date: summaryDate }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Summary triggered! Sent to ${data.sent ?? 0} user(s).`);
        loadData();
      } else {
        toast.error(data.error || "Failed to send summary");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="shadow-sm border border-border/60 rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" /> Daily Task Summary Email
          </CardTitle>
          <CardDescription className="text-xs">
            Automatically email users their daily Created, Assigned, Completed &amp; Overdue tasks.
          </CardDescription>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1">
              <Clock className="h-3 w-3 text-primary" /> Trigger Time
            </Label>
            <Input
              type="time"
              value={triggerTime}
              onChange={(e) => setTriggerTime(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <label className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20 cursor-pointer text-xs">
            <span className="font-medium">Skip Weekends</span>
            <Switch checked={skipWeekends} onCheckedChange={setSkipWeekends} />
          </label>
          <label className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20 cursor-pointer text-xs">
            <span className="font-medium">Skip Empty Summaries</span>
            <Switch checked={skipEmpty} onCheckedChange={setSkipEmpty} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={handleSave} disabled={saving} className="text-xs">
            {saving ? "Saving..." : "Save Schedule"}
          </Button>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={summaryDate}
              onChange={(e) => setSummaryDate(e.target.value)}
              className="h-8 w-36 text-xs"
            />
            <Button size="sm" variant="outline" onClick={handleSendTest} disabled={sending} className="gap-1.5 text-xs">
              <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : "Send Test Summary Now"}
            </Button>
          </div>
        </div>

        {logs.length > 0 && (
          <div className="pt-2 border-t space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Recent Delivery Logs
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {logs.map((l: any) => (
                <div key={l.id} className="flex items-center justify-between text-xs p-2 rounded-lg border bg-muted/10">
                  <div className="flex items-center gap-2">
                    {l.status === "sent" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                    )}
                    <span className="font-medium">{l.sent_date}</span>
                    <span className="text-muted-foreground">• {l.recipients_count} recipient(s)</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] capitalize">{l.status}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
