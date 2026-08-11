import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminGate } from "@/components/admin-gate";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoadingState, EmptyState, ErrorState, PageHeader } from "@/components/data-states";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({
    meta: [
      { title: "لاگ فعالیت‌ها | همراه استخدام" },
      { name: "description", content: "سوابق فعالیت مدیران سامانه" },
    ],
  }),
  component: () => (
    <AdminGate>
      <AuditPage />
    </AdminGate>
  ),
});

type Log = {
  id: string; actor_name: string | null; entity: string; entity_id: string | null;
  action: string; details: Record<string, unknown>; created_at: string;
};

function AuditPage() {
  const query = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, actor_name, entity, entity_id, action, details, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as Log[];
    },
  });

  return (
    <div>
      <PageHeader title="لاگ فعالیت‌ها" description="سوابق فعالیت مدیران سامانه (۱۰۰ مورد اخیر)" />

      {query.isLoading ? (
        <LoadingState rows={8} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="رکوردی ثبت نشده است" description="فعالیت مدیران در این بخش نمایش داده می‌شود." />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>زمان</TableHead>
                <TableHead>مدیر</TableHead>
                <TableHead>موجودیت</TableHead>
                <TableHead>عملیات</TableHead>
                <TableHead>جزئیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(l.created_at)}</TableCell>
                  <TableCell className="text-sm">{l.actor_name ?? "—"}</TableCell>
                  <TableCell><Badge variant="secondary">{l.entity}</Badge></TableCell>
                  <TableCell dir="ltr" className="text-xs">{l.action}</TableCell>
                  <TableCell className="max-w-xs">
                    <span dir="ltr" className="block truncate font-mono text-xs text-muted-foreground">
                      {JSON.stringify(l.details ?? {})}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
