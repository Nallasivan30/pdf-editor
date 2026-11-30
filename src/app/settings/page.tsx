"use client";

import * as React from "react";
import { Save, Loader2, Settings } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Footer } from "@/components/layout/footer";
import { OCR_LANGUAGES } from "@/constants/tools";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { pushToast } = useToast();
  const { setTheme } = useTheme();
  const [authenticated, setAuthenticated] = React.useState(false);
  const [defaultOcrLang, setDefaultOcrLang] = React.useState("eng");
  const [maxUploadMb, setMaxUploadMb] = React.useState(50);
  const [retentionHours, setRetentionHours] = React.useState(24);
  const [themePref, setThemePref] = React.useState<"light" | "dark" | "system">("system");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then(
        (data: {
          authenticated?: boolean;
          settings?: {
            defaultOcrLang: string;
            maxUploadMb: number;
            retentionHours: number;
            theme: "light" | "dark" | "system";
          };
        }) => {
          setAuthenticated(Boolean(data.authenticated));
          if (data.settings) {
            setDefaultOcrLang(data.settings.defaultOcrLang);
            setMaxUploadMb(data.settings.maxUploadMb);
            setRetentionHours(data.settings.retentionHours);
            setThemePref(data.settings.theme);
          }
        }
      );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setTheme(themePref);
    if (!authenticated) {
      pushToast({
        title: "Theme applied locally",
        description: "Sign in to persist OCR, upload, and retention preferences to your account.",
        variant: "info",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultOcrLang,
          maxUploadMb,
          retentionHours,
          theme: themePref,
        }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      pushToast({ title: "Settings saved", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save settings",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Settings className="h-6 w-6 text-[var(--primary)]" />
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Configure default OCR language, upload limits, file retention, and theme mode.
        </p>

        <Card className="mt-6 p-6">
          <form onSubmit={handleSave} className="space-y-4 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Default OCR Language</label>
              <Select value={defaultOcrLang} onChange={(e) => setDefaultOcrLang(e.target.value)}>
                {OCR_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.code})
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Max Upload Size (MB)</label>
                <Input
                  type="number"
                  min={5}
                  max={200}
                  value={maxUploadMb}
                  onChange={(e) => setMaxUploadMb(Number(e.target.value) || 50)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Server Retention Window (Hours)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={720}
                  value={retentionHours}
                  onChange={(e) => setRetentionHours(Number(e.target.value) || 24)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Color Theme</label>
              <Select
                value={themePref}
                onChange={(e) => setThemePref(e.target.value as "light" | "dark" | "system")}
              >
                <option value="system">System Default</option>
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
              </Select>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
