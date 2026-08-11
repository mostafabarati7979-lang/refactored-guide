import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminGate } from "@/components/admin-gate";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LoadingState, ErrorState, PageHeader } from "@/components/data-states";
import { formatDateTime, humanizeError } from "@/lib/format";
import type { Json } from "@/integrations/supabase/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "تنظیمات | همراه استخدام" },
      { name: "description", content: "تنظیمات عمومی سامانه" },
    ],
  }),
  component: () => (
    <AdminGate>
      <SettingsPage />
    </AdminGate>
  ),
});

type Setting = { key: string; value: unknown; updated_at: string };

function SettingsPage() {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_settings").select("key, value, updated_at").order("key");
      if (error) throw error;
      return (data ?? []) as unknown as Setting[];
    },
  });

  const saveMut = useMutation({
    mutationFn: async (v: { key: string; value: unknown }) => {
      const { error } = await supabase.from("app_settings").upsert(
        { key: v.key, value: v.value as Json },
        { onConflict: "key" }
      );
      if (error) throw error;
      return null;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-settings"] });
      toast.success("تنظیمات ذخیره شد");
    },
  });

  const rows = query.data ?? [];

  return (
    <div>
      <PageHeader title="تنظیمات" description="پیکربندی عمومی سامانه" />

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>تنظیماتی ثبت نشده است</CardTitle>
            <CardDescription>تنظیمات کلیدی سامانه از طریق همین بخش قابل مدیریت است.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((s) => (
            <SettingCard
              key={s.key}
              setting={s}
              saving={saveMut.isPending}
              onSave={(value) => saveMut.mutate({ key: s.key, value })}
            />
          ))}
        </div>
      )}

      {saveMut.isError && <p className="mt-3 text-sm text-destructive">{humanizeError(saveMut.error)}</p>}
    </div>
  );
}

function SettingCard(props: { setting: Setting; saving: boolean; onSave: (value: unknown) => void }) {
  const { setting, saving, onSave } = props;
  const [value, setValue] = useState(() => (typeof setting.value === "string" ? setting.value : JSON.stringify(setting.value, null, 2)));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base" dir="ltr">{setting.key}</CardTitle>
          <span className="text-xs text-muted-foreground">{formatDateTime(setting.updated_at)}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label>مقدار (JSON)</Label>
          <Textarea dir="ltr" rows={4} value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <Button
          size="sm"
          disabled={saving}
          onClick={() => {
            try {
              onSave(JSON.parse(value));
            } catch {
              onSave(value);
            }
          }}
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : "ذخیره"}
        </Button>
      </CardContent>
    </Card>
  );
}
