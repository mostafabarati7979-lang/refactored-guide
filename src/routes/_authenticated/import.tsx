import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminGate } from "@/components/admin-gate";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/data-states";
import { humanizeError } from "@/lib/format";
import { rpc } from "@/lib/supabase-rpc";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({
    meta: [
      { title: "ورود گروهی سوال | همراه استخدام" },
      { name: "description", content: "ورود دسته‌ای سوالات به بانک سوال" },
    ],
  }),
  component: () => (
    <AdminGate>
      <ImportPage />
    </AdminGate>
  ),
});

const SAMPLE = `[
  {
    "question_text": "متن سوال نمونه؟",
    "difficulty": "medium",
    "score": 1,
    "options": [
      { "text": "گزینه اول", "is_correct": true, "order": 1 },
      { "text": "گزینه دوم", "is_correct": false, "order": 2 }
    ]
  }
]`;

function ImportPage() {
  const qc = useQueryClient();
  const [json, setJson] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const catsQ = useQuery({
    queryKey: ["admin-cats"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const importMut = useMutation({
    mutationFn: (rows: unknown[]) =>
      rpc<{ imported: number }>("import_questions", {
        p_exam_id: null,
        p_exam_title: null,
        p_category_ids: categoryId ? [categoryId] : [],
        p_rows: rows,
      }),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ["admin-questions"] });
      setJson("");
      toast.success(`${d.imported} سوال وارد شد`);
    },
  });

  const rows = importMut.data as { imported: number } | undefined;

  const submit = () => {
    try {
      const parsed = JSON.parse(json);
      if (!Array.isArray(parsed)) {
        toast.error("ورودی باید یک آرایه JSON باشد");
        return;
      }
      importMut.mutate(parsed);
    } catch {
      toast.error("JSON نامعتبر است");
    }
  };

  return (
    <div>
      <PageHeader title="ورود گروهی سوال" description="ورود دسته‌ای سوالات با فرمت JSON" />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>فرمت ورود</CardTitle>
          <CardDescription>
            سوالات را به‌صورت آرایه JSON وارد کنید. هر سوال شامل متن، سختی، نمره و گزینه‌هاست.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>دسته پیش‌فرض</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="w-64"><SelectValue placeholder="انتخاب دسته" /></SelectTrigger>
              <SelectContent>
                {(catsQ.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>سوالات (JSON)</Label>
            <Textarea dir="ltr" rows={14} className="font-mono text-xs" value={json} onChange={(e) => setJson(e.target.value)} placeholder={SAMPLE} />
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={submit} disabled={importMut.isPending || !json.trim()}>
              {importMut.isPending ? <Loader2 className="size-4 animate-spin" /> : "وارد کردن سوالات"}
            </Button>
            {rows && <span className="text-sm text-emerald-600">{rows.imported} سوال با موفقیت وارد شد.</span>}
          </div>
          {importMut.isError && <p className="text-sm text-destructive">{humanizeError(importMut.error)}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
